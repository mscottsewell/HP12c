# AMORT and INT: Side-by-Side Reproduction Steps

Run each sequence on the physical HP-12C and on https://amycalc-hp12c.vercel.app, then compare. `f REG` clears stored registers; save anything needed first. Set the display to two decimals (`f 2`) and select end-of-period payments (`g END`).

The comparison values below were observed in the [Web HP-12C emulator](https://simulado.estacio.br/img/Hp/), not on a physical calculator. AmyCalc values are expected after the fix; the deployed site may still run an older version. Confirm the results on the physical unit. The [HP 12C User's Guide](https://literature.hpcalc.org/items/47) also describes resetting `n` before amortization and the interest/principal result order.

## Test 1: AMORT with the textbook key sequence

Loan: 10,000 at 12% a year, paid monthly for 12 months.

| Step | Keys | Display |
|---|---|---|
| 1 | `f` `REG`, `f` `2`, `g` `END` | 0.00 |
| 2 | `12` `n` | 12.00 |
| 3 | `1` `i` | 1.00 |
| 4 | `10000` `PV` | 10,000.00 |
| 5 | `PMT` | -888.49 |
| 6 | `0` `n` | 0.00 |
| 7 | `6` `f` `AMORT` | see below |
| 8 | `x<>y` | see below |
| 9 | `RCL` `PV` | see below |
| 10 | `RCL` `n` | see below |

| Step | Comparison emulator (observed) | AmyCalc after fix (expected) |
|---|---|---|
| 7 (X) | **-480.14** (interest, payments 1-6) | **-480.14** |
| 8 (X after `x<>y`) | **-4,850.80** (principal) | **-4,850.80** |
| 9 | **5,149.20** (remaining balance) | **5,149.20** |
| 10 | **6.00** (payments amortized so far) | **6.00** |

With two decimal places, the calculators round each period's amounts. Results can therefore differ slightly from a full-precision calculation.

Reset `n` to zero after calculating PMT so it counts payments amortized; without this reset it would start at 12 and become 18 after the first six payments. Older AmyCalc versions instead treated Y and X as a payment range and returned 0 for this sequence.

## Test 2: Continuing AMORT

Continue directly after Test 1 without clearing.

| Step | Keys | Comparison emulator | AmyCalc after fix (expected) |
|---|---|---|---|
| 1 | `6` `f` `AMORT` | **-181.72** (interest, payments 7-12; observed) | **-181.72** |
| 2 | `x<>y` | **-5,149.22** (principal; observed) | **-5,149.22** |
| 3 | `RCL` `PV` | **-0.02** (observed) | **-0.02** |
| 4 | `RCL` `n` | **12.00** (expected) | **12.00** |

The small residual reflects the emulator's period-by-period rounding; do not assume the final balance will display exactly zero.

## Test 3: First payment only

Repeat Test 1, steps 1-6, then:

| Keys | Comparison emulator (observed) | AmyCalc after fix (expected) |
|---|---|---|
| `1` `f` `AMORT` | **-100.00** (interest) | **-100.00** |
| `x<>y` | **-788.49** (principal) | **-788.49** |
| `RCL` `PV` | **9,211.51** | **9,211.51** |

## Test 4: f INT is simple interest

Simple interest on 10,000 at 12% a year for 90 days. The sign of PV controls the sign of the answer.

| Step | Keys |
|---|---|
| 1 | `f` `REG`, then `f` `2` |
| 2 | `90` `n` |
| 3 | `12` `i` |
| 4 | `10000` `CHS` `PV` |
| 5 | `f` `INT` |

| | Comparison emulator (observed) | AmyCalc after fix (expected) |
|---|---|---|
| X after `f INT` | **300.00** (360-day basis: 10,000 x 12% x 90/360) | **300.00** |

The comparison emulator also produced **295.89** for the 365-day basis from the stack. On either calculator, press `R↓` then `x<>y` immediately after `f INT` to display that result. Older AmyCalc versions returned **-12.00** for this example.

## What to report back

For each test, note the physical calculator's display at the result steps. Report any difference from the comparison emulator.
