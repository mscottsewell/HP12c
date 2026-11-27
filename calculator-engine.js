(function calculatorEngineModule(root, factory) {
    const api = factory();
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
    Object.assign(root, api);
})(typeof globalThis !== 'undefined' ? globalThis : window, function createCalculatorEngine() {
    'use strict';

    const COMMANDS = Object.freeze({
        '+': { kind: 'operation', description: 'add' },
        '−': { kind: 'operation', description: 'subtract' },
        '×': { kind: 'operation', description: 'multiply' },
        '÷': { kind: 'operation', description: 'divide' },
        'ENTER': { kind: 'stack', description: 'enter value into stack' },
        'R↓': { kind: 'stack', description: 'roll stack down' },
        'x↔y': { kind: 'stack', description: 'swap X and Y' },
        'CHS': { kind: 'operation', description: 'change sign' },
        'y^x': { kind: 'operation', description: 'raise to power' },
        '1/x': { kind: 'operation', description: 'reciprocal' },
        '√x': { kind: 'operation', description: 'square root' },
        'LN': { kind: 'operation', description: 'natural logarithm' },
        'e^x': { kind: 'operation', description: 'exponential' },
        'n': { kind: 'financial', description: 'store or calculate periods' },
        'i': { kind: 'financial', description: 'store or calculate interest rate' },
        'PV': { kind: 'financial', description: 'store or calculate present value' },
        'PMT': { kind: 'financial', description: 'store or calculate payment' },
        'FV': { kind: 'financial', description: 'store or calculate future value' },
        'CFo': { kind: 'cash-flow', description: 'store initial cash flow' },
        'CFj': { kind: 'cash-flow', description: 'store cash flow' },
        'Nj': { kind: 'cash-flow', description: 'repeat cash flow' },
        'NPV': { kind: 'cash-flow', description: 'calculate net present value' },
        'IRR': { kind: 'cash-flow', description: 'calculate internal rate of return' },
        'Σ': { kind: 'cash-flow', description: 'sum cash flows' },
        '%': { kind: 'operation', description: 'calculate percentage' },
        '%T': { kind: 'operation', description: 'percentage of total' },
        'Δ%': { kind: 'operation', description: 'percentage change' },
        'Σ+': { kind: 'statistics', description: 'add to data set' },
        'Σ-': { kind: 'statistics', description: 'remove from data set' },
        'x̄,w': { kind: 'statistics', description: 'weighted mean' },
        'x̄': { kind: 'statistics', description: 'mean' },
        'x̄,r': { kind: 'statistics', description: 'mean' },
        'ŷ,r': { kind: 'statistics', description: 'Y estimate' },
        'x̂,r': { kind: 'statistics', description: 'X estimate' },
        's': { kind: 'statistics', description: 'standard deviation' },
        'STO': { kind: 'memory', description: 'store to memory' },
        'RCL': { kind: 'memory', description: 'recall from memory' },
        'BEG': { kind: 'mode', description: 'beginning-of-period payments' },
        'END': { kind: 'mode', description: 'end-of-period payments' },
        'DATE': { kind: 'date', description: 'calculate future or past date' },
        'ΔDYS': { kind: 'date', description: 'calculate days between dates' },
        'D.MY': { kind: 'mode', description: 'use day-month-year dates' },
        'M.DY': { kind: 'mode', description: 'use month-day-year dates' },
        'FRAC': { kind: 'operation', description: 'fractional part' },
        'INTG': { kind: 'operation', description: 'integer part' },
        'n!': { kind: 'operation', description: 'factorial' },
        '12×': { kind: 'financial', description: 'multiply by 12' },
        '12÷': { kind: 'financial', description: 'divide by 12' },
        'RND': { kind: 'operation', description: 'round to display precision' },
        'LSTx': { kind: 'stack', description: 'recall last X' },
        'P/R': { kind: 'conversion', description: 'polar to rectangular' },
        '→P': { kind: 'conversion', description: 'rectangular to polar' },
        '→H': { kind: 'conversion', description: 'decimal hours to H.MMSS' },
        '→DEG': { kind: 'conversion', description: 'radians to degrees' },
        '→RAD': { kind: 'conversion', description: 'degrees to radians' },
        'SL': { kind: 'depreciation', description: 'straight-line depreciation' },
        'SOYD': { kind: 'depreciation', description: 'sum-of-years depreciation' },
        'DB': { kind: 'depreciation', description: 'declining-balance depreciation' },
        'PRICE': { kind: 'bond', description: 'bond price' },
        'YTM': { kind: 'bond', description: 'bond yield to maturity' },
        'AMORT': { kind: 'amortization', description: 'amortization' },
        'INT': { kind: 'amortization', description: 'amortization interest' },
        'CLx': { kind: 'clear', description: 'clear X register' },
        'REG': { kind: 'clear', description: 'clear registers' },
        'FIN': { kind: 'clear', description: 'clear financial registers' },
        'ON': { kind: 'clear', description: 'clear display and stack' },
        'PREFIX': { kind: 'mode', description: 'clear prefix' },
        'MEM': { kind: 'memory', description: 'show storage registers' },
        'x=0': { kind: 'test', description: 'test whether X is zero' },
        'x≤y': { kind: 'test', description: 'test whether X is at most Y' },
        'XYZT': { kind: 'debug', description: 'toggle stack display' },
        'PSE': { kind: 'unsupported', description: 'program pause' },
        'R/S': { kind: 'unsupported', description: 'program run or stop' },
        'SST': { kind: 'unsupported', description: 'single-step program' },
        'BST': { kind: 'unsupported', description: 'program back step' },
        'GTO': { kind: 'unsupported', description: 'program go to line' },
        'PRGM': { kind: 'unsupported', description: 'program mode' }
    });

    const DIGITS = new Set(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
    const MEMORY_OPERATORS = new Map([['+', 'add'], ['−', 'subtract'], ['×', 'multiply'], ['÷', 'divide']]);

    function result(value, extra = {}) {
        return Object.freeze({ status: 'ok', value, ...extra });
    }

    function solveInterest(equation, derivative, initialGuess) {
        let value = initialGuess;
        const maxIterations = 100;
        for (let iteration = 0; iteration < maxIterations; iteration++) {
            const error = equation(value);
            if (Math.abs(error) < 1e-7) {
                return { status: 'ok', value, iterations: iteration + 1 };
            }
            const slope = derivative ? derivative(value) : (equation(value + 1e-7) - error) / 1e-7;
            if (!Number.isFinite(slope) || slope === 0) break;
            const next = value - error / slope;
            if (!Number.isFinite(next)) break;
            value = Math.max(-0.999999, Math.min(10, next));
        }
        return { status: 'not-converged', value, iterations: maxIterations };
    }

    class CalculatorEngine {
        constructor(options = {}) {
            this.reset({
                displayDecimals: Number.isInteger(options.displayDecimals)
                    && options.displayDecimals >= 0
                    && options.displayDecimals <= 9 ? options.displayDecimals : 4
            });
        }

        reset(options = {}) {
            this.stack = [0, 0, 0, 0];
            this.lastX = 0;
            this.memory = new Array(20).fill(0);
            this.statistics = { count: 0, sumX: 0, sumY: 0, sumX2: 0, sumY2: 0, sumXY: 0 };
            this.stats = [];
            this.financial = { n: 0, i: 0, pv: 0, pmt: 0, fv: 0 };
            this.cashFlows = [];
            this.cashFlowCounts = [];
            this.beginMode = false;
            this.dateFormat = 'MDY';
            this.displayDecimals = options.displayDecimals ?? this.displayDecimals ?? 4;
            this.display = (0).toFixed(this.displayDecimals);
            this.isNewNumber = true;
            this.isTyping = false;
            this.decimalEntered = false;
            this.isEnteringExponent = false;
            this.stackLiftEnabled = true;
            this.justCalculated = false;
            this.fActive = false;
            this.gActive = false;
            this.waitingForRegister = null;
            this.waitingForRegisterOp = null;
            this.waitingForRegisterDot = false;
            this.lastCommandStatus = 'ok';
            return result(this.getX());
        }

        get n() { return this.financial.n; }
        set n(value) { this.financial.n = value; }
        get i() { return this.financial.i; }
        set i(value) { this.financial.i = value; }
        get pv() { return this.financial.pv; }
        set pv(value) { this.financial.pv = value; }
        get pmt() { return this.financial.pmt; }
        set pmt(value) { this.financial.pmt = value; }
        get fv() { return this.financial.fv; }
        set fv(value) { this.financial.fv = value; }

        isDigit(key) {
            return DIGITS.has(key);
        }

        getX() {
            if (this.isTyping) return Number.parseFloat(this.display.replaceAll(',', '')) || 0;
            return this.stack[0];
        }

        syncEntryToStack() {
            const value = this.getX();
            this.stack[0] = value;
            return value;
        }

        setX(value, options = {}) {
            this.stack[0] = value;
            this.display = this.formatNumber(value);
            this.isNewNumber = true;
            this.isTyping = false;
            this.decimalEntered = false;
            this.isEnteringExponent = false;
            this.stackLiftEnabled = options.stackLift ?? true;
            this.justCalculated = options.justCalculated ?? true;
            return value;
        }

        liftStack() {
            this.stack[3] = this.stack[2];
            this.stack[2] = this.stack[1];
            this.stack[1] = this.stack[0];
        }

        dropStack() {
            this.stack[0] = this.stack[1];
            this.stack[1] = this.stack[2];
            this.stack[2] = this.stack[3];
        }

        enterDigit(digit) {
            if (!DIGITS.has(digit)) return result(this.getX(), { status: 'invalid-input' });
            if (this.isEnteringExponent) {
                const exponentStart = this.display.indexOf('e') + 1;
                const exponent = this.display.slice(exponentStart).replace('-', '').replace('+', '');
                if (exponent.length < 2) this.display += digit;
                return result(this.syncEntryToStack());
            }
            if (this.isNewNumber) {
                if (this.stackLiftEnabled) this.liftStack();
                this.display = digit;
                this.isNewNumber = false;
                this.isTyping = true;
                this.justCalculated = false;
                this.stackLiftEnabled = true;
            } else if (this.display.replace(/[^0-9]/g, '').length < 10) {
                this.display = this.display === '0' ? digit : this.display + digit;
                this.isTyping = true;
                this.justCalculated = false;
            }
            return result(this.syncEntryToStack());
        }

        enterDecimal() {
            if (this.isNewNumber) {
                if (this.stackLiftEnabled) this.liftStack();
                this.display = '0.';
                this.isNewNumber = false;
                this.isTyping = true;
                this.decimalEntered = true;
                this.justCalculated = false;
                this.stackLiftEnabled = true;
            } else if (!this.decimalEntered && !this.display.includes('.')) {
                this.display += '.';
                this.decimalEntered = true;
                this.justCalculated = false;
            }
            return result(this.syncEntryToStack());
        }

        enterExponent() {
            if (!this.display.includes('e')) {
                if (this.isNewNumber) {
                    if (this.stackLiftEnabled) this.liftStack();
                    this.display = '1';
                    this.isNewNumber = false;
                    this.isTyping = true;
                    this.justCalculated = false;
                    this.stackLiftEnabled = true;
                }
                this.display += 'e';
                this.isEnteringExponent = true;
            }
            this.syncEntryToStack();
            return result(this.display);
        }

        finalizeExponentEntry() {
            if (!this.isEnteringExponent) return this.getX();
            const [mantissa, rawExponent = '0'] = this.display.split('e');
            const exponent = rawExponent === '' || rawExponent === '-' || rawExponent === '+' ? 0 : Number.parseInt(rawExponent, 10);
            const value = Number.parseFloat(mantissa) * (10 ** exponent);
            this.setX(value);
            return value;
        }

        enter() {
            this.finalizeExponentEntry();
            const value = this.getX();
            if (this.isTyping) this.stack[0] = value;
            this.liftStack();
            this.stackLiftEnabled = false;
            this.setX(value, { stackLift: false });
            return result(value);
        }

        pushStack(value) {
            this.liftStack();
            this.stack[0] = value;
        }

        popStack() {
            const value = this.stack[0];
            this.dropStack();
            return value;
        }

        binary(operation) {
            this.finalizeExponentEntry();
            const x = this.getX();
            const y = this.stack[1];
            this.lastX = x;
            this.dropStack();
            const value = operation(y, x);
            this.setX(value);
            return result(value, { lastX: x });
        }

        unary(operation) {
            this.finalizeExponentEntry();
            const x = this.getX();
            this.lastX = x;
            const value = operation(x);
            this.setX(value);
            return result(value, { lastX: x });
        }

        add() { return this.binary((y, x) => y + x); }
        subtract() { return this.binary((y, x) => y - x); }
        multiply() { return this.binary((y, x) => y * x); }
        divide() { return this.binary((y, x) => x === 0 ? Infinity : y / x); }
        power() { return this.binary((y, x) => y ** x); }
        reciprocal() { return this.unary(x => x === 0 ? Infinity : 1 / x); }
        squareRoot() { return this.unary(Math.sqrt); }
        naturalLog() { return this.unary(Math.log); }
        exponential() { return this.unary(Math.exp); }
        fractionalPart() { return this.unary(x => x - Math.floor(x)); }
        integerPart() { return this.unary(Math.floor); }
        factorial() {
            return this.unary(n => {
                n = Math.floor(n);
                if (n < 0 || !Number.isFinite(n)) return NaN;
                if (n > 69) return Infinity;
                let value = 1;
                for (let index = 2; index <= n; index++) value *= index;
                return value;
            });
        }

        changeSign() {
            if (this.isEnteringExponent) {
                const start = this.display.indexOf('e') + 1;
                const exponent = this.display.slice(start);
                this.display = this.display.slice(0, start) + (exponent.startsWith('-') ? exponent.slice(1) : `-${exponent}`);
                this.syncEntryToStack();
                return result(this.display);
            }
            if (this.isTyping) {
                this.display = this.display.startsWith('-') ? this.display.slice(1) : `-${this.display}`;
                return result(this.syncEntryToStack());
            }
            return result(this.setX(-this.getX()));
        }

        rollDown() {
            this.stack.push(this.stack.shift());
            return result(this.setX(this.stack[0]));
        }

        swapXY() {
            [this.stack[0], this.stack[1]] = [this.stack[1], this.stack[0]];
            return result(this.setX(this.stack[0]), { y: this.stack[1] });
        }

        storeFinancial(name) {
            this.financial[name] = this.getX();
            this.setX(this.financial[name]);
            this.justCalculated = false;
            return result(this.financial[name], { operation: 'store', register: name });
        }

        storeN() { return this.storeFinancial('n'); }
        storeI() { return this.storeFinancial('i'); }
        storePV() { return this.storeFinancial('pv'); }
        storePMT() { return this.storeFinancial('pmt'); }
        storeFV() { return this.storeFinancial('fv'); }

        calculateFV() {
            this.lastX = this.getX();
            const rate = this.i / 100;
            const value = rate === 0
                ? -this.pv - this.pmt * this.n
                : -this.pv * ((1 + rate) ** this.n)
                    - this.pmt * (((1 + rate) ** this.n - 1) / rate) * (this.beginMode ? 1 + rate : 1);
            this.fv = this.setX(value);
            return result(value);
        }

        calculatePV() {
            this.lastX = this.getX();
            const rate = this.i / 100;
            let value;
            if (rate === 0) value = -this.pmt * this.n - this.fv;
            else {
                const annuity = ((1 - (1 + rate) ** -this.n) / rate) * (this.beginMode ? 1 + rate : 1);
                value = -(this.pmt * annuity + this.fv / ((1 + rate) ** this.n));
            }
            this.pv = this.setX(value);
            return result(value);
        }

        calculatePMT() {
            this.lastX = this.getX();
            const rate = this.i / 100;
            let value;
            if (rate === 0) value = -(this.pv + this.fv) / this.n;
            else {
                const exponent = this.n * Math.log1p(rate);
                const growth = rate > -1 ? Math.exp(exponent) : (1 + rate) ** this.n;
                const growthMinusOne = rate > -1 ? Math.expm1(exponent) : growth - 1;
                value = -((this.pv * rate * growth + this.fv * rate) / growthMinusOne)
                    / (this.beginMode ? 1 + rate : 1);
            }
            this.pmt = this.setX(value);
            return result(value);
        }

        calculateN() {
            this.lastX = this.getX();
            const rate = this.i / 100;
            let value;
            if (rate === 0) {
                value = this.pmt === 0
                    ? (this.pv + this.fv === 0 ? 0 : NaN)
                    : -(this.pv + this.fv) / this.pmt;
            } else if (rate > -1) {
                const adjustedPmt = this.beginMode ? this.pmt * (1 + rate) : this.pmt;
                const denominator = this.pv * rate + adjustedPmt;
                const ratio = (adjustedPmt - this.fv * rate) / denominator;
                const difference = -(this.pv + this.fv) * rate / denominator;
                const logRatio = Math.abs(difference) < 0.5 ? Math.log1p(difference) : Math.log(ratio);
                value = ratio > 0 ? logRatio / Math.log1p(rate) : NaN;
            }
            if (!Number.isFinite(value)) {
                this.setX(NaN);
                this.lastCommandStatus = 'invalid-input';
                return { status: 'invalid-input', value: NaN, message: 'Cannot calculate periods with these cash flows' };
            }
            const nearest = Math.round(value);
            const exponent = rate === 0 ? 0 : -nearest * Math.log1p(rate);
            const annuity = rate === 0 ? nearest
                : -Math.expm1(exponent) / rate * (this.beginMode ? 1 + rate : 1);
            const paymentValue = this.pmt * annuity;
            const futureValue = this.fv * Math.exp(exponent);
            const residual = this.pv + paymentValue + futureValue;
            const tolerance = 16 * Number.EPSILON
                * (Math.abs(this.pv) + Math.abs(paymentValue) + Math.abs(futureValue));
            // Check the cash-flow equation before rounding an almost-integer period.
            const periods = Number.isFinite(residual) && Math.abs(residual) <= tolerance
                ? nearest : Math.ceil(value);
            this.n = this.setX(periods);
            this.lastCommandStatus = 'ok';
            return result(this.n);
        }

        calculateI() {
            this.lastX = this.getX();
            if (this.n === 0) {
                this.i = this.setX(0);
                return result(0);
            }
            const equation = rate => {
                if (rate === 0) return this.pv + this.pmt * this.n + this.fv;
                const annuity = ((1 + rate) ** this.n - 1) / (rate * ((1 + rate) ** this.n));
                return this.pv + this.pmt * annuity * (this.beginMode ? 1 + rate : 1)
                    + this.fv / ((1 + rate) ** this.n);
            };
            const solution = solveInterest(equation, null, 0.01);
            if (solution.status === 'ok') this.i = this.setX(solution.value * 100);
            else this.setX(NaN);
            this.lastCommandStatus = solution.status;
            return { ...solution, value: solution.status === 'ok' ? solution.value * 100 : NaN };
        }

        storeCFo() {
            this.cashFlows = [this.getX()];
            this.cashFlowCounts = [1];
            this.setX(this.cashFlows[0]);
            this.justCalculated = false;
            return result(this.cashFlows[0]);
        }

        storeCFj() {
            const value = this.getX();
            this.cashFlows.push(value);
            this.cashFlowCounts.push(1);
            this.setX(value);
            this.justCalculated = false;
            return result(value);
        }

        storeNj() {
            const count = Math.max(0, Math.floor(this.getX()));
            if (this.cashFlowCounts.length) this.cashFlowCounts[this.cashFlowCounts.length - 1] = count;
            this.setX(count);
            this.justCalculated = false;
            return result(count);
        }

        calculateNPV() {
            this.lastX = this.getX();
            const rate = this.i / 100;
            let value = this.cashFlows[0] || 0;
            let period = 1;
            for (let index = 1; index < this.cashFlows.length; index++) {
                for (let repeat = 0; repeat < (this.cashFlowCounts[index] || 1); repeat++) {
                    value += this.cashFlows[index] / ((1 + rate) ** period++);
                }
            }
            this.setX(value);
            return result(value);
        }

        calculateIRR() {
            this.lastX = this.getX();
            if (this.cashFlows.length < 2) return result(this.setX(0));
            const equation = rate => {
                let value = this.cashFlows[0];
                let period = 1;
                for (let index = 1; index < this.cashFlows.length; index++) {
                    for (let repeat = 0; repeat < (this.cashFlowCounts[index] || 1); repeat++) {
                        value += this.cashFlows[index] / ((1 + rate) ** period++);
                    }
                }
                return value;
            };
            const solution = solveInterest(equation, null, 0.1);
            if (solution.status === 'ok') this.setX(solution.value * 100);
            else this.setX(NaN);
            this.lastCommandStatus = solution.status;
            return { ...solution, value: solution.status === 'ok' ? solution.value * 100 : NaN };
        }

        sumCashFlows() {
            const value = this.cashFlows.reduce((sum, cashFlow, index) =>
                sum + cashFlow * (this.cashFlowCounts[index] || 1), 0);
            return result(this.setX(value));
        }

        percent() { return this.unary(x => x / 100 * this.stack[1]); }
        percentOfTotal() { return this.unary(x => this.stack[1] === 0 ? Infinity : x / this.stack[1] * 100); }
        percentChange() { return this.unary(x => this.stack[1] === 0 ? Infinity : (x - this.stack[1]) / this.stack[1] * 100); }

        store(register) {
            this.memory[register] = this.getX();
            this.isNewNumber = true;
            this.isTyping = false;
            this.decimalEntered = false;
            return result(this.memory[register], { register });
        }

        recall(register) {
            this.pushStack(this.memory[register] ?? 0);
            this.setX(this.stack[0]);
            return result(this.getX(), { register });
        }

        storeArithmetic(register, operation) {
            const x = this.getX();
            const memory = this.memory[register] || 0;
            const operations = {
                add: () => memory + x,
                subtract: () => memory - x,
                multiply: () => memory * x,
                divide: () => memory / x
            };
            this.memory[register] = operations[operation]();
            this.isNewNumber = true;
            this.isTyping = false;
            this.decimalEntered = false;
            return result(this.memory[register], { register });
        }

        recallArithmetic(register, operation) {
            const x = this.getX();
            const memory = this.memory[register] || 0;
            this.lastX = x;
            const operations = {
                add: () => x + memory,
                subtract: () => x - memory,
                multiply: () => x * memory,
                divide: () => x / memory
            };
            this.liftStack();
            this.setX(operations[operation]());
            return result(this.getX(), { register, lastX: x });
        }

        sigmaPlus() {
            const x = this.getX();
            const y = this.stack[1];
            this.statistics.count++;
            this.statistics.sumX += x;
            this.statistics.sumY += y;
            this.statistics.sumX2 += x * x;
            this.statistics.sumY2 += y * y;
            this.statistics.sumXY += x * y;
            this.stats.push({ x, y });
            return result(this.setX(this.statistics.count));
        }

        sigmaMinus() {
            const x = this.getX();
            const y = this.stack[1];
            this.statistics.count = Math.max(0, this.statistics.count - 1);
            this.statistics.sumX -= x;
            this.statistics.sumY -= y;
            this.statistics.sumX2 -= x * x;
            this.statistics.sumY2 -= y * y;
            this.statistics.sumXY -= x * y;
            const index = this.stats.findIndex(point => point.x === x && point.y === y);
            if (index >= 0) this.stats.splice(index, 1);
            return result(this.setX(this.statistics.count));
        }

        meanWeighted() {
            const { count, sumX, sumY, sumXY } = this.statistics;
            if (!count) return result(this.setX(0));
            const value = sumX === 0 ? 0 : sumXY / sumX;
            this.stack[1] = sumY / count;
            return result(this.setX(value));
        }

        meanLinearReg() {
            const { count, sumX, sumY } = this.statistics;
            if (!count) return result(this.setX(0));
            this.stack[1] = sumY / count;
            return result(this.setX(sumX / count));
        }

        standardDeviation() {
            const { count, sumX, sumY, sumX2, sumY2 } = this.statistics;
            if (count < 2) return result(this.setX(0));
            const sx = Math.sqrt(Math.max(0, (sumX2 - sumX * sumX / count) / (count - 1)));
            const sy = Math.sqrt(Math.max(0, (sumY2 - sumY * sumY / count) / (count - 1)));
            this.stack[1] = sy;
            return result(this.setX(sx));
        }

        regression() {
            const { count, sumX, sumY, sumX2, sumXY } = this.statistics;
            const denominator = count * sumX2 - sumX * sumX;
            if (count < 2 || denominator === 0) return null;
            const slope = (count * sumXY - sumX * sumY) / denominator;
            return { slope, intercept: (sumY - slope * sumX) / count };
        }

        yEstimate() {
            const regression = this.regression();
            if (!regression) return result(this.setX(0));
            const value = regression.intercept + regression.slope * this.getX();
            this.stack[1] = regression.slope;
            return result(this.setX(value));
        }

        xEstimate() {
            const regression = this.regression();
            if (!regression || regression.slope === 0) return result(this.setX(0));
            const value = (this.getX() - regression.intercept) / regression.slope;
            this.stack[1] = 1 / regression.slope;
            return result(this.setX(value));
        }

        setBeginMode() { this.beginMode = true; return result(true); }
        setEndMode() { this.beginMode = false; return result(false); }
        setDateFormatDMY() { this.dateFormat = 'DMY'; return result(this.dateFormat); }
        setDateFormatMDY() { this.dateFormat = 'MDY'; return result(this.dateFormat); }

        parseDate(value) {
            const whole = Math.floor(value);
            const packed = Math.round((value - whole) * 1000000);
            const month = this.dateFormat === 'MDY' ? whole : Math.floor(packed / 10000);
            const day = this.dateFormat === 'MDY' ? Math.floor(packed / 10000) : whole;
            const year = packed % 10000;
            const date = new Date(year, month - 1, day);
            if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
                return null;
            }
            return date;
        }

        packDate(date) {
            const month = date.getMonth() + 1;
            const day = date.getDate();
            const year = date.getFullYear();
            return this.dateFormat === 'MDY'
                ? month + (day * 10000 + year) / 1000000
                : day + (month * 10000 + year) / 1000000;
        }

        date() {
            const start = this.parseDate(this.stack[1]);
            if (!start) return { status: 'invalid-input', value: NaN, message: 'Invalid date' };
            start.setDate(start.getDate() + Math.floor(this.getX()));
            this.stack[1] = start.getDay() === 0 ? 7 : start.getDay();
            return result(this.setX(this.packDate(start)));
        }

        daysBetween() {
            const first = this.parseDate(this.stack[1]);
            const second = this.parseDate(this.stack[0]);
            if (!first || !second) return { status: 'invalid-input', value: NaN, message: 'Invalid date' };
            const [y1, m1, d1] = [first.getFullYear(), first.getMonth() + 1, first.getDate()];
            const [y2, m2, d2] = [second.getFullYear(), second.getMonth() + 1, second.getDate()];
            const actual = Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
            this.stack[1] = (y2 - y1) * 360 + (m2 - m1) * 30 + d2 - d1;
            return result(this.setX(actual));
        }

        polarToRect() {
            const radius = this.stack[1];
            const theta = this.getX() * Math.PI / 180;
            this.stack[1] = radius * Math.sin(theta);
            return result(this.setX(radius * Math.cos(theta)));
        }

        rectToPolar() {
            const x = this.stack[1];
            const y = this.getX();
            this.stack[1] = Math.atan2(y, x) * 180 / Math.PI;
            return result(this.setX(Math.hypot(x, y)));
        }

        hoursToHMS() {
            const hours = this.getX();
            const h = Math.floor(hours);
            const minuteTotal = (hours - h) * 60;
            const m = Math.floor(minuteTotal);
            const s = Math.round((minuteTotal - m) * 60);
            return result(this.setX(h + m / 100 + s / 10000));
        }

        hmsToHours() {
            const hms = this.getX();
            const h = Math.floor(hms);
            const m = Math.floor((hms - h) * 100);
            const s = Math.round((((hms - h) * 100) - m) * 100);
            return result(this.setX(h + m / 60 + s / 3600));
        }

        radToDeg() { return this.unary(x => x * 180 / Math.PI); }
        degToRad() { return this.unary(x => x * Math.PI / 180); }
        multiply12() { return this.unary(x => x * 12); }
        divide12() { return this.unary(x => x / 12); }
        round() {
            const factor = 10 ** this.displayDecimals;
            return this.unary(x => Math.round(x * factor) / factor);
        }

        recallLastX() {
            this.pushStack(this.lastX);
            return result(this.setX(this.lastX));
        }

        clearX() {
            this.stack[0] = 0;
            this.display = '0';
            this.isNewNumber = false;
            this.isTyping = false;
            this.decimalEntered = false;
            this.isEnteringExponent = false;
            this.justCalculated = false;
            return result(0);
        }

        clearAll() {
            this.stack = [0, 0, 0, 0];
            this.display = (0).toFixed(this.displayDecimals);
            this.isNewNumber = true;
            this.isTyping = false;
            this.decimalEntered = false;
            this.isEnteringExponent = false;
            this.stackLiftEnabled = true;
            this.justCalculated = false;
            this.fActive = false;
            this.gActive = false;
            this.waitingForRegister = null;
            this.waitingForRegisterOp = null;
            this.waitingForRegisterDot = false;
            return result(0);
        }

        clearRegisters() {
            this.memory = new Array(20).fill(0);
            this.financial = { n: 0, i: 0, pv: 0, pmt: 0, fv: 0 };
            this.cashFlows = [];
            this.cashFlowCounts = [];
            this.statistics = { count: 0, sumX: 0, sumY: 0, sumX2: 0, sumY2: 0, sumXY: 0 };
            this.stats = [];
            this.clearAll();
            return result(0);
        }

        clearFinancial() {
            this.financial = { n: 0, i: 0, pv: 0, pmt: 0, fv: 0 };
            return result(0);
        }

        bondPrice() {
            const rate = this.i / 100;
            const value = rate === 0
                ? this.fv + this.pmt * this.n
                : this.pmt * (1 - (1 + rate) ** -this.n) / rate + this.fv / ((1 + rate) ** this.n);
            return result(this.setX(value));
        }

        bondYTM() {
            const equation = rate => {
                const price = rate === 0
                    ? this.fv + this.pmt * this.n
                    : this.pmt * (1 - (1 + rate) ** -this.n) / rate
                        + this.fv / ((1 + rate) ** this.n);
                return price + this.pv;
            };
            const solution = solveInterest(equation, null, 0.05);
            if (solution.status === 'ok') {
                this.i = this.setX(solution.value * 100);
                return { ...solution, value: solution.value * 100 };
            }
            this.setX(NaN);
            return { ...solution, value: NaN };
        }

        straightLineDepreciation() {
            return result(this.setX(this.n === 0 ? 0 : (this.pv - this.fv) / this.n));
        }

        sumOfYearsDepreciation() {
            const period = Math.floor(this.getX());
            if (period < 1 || period > this.n || this.n === 0) return result(this.setX(0));
            const base = this.pv - this.fv;
            const sum = this.n * (this.n + 1) / 2;
            const value = base * (this.n - period + 1) / sum;
            this.stack[1] = this.pv - base * (period * (2 * this.n - period + 1) / 2) / sum;
            return result(this.setX(value));
        }

        decliningBalanceDepreciation() {
            const period = Math.floor(this.getX());
            if (period < 1 || period > this.n || this.n === 0) return result(this.setX(0));
            const rate = (this.i / 100) / this.n;
            let bookValue = this.pv;
            let value = 0;
            for (let year = 1; year <= period; year++) {
                value = Math.min(bookValue * rate, bookValue - this.fv);
                bookValue -= value;
            }
            this.stack[1] = bookValue;
            return result(this.setX(value));
        }

        amortization() {
            const start = Math.floor(this.stack[1]);
            const end = Math.floor(this.getX());
            if (start < 1 || end < start || end > this.n) return result(this.setX(0));
            const rate = this.i / 100;
            let balance = this.pv;
            let interest = 0;
            let principal = 0;
            for (let payment = 1; payment <= end; payment++) {
                const periodInterest = this.beginMode && payment === 1 ? 0 : balance * rate;
                const periodPrincipal = -this.pmt - periodInterest;
                balance -= periodPrincipal;
                if (payment >= start) {
                    interest += periodInterest;
                    principal += periodPrincipal;
                }
            }
            this.stack[2] = Math.abs(balance);
            this.stack[1] = Math.abs(interest);
            return result(this.setX(Math.abs(principal)));
        }

        amortizationInterest() {
            this.lastX = this.getX();
            this.amortization();
            return result(this.setX(-this.stack[1]));
        }

        testXZero() { return result(this.getX() === 0, { test: true }); }
        testXLessOrEqual() { return result(this.getX() <= this.stack[1], { test: true }); }
        testXGreaterThanZero() { return result(this.getX() > 0, { test: true }); }
        testXLessThanY() { return result(this.getX() < this.stack[1], { test: true }); }

        execute(command) {
            const handlers = {
                '+': () => this.add(),
                '−': () => this.subtract(),
                '×': () => this.multiply(),
                '÷': () => this.divide(),
                ENTER: () => this.enter(),
                'R↓': () => this.rollDown(),
                'x↔y': () => this.swapXY(),
                CHS: () => this.changeSign(),
                'y^x': () => this.power(),
                '1/x': () => this.reciprocal(),
                '√x': () => this.squareRoot(),
                LN: () => this.naturalLog(),
                'e^x': () => this.exponential(),
                n: () => this.isTyping || !this.isNewNumber || this.justCalculated ? this.storeN() : this.calculateN(),
                i: () => this.isTyping || !this.isNewNumber || this.justCalculated ? this.storeI() : this.calculateI(),
                PV: () => this.isTyping || !this.isNewNumber || this.justCalculated ? this.storePV() : this.calculatePV(),
                PMT: () => this.isTyping || !this.isNewNumber || this.justCalculated ? this.storePMT() : this.calculatePMT(),
                FV: () => this.isTyping || !this.isNewNumber || this.justCalculated ? this.storeFV() : this.calculateFV(),
                CFo: () => this.storeCFo(),
                CFj: () => this.storeCFj(),
                Nj: () => this.storeNj(),
                NPV: () => this.calculateNPV(),
                IRR: () => this.calculateIRR(),
                'Σ': () => this.sumCashFlows(),
                '%': () => this.percent(),
                '%T': () => this.percentOfTotal(),
                'Δ%': () => this.percentChange(),
                'Σ+': () => this.sigmaPlus(),
                'Σ-': () => this.sigmaMinus(),
                'x̄,w': () => this.meanWeighted(),
                'x̄': () => this.meanLinearReg(),
                'x̄,r': () => this.meanLinearReg(),
                'ŷ,r': () => this.yEstimate(),
                'x̂,r': () => this.xEstimate(),
                s: () => this.standardDeviation(),
                STO: () => {
                    this.waitingForRegister = 'store';
                    this.waitingForRegisterDot = false;
                    return result(null, { awaiting: 'register' });
                },
                RCL: () => {
                    this.waitingForRegister = 'recall';
                    this.waitingForRegisterDot = false;
                    return result(null, { awaiting: 'register' });
                },
                BEG: () => this.setBeginMode(),
                END: () => this.setEndMode(),
                DATE: () => this.date(),
                'ΔDYS': () => this.daysBetween(),
                'D.MY': () => this.setDateFormatDMY(),
                'M.DY': () => this.setDateFormatMDY(),
                FRAC: () => this.fractionalPart(),
                INTG: () => this.integerPart(),
                'n!': () => this.factorial(),
                '12×': () => {
                    const outcome = this.multiply12();
                    this.n = this.getX();
                    this.justCalculated = false;
                    return outcome;
                },
                '12÷': () => {
                    const outcome = this.divide12();
                    this.i = this.getX();
                    this.justCalculated = false;
                    return outcome;
                },
                RND: () => this.round(),
                LSTx: () => this.recallLastX(),
                'P/R': () => this.polarToRect(),
                '→P': () => this.rectToPolar(),
                '→H': () => this.hoursToHMS(),
                '→DEG': () => this.radToDeg(),
                '→RAD': () => this.degToRad(),
                SL: () => this.straightLineDepreciation(),
                SOYD: () => this.sumOfYearsDepreciation(),
                DB: () => this.decliningBalanceDepreciation(),
                PRICE: () => this.bondPrice(),
                YTM: () => this.bondYTM(),
                AMORT: () => this.amortization(),
                INT: () => this.amortizationInterest(),
                CLx: () => this.clearX(),
                REG: () => this.clearRegisters(),
                FIN: () => this.clearFinancial(),
                ON: () => this.clearAll(),
                PREFIX: () => {
                    this.fActive = false;
                    this.gActive = false;
                    return result(null);
                },
                'x=0': () => this.testXZero(),
                'x≤y': () => this.testXLessOrEqual(),
                MEM: () => result(null, { action: 'show-memory' }),
                XYZT: () => result(null, { action: 'toggle-stack' })
            };
            const handler = handlers[command];
            if (!handler) return { status: COMMANDS[command]?.kind === 'unsupported' ? 'unsupported' : 'unknown-command', value: this.getX(), command };
            const outcome = handler();
            this.lastCommandStatus = outcome.status || 'ok';
            return { ...outcome, command };
        }

        press(key, metadata = {}) {
            const primary = metadata.primary ?? key;
            const shiftedF = metadata.f ?? '';
            const shiftedG = metadata.g ?? '';
            let command = primary;

            if (this.fActive) {
                if (DIGITS.has(key)) {
                    this.fActive = false;
                    const value = this.isEnteringExponent ? this.finalizeExponentEntry() : this.getX();
                    this.displayDecimals = Number(key);
                    if (this.isTyping) this.setX(value);
                    else this.display = this.formatNumber(value);
                    return { status: 'ok', command: 'precision', value: this.displayDecimals, key };
                }
                this.fActive = false;
                command = shiftedF || (key === 'plus' ? 'XYZT' : primary);
            } else if (this.gActive) {
                this.gActive = false;
                command = shiftedG || primary;
            }

            if (key === 'f') {
                this.fActive = true;
                this.gActive = false;
                return { status: 'ok', command: 'f', modifier: true };
            }
            if (key === 'g') {
                this.gActive = true;
                this.fActive = false;
                return { status: 'ok', command: 'g', modifier: true };
            }

            if (this.waitingForRegister && key === 'decimal') {
                this.waitingForRegisterDot = !this.waitingForRegisterDot;
                return { status: 'ok', command: this.waitingForRegister === 'store' ? 'STO' : 'RCL', awaiting: 'register' };
            }

            if (this.waitingForRegister && DIGITS.has(key)) {
                const register = Number(key) + (this.waitingForRegisterDot ? 10 : 0);
                const registerName = this.waitingForRegisterDot ? `.${key}` : String(key);
                const operation = this.waitingForRegisterOp;
                const action = this.waitingForRegister;
                this.waitingForRegister = null;
                this.waitingForRegisterOp = null;
                this.waitingForRegisterDot = false;
                const outcome = action === 'store'
                    ? (operation ? this.storeArithmetic(register, operation) : this.store(register))
                    : (operation ? this.recallArithmetic(register, operation) : this.recall(register));
                return { ...outcome, command: action === 'store' ? 'STO' : 'RCL', register, registerName, key };
            }

            if (this.waitingForRegister && MEMORY_OPERATORS.has(command)) {
                this.waitingForRegisterOp = MEMORY_OPERATORS.get(command);
                return { status: 'ok', command, awaiting: 'register' };
            }

            if (DIGITS.has(key) && command === key) return { ...this.enterDigit(key), command: key, key };
            if (key === 'decimal' && command === '.') return { ...this.enterDecimal(), command, key };
            if (key === 'eex' && command === 'EEX') return { ...this.enterExponent(), command, key };

            return { ...this.execute(command), key };
        }

        addThousandsSeparator(value) {
            const [integer, fraction] = String(value).split('.');
            const formatted = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
            return fraction === undefined ? formatted : `${formatted}.${fraction}`;
        }

        formatNumber(value) {
            if (typeof value !== 'number' || !Number.isFinite(value)) return 'Error';
            if (Math.abs(value) >= 1e10 || (Math.abs(value) < 1e-4 && value !== 0)) {
                return value.toExponential(this.displayDecimals);
            }
            return this.addThousandsSeparator(value.toFixed(this.displayDecimals));
        }

        snapshot() {
            return JSON.parse(JSON.stringify({
                stack: this.stack,
                lastX: this.lastX,
                memory: this.memory,
                statistics: this.statistics,
                financial: this.financial,
                cashFlows: this.cashFlows,
                cashFlowCounts: this.cashFlowCounts,
                beginMode: this.beginMode,
                dateFormat: this.dateFormat,
                displayDecimals: this.displayDecimals,
                display: this.display,
                isNewNumber: this.isNewNumber,
                isTyping: this.isTyping,
                decimalEntered: this.decimalEntered,
                isEnteringExponent: this.isEnteringExponent,
                stackLiftEnabled: this.stackLiftEnabled
            }));
        }
    }

    return { CalculatorEngine, COMMANDS, solveInterest };
});
