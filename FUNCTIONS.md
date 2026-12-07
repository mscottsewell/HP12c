# HP12c Calculator Functions Documentation

This document provides detailed information about all implemented calculator functions, including formulas, usage examples, and reference calculations.

## Table of Contents
- [Financial Functions (TVM)](#financial-functions-tvm)
- [Statistical Functions](#statistical-functions)
- [Date Functions](#date-functions)
- [Bond Functions](#bond-functions)
- [Depreciation Functions](#depreciation-functions)
- [Amortization Functions](#amortization-functions)
- [Cash Flow Functions](#cash-flow-functions)
- [Display and Errors](#display-and-errors)

---

## Financial Functions (TVM)

### Time Value of Money Calculations

The HP12c uses five financial registers for Time Value of Money calculations:
- **n**: Number of compounding periods
- **i**: Interest rate per period (as percentage)
- **PV**: Present Value
- **PMT**: Payment per period
- **FV**: Future Value

In the formulas below, `i` is the per-period rate as a decimal, and `B` is
`1+i` in BEGIN mode or `1` in END mode. For a zero rate, the linear relation
`PV + PMT × n + FV = 0` applies.

#### calculateN()
**Purpose**: Calculate the number of periods needed for an investment or loan.

**Formula**:
```
When i ≠ 0:
A = PMT × B
n = ln((A - FV×i) / (PV×i + A)) / ln(1 + i)

When i = 0:
n = -(PV + FV) / PMT
```

As on the HP-12C, `n` is rounded down when its fractional part is below 0.005
and rounded up otherwise. Incompatible cash flows (or a negative solution)
display `Error 5`.

A TVM key stores X when it follows a number entry, and calculates when it
directly follows another TVM store or result. `g BEG`/`g END` keep that chain;
other keys such as `STO`, `RCL`, `x↔y`, or `f 2` break it. Storing to a TVM
register disables stack lift for the next number.

**Example**: How long to pay off a $10,000 loan at 1% monthly with $300 payments?
```
10000 PV
1 i
300 CHS PMT
0 FV
n → 41 months (40.75 before rounding up)
```

#### calculateI()
**Purpose**: Calculate the interest rate per period using iterative Newton-Raphson method.

**Method**: Iteratively solves the TVM equation by adjusting the interest rate until:
```
PV + PMT × B × ((1-(1+i)^-n)/i) + FV/(1+i)^n = 0
```

**Example**: What's the monthly rate on a $10,000 loan with $300 payments over 40 months?
```
40 n
10000 PV
300 CHS PMT
0 FV
i → approximately 0.9209% per month
```

#### calculatePV()
**Purpose**: Calculate present value.

**Formula**:
```
PV = -(PMT × B × ((1 - (1+i)^-n) / i) + FV / (1+i)^n)
```

#### calculatePMT()
**Purpose**: Calculate payment amount.

**Formula**:
```
PMT = -(PV × i × (1+i)^n + FV × i) / (((1+i)^n - 1) × B)
```

**Example**: Monthly payment on $100,000 mortgage at 6% annual (0.5% monthly) for 30 years?
```
360 n
0.5 i
100000 PV
0 FV
PMT → -$599.55
```

#### calculateFV()
**Purpose**: Calculate future value.

**Formula**:
```
FV = -PV × (1+i)^n - PMT × B × (((1+i)^n - 1) / i)
```

---

## Statistical Functions

### Data Entry
- **Σ+**: Add data point (x in X register, y in Y register)
- **Σ-**: Remove data point

As on the HP-12C, the statistical sums live in storage registers R1–R6:
- R1: n (count of data points)
- R2: Σx
- R3: Σx²
- R4: Σy
- R5: Σy²
- R6: Σxy

`f CLEAR Σ` clears R1–R6 and the stack. Values you `STO` into R1–R6 will be
changed by `Σ+`/`Σ-`, and `RCL 2` recalls Σx. A statistics function with too
few data points displays `Error 2`.

### meanWeighted()
**Purpose**: Calculate weighted mean (as used by the FAQ “Weighted Average” example).

**Formula**:
```
ȳw = Σ(x·y) / Σx
ȳ = Σy / n
```

**Notes**:

- The simulator’s `Σ+` uses **x from X** and **y from Y**.
- With the common weighted-average keystrokes `value ENTER weight Σ+`, that means `x = weight` and `y = value`.

**Returns**: Weighted mean in X, arithmetic mean of y in Y

### meanLinearReg()
**Purpose**: Calculate arithmetic means for linear regression.

**Formula**:
```
x̄ = Σx / n
ȳ = Σy / n
```

**Returns**: Mean of x in X register, mean of y in Y register

### standardDeviation()
**Purpose**: Calculate sample standard deviations.

**Formula** (sample standard deviation):
```
sx = √((Σx² - (Σx)²/n) / (n-1))
sy = √((Σy² - (Σy)²/n) / (n-1))
```

**Returns**: sx in X register, sy in Y register

**Example**: Data points (2,3), (4,5), (6,7), (8,9)
```
3 ENTER 2 Σ+
5 ENTER 4 Σ+
7 ENTER 6 Σ+
9 ENTER 8 Σ+
g s → sx = 2.582, sy = 2.582
```

### yEstimate()
**Purpose**: Estimate y value from x using linear regression: ŷ = a + bx

**Formula**:
```
slope m = (n·Σxy - Σx·Σy) / (n·Σx² - (Σx)²)
intercept b = (Σy - m·Σx) / n
ŷ = b + m·x
```

**Returns**: ŷ in X register, correlation coefficient r in Y register

**Example**: Predict y when x=10 (using data from above)
```
10 g ŷ,r → ŷ = 11.0
```

### xEstimate()
**Purpose**: Estimate x value from y using linear regression: x̂ = (y - a) / b

**Formula**:
```
x̂ = (y - b) / m
```

**Returns**: x̂ in X register, correlation coefficient r in Y register

---

## Date Functions

The HP12c supports two date formats:
- **M.DY**: Month.DayYear (e.g., 3.152024 = March 15, 2024)
- **D.MY**: Day.MonthYear (e.g., 15.032024 = 15 March 2024)

### date()
**Purpose**: Calculate future or past date by adding/subtracting days.

**Input**:
- Y register: Starting date (M.DDYYYY or DD.MMYYYY)
- X register: Number of days to add (negative to subtract)

**Returns**:
- X register: New date
- Y register: Day of week (1=Monday, 7=Sunday)

**Example**: What date is 30 days after January 1, 2024?
```
1.012024 ENTER
30 g DATE → 1.312024 (January 31, 2024)
```

### daysBetween()
**Purpose**: Calculate days between two dates.

**Input**:
- Y register: Earlier date
- X register: Later date

**Returns**:
- X register: Actual days (calendar days)
- Y register: 30/360 days (bond basis)

**Example**: Days from Jan 15, 2024 to Mar 20, 2024
```
1.152024 ENTER
3.202024 g ΔDYS → 65 actual days
```

---

## Bond Functions

Bonds use the HP-12C's actual-day, semiannual-coupon method. Enter the
settlement date in Y and the maturity date in X (in the current M.DY or D.MY
format). The annual coupon rate goes in PMT.

### bondPrice() — `f PRICE`
**Input**:
- i: Desired annual yield to maturity (%)
- PMT: Annual coupon rate (%)
- Y: Settlement date, X: Maturity date

**Returns**: Price per $100 face value in X, accrued interest in Y. The old X
and Y (maturity and settlement) move to Z and T, and the price is also stored
in PV. Add Y to X for the total price paid.

**Example** (HP-12C manual): 6¾% bond maturing June 4, 2018, bought April 28,
2004 for an 8¼% yield
```
8.25 i
6.75 PMT
g M.DY
4.282004 ENTER
6.042018 f PRICE → 87.62 (accrued interest 2.69 in Y)
```

### bondYTM() — `f YTM`
**Input**:
- PV: Quoted price per $100 face value
- PMT: Annual coupon rate (%)
- Y: Settlement date, X: Maturity date

**Returns**: Annual yield to maturity in X; it is also stored in i.

**Example**: Same bond, quoted at 88⅜
```
88.375 PV
6.75 PMT
g M.DY
4.282004 ENTER
6.042018 f YTM → 8.15
```

---

## Depreciation Functions

All depreciation functions use these TVM registers:
- **PV**: Initial cost
- **FV**: Salvage value
- **n**: Useful life in periods
- **i**: Depreciation rate (for DB method)

The X register should contain the period number for which to calculate depreciation.

### straightLineDepreciation()
**Purpose**: Calculate straight-line depreciation.

**Formula**:
```
Annual Depreciation = (Cost - Salvage) / Life
```

**Example**: $10,000 asset, $1,000 salvage, 5-year life
```
10000 PV
1000 FV
5 n
f SL → $1,800 per year
```

### sumOfYearsDepreciation()
**Purpose**: Calculate sum-of-years'-digits depreciation.

**Formula**:
```
Sum of Years = n(n+1)/2
Year k Depreciation = (Cost - Salvage) × (n-k+1) / Sum
```

**Returns**:
- X register: Depreciation for the period
- Y register: Remaining book value

**Example**: Year 1 depreciation for asset above
```
10000 PV
1000 FV
5 n
1 f SOYD → $3,000 (year 1)
```

### decliningBalanceDepreciation()
**Purpose**: Calculate declining balance depreciation.

**Formula**:
```
Per-period Rate = (i/100) / n
Year k Depreciation = Book Value × Per-period Rate
```

Note: For 200% double-declining with n=5, the per-period rate is (200/100)/5 = 40%

**Returns**:
- X register: Depreciation for the period
- Y register: Remaining book value

**Example**: Year 1 double-declining (200%) for asset above
```
10000 PV
1000 FV
5 n
200 i
1 f DB → $4,000 (year 1)
```

---

## Amortization Functions

### amortization()
**Purpose**: Calculate principal and interest for the next group of loan payments.

**Input**:
- `i`, `PV`, and `PMT`: periodic interest rate, current balance, and payment
- `n`: payments already amortized; reset it to zero to start a new schedule
- X: number of payments to amortize (a whole number from 1 to 1,000,000)
- Select BEGIN or END payment mode

**Returns**:
- X: interest for the group, with the sign of PMT
- Y: principal for the group, with the sign of PMT
- Z: number of payments just amortized
- `PV` and `n`: updated balance and total payments amortized

Each period's amounts are rounded to the selected display precision. Continuing with
another `f AMORT` uses the updated balance; BEGIN mode charges no interest on the
first payment when `n` is zero.

**Example**: First six payments on a $10,000 loan at 1% monthly
```
f REG
g END
f 2
12 n
1 i
10000 PV
PMT → -888.49
0 n
6 f AMORT → -480.14 interest
x↔y → -4,850.80 principal
RCL PV → 5,149.20 remaining
RCL n → 6.00 payments amortized
```

### simpleInterest()
**Purpose**: Calculate simple interest on 360-day and 365-day year bases.

**Input**: `n` is days, `i` is the annual interest rate as a percentage, and
`PV` is the signed principal.

**Returns**: X contains 360-day interest, Y contains the opposite of PV, and Z
contains 365-day interest. Use `R↓ x↔y` for the 365-day result; `+` adds the
displayed interest to the principal.

**Example**: $10,000 at 12% for 90 days
```
f REG
f 2
90 n
12 i
10000 CHS PV
f INT → 300.00 (360-day basis)
R↓ x↔y → 295.89 (365-day basis)
```

---

## Cash Flow Functions

### Cash Flow Entry
- **CFo**: Initial cash flow (CF₀)
- **CFj**: Subsequent cash flow
- **Nj**: Number of times to repeat last CFj (1–99)

As on the HP-12C, CF₀ is stored in R0 and each CFj group in the next register
(R1, R2, …, up to R19), with its Nj count kept alongside. The n register holds
the index of the last group, so `RCL 1` recalls CF₁ and `RCL g CFj` recalls the
current group. Entering a 21st group displays `Error 6`.

### calculateNPV()
**Purpose**: Calculate Net Present Value of cash flows.

**Formula**:
```
NPV = CF₀ + Σ(CFⱼ / (1+i)^j)
```

**Input**:
- Cash flows stored via CFo, CFj, Nj
- i register: Discount rate per period

**Returns**: NPV in X register; it is also stored in PV

**Example**: CF₀=-1000, CF₁=300, CF₂=400, CF₃=500 at 10%
```
1000 CHS CFo
300 CFj
400 CFj
500 CFj
10 i
f NPV → -$21.04
```

### calculateIRR()
**Purpose**: Calculate Internal Rate of Return.

**Method**: Uses Newton-Raphson to find the rate where NPV = 0.

**Input**: Cash flows stored via CFo, CFj, Nj

**Returns**: IRR as percentage in X register; it is also stored in i. If no
rate can be found, the display shows `Error 3`.

**Example**: Using same cash flows as above
```
f IRR → 8.9%
```

---

## Display and Errors

- The display defaults to two decimal places (`f 2`), as on a new HP-12C.
  `f 0`–`f 9` change it; `f .` switches to scientific notation (for example
  `1.487456 01`).
- The display shows at most 10 digits. Small numbers show enough decimals to
  stay visible (0.0012345 shows `0.001` in FIX 2), and values that won't fit
  switch to scientific notation. Results beyond ±9.999999999×10⁹⁹ show
  `9.999999 99`.
- Date results show the day of the week after the date (`6.13.2004 7`, where
  1 = Monday and 7 = Sunday).
- The odd-period `C` indicator (`STO EEX`) switches odd-period TVM interest
  from simple to compound.
- Errors display `Error N`, using the HP-12C codes: 0 math (for example ÷0),
  2 statistics, 3 IRR, 5 TVM/depreciation inputs, 6 storage/cash-flow
  registers, and 8 date. Like the real calculator, the next key only clears the
  error; press it again to use it.

---

## Testing

Run `npm test -- --runInBand` to execute the automated test suite. It validates:
- Financial TVM calculations
- Statistical regression and means
- Date arithmetic and amortization
- NPV and IRR calculations

---

## References

- HP 12C Owner's Handbook and Problem-Solving Guide
- HP 12C Platinum Solutions Handbook
- Financial calculator formulas and algorithms
