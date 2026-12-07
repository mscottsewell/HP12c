# Known Limitations

This HP-12C simulator aims for high fidelity to the original calculator, but includes some intentional simplifications and differences from the physical hardware.

## Programming Feature Simplifications

### Not Implemented

The following programming features from the physical HP-12C are not currently implemented:

1. **Program Entry Mode** - The physical calculator allows entering a sequence of keystrokes that can be replayed
   - `P/R` (Program/Run mode toggle)
   - `SST` (Single Step Through program)
   - `BST` (Back Step through program)
   - `GTO` (Go To line number)
   - `GSB` (Go Subroutine)
   - `RTN` (Return from subroutine)

2. **Conditional Program Execution**
   - `x≤y` and `x=0` report comparison results in the step recorder, but cannot
     control program execution.
   - `x>y` and `x≠0` are not available as calculator commands.

3. **Program Memory Management**
   - `MEM` does not report available program memory; `g MEM` shows storage
     register values instead
   - Dynamic allocation between program steps and storage registers

### Rationale

These features were omitted to:

- Simplify the implementation for initial release
- Focus on the calculator's core financial, statistical, and mathematical capabilities
- Reduce complexity for typical web-based usage patterns

Programming capabilities may be added in future versions based on user demand.

## Other Differences

### Display Precision

- The simulator uses JavaScript's native floating-point arithmetic (IEEE 754 double precision)
- The physical HP-12C uses BCD (Binary Coded Decimal) arithmetic
- This may result in minor rounding differences in edge cases

### Amortization

- `f AMORT` accepts whole payment counts from 1 to 1,000,000 per operation;
  other counts report an error.
- Financial registers can be recalled with plain `RCL`; arithmetic and dotted
  `RCL` prefixes are not supported for those registers.

### Intentionally Lenient Behavior

These cases are accepted where the physical calculator would show an error:

- `RCL +`, `RCL −`, `RCL ×`, and `RCL ÷` are an AmyCalc extension (not on the
  HP-12C). They replace X with the result without lifting the stack.
- Storage register arithmetic (`STO +` and similar) works on every register,
  not only R0–R4, and does not show `Error 4` for a missing register digit.
- Storage arithmetic that overflows is clamped to ±9.999999999×10⁹⁹ instead
  of showing `Error 1`.
- Dates beyond the HP-12C range (before Oct 15, 1582 or after Nov 25, 4046) are
  calculated instead of showing `Error 8`.
- Declining-balance depreciation with a year of 0 or a factor of 0 returns 0
  instead of `Error 5` (other emulators behave the same way).
- `0 ENTER 0 y^x` shows `Error 0`, as documented in the manual. Some emulators
  return 1.
- After a TVM, bond, or IRR result, the Y/Z/T registers may hold different
  leftover values than a physical calculator; the manual does not define them.

### Continuous Memory

- The simulator saves display and debug settings to browser localStorage rather
  than providing battery-backed continuous register state.
- Stored settings persist across browser sessions but are isolated per browser;
  calculator registers reset when the page is reloaded.

### Performance

- The simulator executes calculations instantaneously
- The physical HP-12C has slight delays for complex TVM calculations

## What IS Implemented

This simulator includes full support for:

- **RPN Stack Operations** - Four-register stack (X, Y, Z, T) with proper lift behavior
- **LastX Register** - Saves X value before operations for error recovery
- **Scientific Notation (EEX)** - Full support for entering and manipulating scientific notation with proper exponent handling
- **Arithmetic Operations** - Add, subtract, multiply, divide, power, reciprocal, square root
- **Financial Calculations** - TVM (N, I/Y, PV, PMT, FV), NPV, IRR, bonds, amortization, depreciation
- **Statistical Functions** - Σ+, Σ-, mean, standard deviation, linear regression (sums in R1–R6)
- **Memory Operations** - 20 storage registers (R0-R9, R.0-R.9) with arithmetic (STO+, STO-, STO×, STO÷, RCL+, RCL-, RCL×, RCL÷)
- **Date Calculations** - Date arithmetic with M.DY and D.MY formats
- **Number Formatting** - Scientific notation (`f .`), fixed decimal places (2 by default), 10-digit display, `Error N` codes
- **Percentage Functions** - %, Δ%, %T
- **Conversion Functions** - Polar↔Rectangular, Hours↔H.MS, Degrees↔Radians
- **Cash Flow Registers** - CF₀ and CFj groups stored in R0–R19 with Nj counts

## Reporting Issues

If you discover calculator behavior that deviates from the physical HP-12C (outside of the documented limitations above), please report it as a bug. The goal is 100% accuracy for all implemented features.
