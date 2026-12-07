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
        'Σ': { kind: 'clear', description: 'clear statistics registers and stack' },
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
        'AMORT': { kind: 'amortization', description: 'amortize payments' },
        'INT': { kind: 'financial', description: 'calculate simple interest' },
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
        'PRGM': { kind: 'unsupported', description: 'program mode' },
        'C': { kind: 'mode', description: 'toggle compound interest for odd periods' }
    });

    const DIGITS = new Set(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
    const MEMORY_OPERATORS = new Map([['+', 'add'], ['−', 'subtract'], ['×', 'multiply'], ['÷', 'divide']]);
    const FINANCIAL_REGISTERS = Object.freeze({ n: 'n', i: 'i', PV: 'pv', PMT: 'pmt', FV: 'fv' });
    const TVM_KEYS = new Set(['n', 'i', 'PV', 'PMT', 'FV']);
    const MAX_VALUE = 9.999999999e99;
    const MIN_VALUE = 1e-99;
    const REGISTER_COUNT = 20;
    // Statistics sums live in R1–R6, as on the HP 12C.
    const STAT_REGISTERS = Object.freeze({ count: 1, sumX: 2, sumX2: 3, sumY: 4, sumY2: 5, sumXY: 6 });
    const DAY_MS = 86400000;

    function dayNumber(date) {
        return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
    }

    function daysInMonth(year, monthIndex) {
        return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
    }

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

    const DOMAIN_ERROR = Symbol('domain-error');

    function solveRate(equation, guesses) {
        for (const guess of guesses) {
            const solution = solveInterest(equation, null, guess);
            if (solution.status === 'ok' && Number.isFinite(solution.value) && solution.value > -1) {
                return solution;
            }
        }
        return { status: 'not-converged', value: NaN };
    }

    function pad2(value) {
        return String(value).padStart(2, '0');
    }

    class CalculatorEngine {
        constructor(options = {}) {
            this.reset({
                displayDecimals: Number.isInteger(options.displayDecimals)
                    && options.displayDecimals >= 0
                    && options.displayDecimals <= 9 ? options.displayDecimals : 2
            });
        }

        reset(options = {}) {
            this.stack = [0, 0, 0, 0];
            this.lastX = 0;
            this.memory = new Array(REGISTER_COUNT).fill(0);
            this.nj = new Array(REGISTER_COUNT).fill(1);
            this.financial = { n: 0, i: 0, pv: 0, pmt: 0, fv: 0 };
            this.beginMode = false;
            this.compoundOddPeriod = false;
            this.dateFormat = 'MDY';
            this.displayDecimals = options.displayDecimals ?? this.displayDecimals ?? 2;
            this.scientific = false;
            this.display = this.formatNumber(0);
            this.isNewNumber = true;
            this.isTyping = false;
            this.decimalEntered = false;
            this.isEnteringExponent = false;
            this.stackLiftEnabled = true;
            this.justCalculated = false;
            this.errorPending = false;
            this.errorCode = null;
            this.tvmChain = false;
            this.tvmDecision = undefined;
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

        // Statistics sums are stored in R1–R6, exactly as on the HP 12C.
        get statistics() {
            return Object.fromEntries(Object.entries(STAT_REGISTERS)
                .map(([name, register]) => [name, this.memory[register]]));
        }

        set statistics(values) {
            for (const [name, register] of Object.entries(STAT_REGISTERS)) {
                this.memory[register] = values?.[name] ?? 0;
            }
        }

        // Cash flows live in R0–R19; the n register holds the index of the last one.
        get cashFlowIndex() { return Math.trunc(this.financial.n); }

        get cashFlows() {
            const last = Math.max(0, Math.min(REGISTER_COUNT - 1, this.cashFlowIndex));
            return this.memory.slice(0, last + 1);
        }

        set cashFlows(values) {
            const flows = values.length ? values : [0];
            flows.forEach((value, index) => {
                this.memory[index] = value;
                this.nj[index] = 1;
            });
            this.financial.n = flows.length - 1;
        }

        get cashFlowCounts() {
            return this.nj.slice(0, this.cashFlows.length);
        }

        set cashFlowCounts(values) {
            values.forEach((value, index) => { this.nj[index] = value; });
        }

        isDigit(key) {
            return DIGITS.has(key);
        }

        clamp(value) {
            if (value === Infinity || value > MAX_VALUE) return MAX_VALUE;
            if (value === -Infinity || value < -MAX_VALUE) return -MAX_VALUE;
            if (Math.abs(value) < MIN_VALUE) return 0;
            return value;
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
            this.stack[0] = this.clamp(value);
            this.display = this.formatNumber(this.stack[0]);
            this.isNewNumber = true;
            this.isTyping = false;
            this.decimalEntered = false;
            this.isEnteringExponent = false;
            this.stackLiftEnabled = options.stackLift ?? true;
            this.justCalculated = options.justCalculated ?? true;
            return this.stack[0];
        }

        // A real 12C shows "Error N", leaves the stack untouched, and the next key only clears the message.
        fail(code, message, status = 'invalid-input') {
            if (this.isTyping) this.syncEntryToStack();
            this.display = `Error ${code}`;
            this.errorPending = true;
            this.errorCode = code;
            this.isNewNumber = true;
            this.isTyping = false;
            this.decimalEntered = false;
            this.isEnteringExponent = false;
            this.stackLiftEnabled = true;
            this.justCalculated = false;
            this.lastCommandStatus = status;
            return { status, value: null, message, errorCode: code };
        }

        inputError(message, code = 5) {
            return this.fail(code, message);
        }

        clearError() {
            this.errorPending = false;
            this.errorCode = null;
            this.display = this.formatNumber(this.stack[0]);
            this.lastCommandStatus = 'ok';
            return { status: 'ok', command: 'clear-error', value: this.stack[0] };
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
            return this.stack[0];
        }

        // Reads X and ends any number entry so the stack holds the entered value.
        takeX() {
            this.finalizeExponentEntry();
            return this.syncEntryToStack();
        }

        enter() {
            const value = this.takeX();
            this.liftStack();
            this.setX(value, { stackLift: false });
            return result(this.stack[0]);
        }

        pushStack(value) {
            this.liftStack();
            this.stack[0] = value;
        }

        // RCL and LSTx: the new value lifts the stack only when stack lift is enabled.
        pushValue(value) {
            this.takeX();
            if (this.stackLiftEnabled) this.liftStack();
            return this.setX(value);
        }

        popStack() {
            const value = this.stack[0];
            this.dropStack();
            return value;
        }

        binary(operation) {
            const x = this.takeX();
            const y = this.stack[1];
            const value = operation(y, x);
            if (value === DOMAIN_ERROR || Number.isNaN(value)) return this.fail(0, 'Improper math operation');
            this.lastX = x;
            this.dropStack();
            this.setX(value);
            return result(this.stack[0], { lastX: x });
        }

        unary(operation) {
            const x = this.takeX();
            const value = operation(x);
            if (value === DOMAIN_ERROR || Number.isNaN(value)) return this.fail(0, 'Improper math operation');
            this.lastX = x;
            this.setX(value);
            return result(this.stack[0], { lastX: x });
        }

        add() { return this.binary((y, x) => y + x); }
        subtract() { return this.binary((y, x) => y - x); }
        multiply() { return this.binary((y, x) => y * x); }
        divide() { return this.binary((y, x) => x === 0 ? DOMAIN_ERROR : y / x); }
        power() {
            return this.binary((y, x) => {
                if (y === 0 && x <= 0) return DOMAIN_ERROR;
                if (y < 0 && !Number.isInteger(x)) return DOMAIN_ERROR;
                return y ** x;
            });
        }
        reciprocal() { return this.unary(x => x === 0 ? DOMAIN_ERROR : 1 / x); }
        squareRoot() { return this.unary(x => x < 0 ? DOMAIN_ERROR : Math.sqrt(x)); }
        naturalLog() { return this.unary(x => x <= 0 ? DOMAIN_ERROR : Math.log(x)); }
        exponential() { return this.unary(Math.exp); }
        fractionalPart() { return this.unary(x => x - Math.trunc(x)); }
        integerPart() { return this.unary(Math.trunc); }
        factorial() {
            return this.unary(n => {
                if (!Number.isInteger(n) || n < 0) return DOMAIN_ERROR;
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
            this.takeX();
            this.stack.push(this.stack.shift());
            return result(this.setX(this.stack[0]));
        }

        swapXY() {
            this.takeX();
            [this.stack[0], this.stack[1]] = [this.stack[1], this.stack[0]];
            return result(this.setX(this.stack[0]), { y: this.stack[1] });
        }

        storeFinancial(name) {
            const value = this.clamp(this.takeX());
            this.financial[name] = value;
            // Storing into a financial register disables stack lift, as on the 12C.
            this.setX(value, { stackLift: false, justCalculated: false });
            return result(value, { operation: 'store', register: name });
        }

        storeN() { return this.storeFinancial('n'); }
        storeI() { return this.storeFinancial('i'); }
        storePV() { return this.storeFinancial('pv'); }
        storePMT() { return this.storeFinancial('pmt'); }
        storeFV() { return this.storeFinancial('fv'); }

        // Terms of the 12C TVM equation, including the odd (fractional) first period.
        tvmTerms(rate) {
            if (!(rate > -1)) return null;
            const whole = Math.trunc(this.n);
            const fraction = this.n - whole;
            const logGrowth = Math.log1p(rate);
            const discount = Math.exp(-whole * logGrowth);
            const annuity = rate === 0 ? whole : -Math.expm1(-whole * logGrowth) / rate;
            let odd = 1;
            if (fraction !== 0) odd = this.compoundOddPeriod ? Math.exp(fraction * logGrowth) : 1 + rate * fraction;
            return { discount, annuity, odd, due: this.beginMode ? 1 + rate : 1 };
        }

        tvmResidual(rate) {
            const terms = this.tvmTerms(rate);
            if (!terms) return NaN;
            return this.pv * terms.odd + terms.due * this.pmt * terms.annuity + this.fv * terms.discount;
        }

        finishTVM(name, value) {
            if (!Number.isFinite(value)) return this.fail(5, 'No solution for these financial values');
            this.lastX = this.getX();
            this.financial[name] = this.setX(value);
            return result(this.financial[name]);
        }

        calculateFV() {
            this.takeX();
            const terms = this.tvmTerms(this.i / 100);
            if (!terms || terms.discount === 0) return this.fail(5, 'Interest rate must be greater than -100%');
            return this.finishTVM('fv', -(this.pv * terms.odd + terms.due * this.pmt * terms.annuity) / terms.discount);
        }

        calculatePV() {
            this.takeX();
            const terms = this.tvmTerms(this.i / 100);
            if (!terms || terms.odd === 0) return this.fail(5, 'Interest rate must be greater than -100%');
            return this.finishTVM('pv', -(terms.due * this.pmt * terms.annuity + this.fv * terms.discount) / terms.odd);
        }

        calculatePMT() {
            this.takeX();
            const terms = this.tvmTerms(this.i / 100);
            const denominator = terms ? terms.due * terms.annuity : 0;
            if (!terms || denominator === 0) return this.fail(5, 'Cannot calculate a payment with these values');
            return this.finishTVM('pmt', -(this.pv * terms.odd + this.fv * terms.discount) / denominator);
        }

        calculateN() {
            this.takeX();
            const rate = this.i / 100;
            if (!(rate > -1)) return this.fail(5, 'Interest rate must be greater than -100%');
            let value = NaN;
            if (rate === 0) {
                if (this.pmt !== 0) value = -(this.pv + this.fv) / this.pmt;
            } else {
                const adjustedPmt = this.beginMode ? this.pmt * (1 + rate) : this.pmt;
                const denominator = this.pv * rate + adjustedPmt;
                const ratio = (adjustedPmt - this.fv * rate) / denominator;
                const difference = -(this.pv + this.fv) * rate / denominator;
                const logRatio = Math.abs(difference) < 0.5 ? Math.log1p(difference) : Math.log(ratio);
                value = ratio > 0 ? logRatio / Math.log1p(rate) : NaN;
            }
            if (!Number.isFinite(value) || value < 0) return this.fail(5, 'Cannot calculate periods with these cash flows');
            // The 12C rounds n down when the fraction is under 0.005, otherwise up.
            const whole = Math.floor(value);
            return this.finishTVM('n', value - whole < 0.005 ? whole : Math.ceil(value));
        }

        calculateI() {
            this.takeX();
            if (this.n <= 0) return this.fail(5, 'n must be greater than zero to calculate i');
            const solution = solveRate(rate => this.tvmResidual(rate), [0.01, 0.1, 0.001, 0.5, -0.05, 2]);
            if (solution.status !== 'ok') return this.fail(5, 'No interest rate solves these values', 'not-converged');
            return this.finishTVM('i', solution.value * 100);
        }

        storeCFo() {
            const value = this.clamp(this.takeX());
            this.memory[0] = value;
            this.nj[0] = 1;
            this.financial.n = 0;
            this.setX(value, { justCalculated: false });
            return result(value);
        }

        storeCFj() {
            const value = this.clamp(this.takeX());
            const next = this.cashFlowIndex + 1;
            if (next < 1 || next >= REGISTER_COUNT) return this.fail(6, 'Only 20 cash-flow groups (CF0–CF19) are available');
            this.memory[next] = value;
            this.nj[next] = 1;
            this.financial.n = next;
            this.setX(value, { justCalculated: false });
            return result(value);
        }

        storeNj() {
            const count = this.takeX();
            const index = this.cashFlowIndex;
            if (!Number.isInteger(count) || count < 0 || count > 99 || index < 0 || index >= REGISTER_COUNT) {
                return this.fail(6, 'Nj must be a whole number from 0 to 99');
            }
            this.nj[index] = count;
            this.setX(count, { justCalculated: false });
            return result(count);
        }

        netPresentValue(rate) {
            let value = 0;
            let period = 0;
            for (let index = 0; index <= this.cashFlowIndex; index++) {
                for (let repeat = 0; repeat < this.nj[index]; repeat++) {
                    value += this.memory[index] / ((1 + rate) ** period++);
                }
            }
            return value;
        }

        calculateNPV() {
            const x = this.takeX();
            if (this.cashFlowIndex < 0 || this.cashFlowIndex >= REGISTER_COUNT) return this.fail(6, 'Invalid cash-flow count in n');
            const rate = this.i / 100;
            if (!(rate > -1)) return this.fail(5, 'Interest rate must be greater than -100%');
            const value = this.netPresentValue(rate);
            if (!Number.isFinite(value)) return this.fail(5, 'NPV is out of range');
            this.lastX = x;
            this.pv = this.setX(value);
            return result(this.pv);
        }

        calculateIRR() {
            const x = this.takeX();
            if (this.cashFlowIndex < 1 || this.cashFlowIndex >= REGISTER_COUNT) {
                return this.fail(3, 'IRR needs at least two cash flows', 'not-converged');
            }
            const solution = solveRate(rate => this.netPresentValue(rate), [0.1, 0.01, 0.5, -0.5, 2]);
            if (solution.status !== 'ok') return this.fail(3, 'IRR did not converge', 'not-converged');
            this.lastX = x;
            this.i = this.setX(solution.value * 100);
            return { ...solution, value: this.i };
        }

        percent() { return this.unary(x => x / 100 * this.stack[1]); }
        percentOfTotal() { return this.unary(x => this.stack[1] === 0 ? DOMAIN_ERROR : x / this.stack[1] * 100); }
        percentChange() { return this.unary(x => this.stack[1] === 0 ? DOMAIN_ERROR : (x - this.stack[1]) / this.stack[1] * 100); }

        store(register) {
            const value = this.clamp(this.takeX());
            this.memory[register] = value;
            this.setX(value, { justCalculated: this.justCalculated });
            return result(value, { register });
        }

        recall(register) {
            this.pushValue(this.memory[register] ?? 0);
            return result(this.stack[0], { register });
        }

        storeArithmetic(register, operation) {
            const x = this.takeX();
            const memory = this.memory[register] || 0;
            if (operation === 'divide' && x === 0) return this.fail(0, 'Cannot divide a register by zero');
            const operations = {
                add: () => memory + x,
                subtract: () => memory - x,
                multiply: () => memory * x,
                divide: () => memory / x
            };
            this.memory[register] = this.clamp(operations[operation]());
            this.setX(x, { justCalculated: this.justCalculated });
            return result(this.memory[register], { register });
        }

        recallArithmetic(register, operation) {
            const x = this.takeX();
            const memory = this.memory[register] || 0;
            if (operation === 'divide' && memory === 0) return this.fail(0, 'Cannot divide by a zero register');
            const operations = {
                add: () => x + memory,
                subtract: () => x - memory,
                multiply: () => x * memory,
                divide: () => x / memory
            };
            this.lastX = x;
            this.setX(operations[operation]());
            return result(this.stack[0], { register, lastX: x });
        }

        accumulate(sign) {
            const x = this.takeX();
            const y = this.stack[1];
            const stats = this.statistics;
            this.statistics = {
                count: stats.count + sign,
                sumX: stats.sumX + sign * x,
                sumX2: stats.sumX2 + sign * x * x,
                sumY: stats.sumY + sign * y,
                sumY2: stats.sumY2 + sign * y * y,
                sumXY: stats.sumXY + sign * x * y
            };
            this.lastX = x;
            this.setX(this.memory[STAT_REGISTERS.count], { stackLift: false });
            return result(this.stack[0]);
        }

        sigmaPlus() { return this.accumulate(1); }
        sigmaMinus() { return this.accumulate(-1); }

        // Pushes Y then X result values (x̄ and s), honoring stack lift for the first push.
        pushPair(yValue, xValue) {
            this.pushValue(yValue);
            this.liftStack();
            this.setX(xValue);
            return result(this.stack[0], { y: this.stack[1] });
        }

        meanLinearReg() {
            const { count, sumX, sumY } = this.statistics;
            if (count === 0) return this.fail(2, 'Mean needs at least one data point');
            return this.pushPair(sumY / count, sumX / count);
        }

        standardDeviation() {
            const { count, sumX, sumY, sumX2, sumY2 } = this.statistics;
            if (count <= 1) return this.fail(2, 'Standard deviation needs at least two data points');
            const deviation = (squares, sum) => Math.sqrt(Math.max(0, (count * squares - sum * sum) / (count * (count - 1))));
            return this.pushPair(deviation(sumY2, sumY), deviation(sumX2, sumX));
        }

        meanWeighted() {
            const { sumX, sumXY } = this.statistics;
            if (sumX === 0) return this.fail(2, 'Weighted mean needs non-zero total weight');
            this.lastX = this.takeX();
            return result(this.setX(sumXY / sumX));
        }

        regression() {
            const { count, sumX, sumY, sumX2, sumY2, sumXY } = this.statistics;
            const xSpread = count * sumX2 - sumX * sumX;
            const ySpread = count * sumY2 - sumY * sumY;
            if (count <= 1 || xSpread <= 0 || ySpread <= 0) return null;
            const covariance = count * sumXY - sumX * sumY;
            const slope = covariance / xSpread;
            return {
                slope,
                intercept: (sumY - slope * sumX) / count,
                correlation: covariance / Math.sqrt(xSpread * ySpread)
            };
        }

        // ŷ,r and x̂,r leave r in Y: X is replaced by r, the stack lifts, then X gets the estimate.
        estimate(compute) {
            const x = this.takeX();
            const regression = this.regression();
            if (!regression) return this.fail(2, 'Linear estimate needs at least two distinct data points');
            const value = compute(regression, x);
            if (!Number.isFinite(value)) return this.fail(2, 'Linear estimate is undefined for this data');
            this.lastX = x;
            this.stack[0] = regression.correlation;
            this.liftStack();
            this.setX(value);
            return result(this.stack[0], { y: this.stack[1] });
        }

        yEstimate() { return this.estimate(({ slope, intercept }, x) => intercept + slope * x); }
        xEstimate() { return this.estimate(({ slope, intercept }, y) => (y - intercept) / slope); }

        clearStatistics() {
            for (const register of Object.values(STAT_REGISTERS)) this.memory[register] = 0;
            this.stack = [0, 0, 0, 0];
            this.setX(0, { justCalculated: false });
            return result(0);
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

        formatDate(date) {
            const month = date.getMonth() + 1;
            const day = date.getDate();
            const weekday = date.getDay() === 0 ? 7 : date.getDay();
            const [first, second] = this.dateFormat === 'MDY' ? [month, day] : [day, month];
            return `${first}.${pad2(second)}.${date.getFullYear()} ${weekday}`;
        }

        date() {
            const days = this.takeX();
            const start = this.parseDate(this.stack[1]);
            if (!start || !Number.isFinite(days)) return this.fail(8, 'Invalid date');
            start.setDate(start.getDate() + Math.trunc(days));
            this.lastX = days;
            this.dropStack();
            this.setX(this.packDate(start));
            // The 12C shows the weekday (1 = Monday … 7 = Sunday) beside the resulting date.
            this.display = this.formatDate(start);
            return result(this.stack[0]);
        }

        daysBetween() {
            const x = this.takeX();
            const first = this.parseDate(this.stack[1]);
            const second = this.parseDate(x);
            if (!first || !second) return this.fail(8, 'Invalid date');
            const [y1, m1] = [first.getFullYear(), first.getMonth() + 1];
            const [y2, m2] = [second.getFullYear(), second.getMonth() + 1];
            let d1 = first.getDate();
            let d2 = second.getDate();
            const actual = dayNumber(second) - dayNumber(first);
            if (d1 === 31) d1 = 30;
            if (d2 === 31 && d1 === 30) d2 = 30;
            this.lastX = x;
            this.stack[1] = (y2 - y1) * 360 + (m2 - m1) * 30 + d2 - d1;
            return result(this.setX(actual));
        }

        polarToRect() {
            const radius = this.stack[1];
            const theta = this.takeX() * Math.PI / 180;
            this.stack[1] = radius * Math.sin(theta);
            return result(this.setX(radius * Math.cos(theta)));
        }

        rectToPolar() {
            const x = this.stack[1];
            const y = this.takeX();
            this.stack[1] = Math.atan2(y, x) * 180 / Math.PI;
            return result(this.setX(Math.hypot(x, y)));
        }

        hoursToHMS() {
            const hours = this.takeX();
            const h = Math.floor(hours);
            const minuteTotal = (hours - h) * 60;
            const m = Math.floor(minuteTotal);
            const s = Math.round((minuteTotal - m) * 60);
            return result(this.setX(h + m / 100 + s / 10000));
        }

        hmsToHours() {
            const hms = this.takeX();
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
            if (this.scientific) return this.unary(x => Number(x.toExponential(6)));
            const factor = 10 ** this.displayDecimals;
            return this.unary(x => Math.round(x * factor) / factor);
        }

        recallLastX() {
            return result(this.pushValue(this.lastX));
        }

        clearX() {
            this.stack[0] = 0;
            this.setX(0, { stackLift: false, justCalculated: false });
            return result(0);
        }

        clearAll() {
            this.stack = [0, 0, 0, 0];
            this.setX(0, { justCalculated: false });
            this.errorPending = false;
            this.fActive = false;
            this.gActive = false;
            this.waitingForRegister = null;
            this.waitingForRegisterOp = null;
            this.waitingForRegisterDot = false;
            return result(0);
        }

        clearRegisters() {
            this.memory = new Array(REGISTER_COUNT).fill(0);
            this.nj = new Array(REGISTER_COUNT).fill(1);
            this.financial = { n: 0, i: 0, pv: 0, pmt: 0, fv: 0 };
            this.lastX = 0;
            this.clearAll();
            return result(0);
        }

        clearFinancial() {
            this.financial = { n: 0, i: 0, pv: 0, pmt: 0, fv: 0 };
            return result(0);
        }

        // Semiannual coupon dates counted back from maturity (actual/actual basis).
        bondPeriod(settlement, maturity) {
            const endOfMonth = maturity.getDate() === daysInMonth(maturity.getFullYear(), maturity.getMonth());
            const couponDate = periodsBack => {
                const monthIndex = maturity.getFullYear() * 12 + maturity.getMonth() - 6 * periodsBack;
                const year = Math.floor(monthIndex / 12);
                const month = monthIndex - year * 12;
                const lastDay = daysInMonth(year, month);
                return new Date(year, month, endOfMonth ? lastDay : Math.min(maturity.getDate(), lastDay));
            };
            let coupons = 1;
            while (dayNumber(couponDate(coupons)) > dayNumber(settlement)) coupons++;
            const previous = dayNumber(couponDate(coupons));
            const next = dayNumber(couponDate(coupons - 1));
            const periodDays = next - previous;
            const accruedDays = dayNumber(settlement) - previous;
            return { coupons, periodDays, accruedDays, remainingDays: periodDays - accruedDays };
        }

        bondValue(period, yieldPercent) {
            const coupon = this.pmt / 2;
            const rate = yieldPercent / 200;
            const { coupons, periodDays: E, accruedDays: A, remainingDays: DSC } = period;
            const accrued = A / E * coupon;
            if (coupons === 1) return { price: (100 + coupon) / (1 + DSC / E * rate) - accrued, accrued };
            const offset = DSC / E;
            let price = 100 / ((1 + rate) ** (coupons - 1 + offset));
            for (let k = 1; k <= coupons; k++) price += coupon / ((1 + rate) ** (k - 1 + offset));
            return { price: price - accrued, accrued };
        }

        bondDates() {
            const maturity = this.parseDate(this.takeX());
            const settlement = this.parseDate(this.stack[1]);
            if (!maturity || !settlement || dayNumber(settlement) >= dayNumber(maturity)) return null;
            return this.bondPeriod(settlement, maturity);
        }

        bondPrice() {
            const period = this.bondDates();
            if (!period) return this.fail(8, 'Settlement must be a valid date before maturity');
            if (!(this.i > -200)) return this.fail(5, 'Yield is out of range');
            const { price, accrued } = this.bondValue(period, this.i);
            if (!Number.isFinite(price)) return this.fail(5, 'Bond price is out of range');
            this.liftStack();
            this.liftStack();
            this.stack[1] = accrued;
            this.pv = this.clamp(price);
            return result(this.setX(price), { y: accrued });
        }

        bondYTM() {
            const period = this.bondDates();
            if (!period) return this.fail(8, 'Settlement must be a valid date before maturity');
            const target = this.pv;
            const gap = yieldPercent => this.bondValue(period, yieldPercent).price - target;
            let low = -199.999;
            let high = 10000;
            if (!(gap(low) >= 0 && gap(high) <= 0)) return this.fail(5, 'No yield gives this bond price');
            for (let iteration = 0; iteration < 200; iteration++) {
                const middle = (low + high) / 2;
                if (gap(middle) > 0) low = middle;
                else high = middle;
            }
            this.liftStack();
            this.i = this.setX((low + high) / 2);
            return result(this.i);
        }

        // SL, SOYD and DB: X = depreciation for year j, Y = remaining depreciable value.
        depreciation(method) {
            const year = this.takeX();
            const life = this.n;
            if (!(life > 0) || !Number.isInteger(year) || year < 0) {
                return this.fail(5, 'Depreciation needs a life (n) above zero and a whole-number year');
            }
            const base = this.pv - this.fv;
            let remaining = base;
            let bookValue = this.pv;
            let amount = 0;
            if (year > life) remaining = 0;
            else {
                const whole = Math.trunc(life);
                const sumOfDigits = (whole + 1) * (whole + 2 * (life - whole)) / 2;
                for (let current = 1; current <= year; current++) {
                    if (method === 'SL') amount = base / life;
                    else if (method === 'SOYD') amount = base * (life - current + 1) / sumOfDigits;
                    else amount = Math.min(bookValue * (this.i / 100) / life, remaining);
                    remaining -= amount;
                    bookValue -= amount;
                }
            }
            const [oldX, oldY] = this.stack;
            this.stack[1] = remaining;
            this.stack[2] = oldX;
            this.stack[3] = oldY;
            return result(this.setX(amount), { y: remaining });
        }

        straightLineDepreciation() { return this.depreciation('SL'); }
        sumOfYearsDepreciation() { return this.depreciation('SOYD'); }
        decliningBalanceDepreciation() { return this.depreciation('DB'); }

        amortization() {
            const count = this.takeX();
            if (!Number.isInteger(count) || count < 1 || count > 1000000) {
                return this.inputError('Enter a whole number of payments from 1 to 1,000,000');
            }
            if (![this.n, this.i, this.pv, this.pmt, this.n + count].every(Number.isFinite)) {
                return this.inputError('Amortization inputs are out of range');
            }
            const rate = this.i / 100;
            const factor = 10 ** this.displayDecimals;
            const round = value => {
                const scaled = Math.abs(value) * factor;
                return scaled >= Number.MAX_SAFE_INTEGER ? value
                    : Math.sign(value) * Math.round(scaled + scaled * Number.EPSILON) / factor;
            };
            let balance = this.pv;
            let interest = 0;
            let principal = 0;
            for (let payment = 0; payment < count; payment++) {
                const periodInterest = this.beginMode && this.n === 0 && payment === 0
                    ? 0 : Math.sign(this.pmt) * round(Math.abs(balance * rate));
                const periodPrincipal = round(this.pmt - periodInterest);
                balance = round(balance + periodPrincipal);
                interest = round(interest + periodInterest);
                principal = round(principal + periodPrincipal);
                if (!Number.isFinite(balance) || !Number.isFinite(interest) || !Number.isFinite(principal)) {
                    return this.inputError('Amortization result is out of range');
                }
            }
            this.lastX = count;
            this.n += count;
            this.pv = balance;
            this.stack[2] = count;
            this.stack[1] = principal;
            return result(this.setX(interest));
        }

        // INT: X = 360-day interest, Y = −PV, Z = 365-day interest, T = the day count.
        simpleInterest() {
            const x = this.takeX();
            const interest = -this.pv * (this.i / 100) * this.n;
            const interest360 = interest / 360;
            const interest365 = interest / 365;
            if (![interest360, interest365, this.pv].every(Number.isFinite)) {
                return this.inputError('Simple interest result is out of range');
            }
            this.lastX = x;
            this.stack[3] = x;
            this.stack[2] = interest365;
            this.stack[1] = -this.pv;
            return result(this.setX(interest360));
        }

        testXZero() { return result(this.getX() === 0, { test: true }); }
        testXLessOrEqual() { return result(this.getX() <= this.stack[1], { test: true }); }
        testXGreaterThanZero() { return result(this.getX() > 0, { test: true }); }
        testXLessThanY() { return result(this.getX() < this.stack[1], { test: true }); }

        // A TVM key calculates when the previous key was a TVM key (or 12×/12÷); otherwise it stores.
        tvmShouldCalculate() {
            if (this.tvmDecision !== undefined) return this.tvmDecision;
            return !(this.isTyping || !this.isNewNumber || this.justCalculated);
        }

        execute(command) {
            if (this.errorPending) {
                this.errorPending = false;
                this.errorCode = null;
            }
            const tvm = (store, calculate) => () => this.tvmShouldCalculate() ? calculate() : store();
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
                n: tvm(() => this.storeN(), () => this.calculateN()),
                i: tvm(() => this.storeI(), () => this.calculateI()),
                PV: tvm(() => this.storePV(), () => this.calculatePV()),
                PMT: tvm(() => this.storePMT(), () => this.calculatePMT()),
                FV: tvm(() => this.storeFV(), () => this.calculateFV()),
                CFo: () => this.storeCFo(),
                CFj: () => this.storeCFj(),
                Nj: () => this.storeNj(),
                NPV: () => this.calculateNPV(),
                IRR: () => this.calculateIRR(),
                'Σ': () => this.clearStatistics(),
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
                INT: () => this.simpleInterest(),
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

        clearRegisterWait() {
            this.waitingForRegister = null;
            this.waitingForRegisterOp = null;
            this.waitingForRegisterDot = false;
        }

        press(key, metadata = {}) {
            if (this.errorPending) {
                this.fActive = false;
                this.gActive = false;
                this.clearRegisterWait();
                this.tvmChain = false;
                return { ...this.clearError(), key };
            }

            const primary = metadata.primary ?? key;
            const shiftedF = metadata.f ?? '';
            const shiftedG = metadata.g ?? '';
            let command = primary;

            if (this.fActive) {
                if (DIGITS.has(key) || key === 'decimal') {
                    this.fActive = false;
                    const value = this.takeX();
                    if (key === 'decimal') this.scientific = true;
                    else {
                        this.scientific = false;
                        this.displayDecimals = Number(key);
                    }
                    this.setX(value, { stackLift: this.stackLiftEnabled, justCalculated: this.justCalculated });
                    return { status: 'ok', command: 'precision', value: this.displayDecimals, scientific: this.scientific, key };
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

            const chain = this.tvmChain;
            this.tvmChain = false;

            if (this.waitingForRegister && key === 'decimal') {
                this.waitingForRegisterDot = !this.waitingForRegisterDot;
                return { status: 'ok', command: this.waitingForRegister === 'store' ? 'STO' : 'RCL', awaiting: 'register' };
            }

            // STO EEX toggles the C indicator: compound (rather than simple) interest for odd periods.
            if (this.waitingForRegister === 'store' && key === 'eex' && command === 'EEX') {
                this.clearRegisterWait();
                this.compoundOddPeriod = !this.compoundOddPeriod;
                return { status: 'ok', command: 'C', value: this.compoundOddPeriod, key };
            }

            if (this.waitingForRegister === 'recall' && (command === 'CFj' || command === 'Nj')) {
                const operation = this.waitingForRegisterOp || this.waitingForRegisterDot;
                this.clearRegisterWait();
                if (operation) return { ...this.inputError('Use plain RCL g to recall a cash flow'), command: 'RCL', key };
                const index = this.cashFlowIndex;
                if (index < 0 || index >= REGISTER_COUNT) return { ...this.fail(6, 'Invalid cash-flow count in n'), command: 'RCL', key };
                let value;
                if (command === 'CFj') {
                    value = this.memory[index];
                    this.financial.n = index - 1;
                } else value = this.nj[index];
                this.pushValue(value);
                this.lastCommandStatus = 'ok';
                return { status: 'ok', value: this.stack[0], command: 'RCL', register: command, registerName: `g ${command}`, key };
            }

            if (this.waitingForRegister === 'recall' && command === primary
                && Object.hasOwn(FINANCIAL_REGISTERS, command)) {
                const operation = this.waitingForRegisterOp;
                const dotted = this.waitingForRegisterDot;
                this.clearRegisterWait();
                if (operation || dotted) {
                    return { ...this.inputError('Use plain RCL to recall a financial register'), command: 'RCL', key };
                }
                const value = this.pushValue(this.financial[FINANCIAL_REGISTERS[command]]);
                this.lastCommandStatus = 'ok';
                return { status: 'ok', value, command: 'RCL', register: command, registerName: command, key };
            }

            if (this.waitingForRegister && DIGITS.has(key)) {
                const register = Number(key) + (this.waitingForRegisterDot ? 10 : 0);
                const registerName = this.waitingForRegisterDot ? `.${key}` : String(key);
                const operation = this.waitingForRegisterOp;
                const action = this.waitingForRegister;
                this.clearRegisterWait();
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

            const isTvm = TVM_KEYS.has(command) || command === '12×' || command === '12÷';
            this.tvmDecision = TVM_KEYS.has(command) ? chain : undefined;
            const outcome = this.execute(command);
            this.tvmDecision = undefined;
            // BEG and END do not interrupt a financial-key sequence on the 12C.
            if ((isTvm && outcome.status === 'ok') || (chain && (command === 'BEG' || command === 'END'))) this.tvmChain = true;
            return { ...outcome, key };
        }

        addThousandsSeparator(value) {
            const [integer, fraction] = String(value).split('.');
            const formatted = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
            return fraction === undefined ? formatted : `${formatted}.${fraction}`;
        }

        // 12C scientific format: 7-digit mantissa, then a space (positive) or minus (negative) and a 2-digit exponent.
        formatScientific(value) {
            const sign = value < 0 ? '-' : '';
            if (Math.abs(value) >= MAX_VALUE) return `${sign}9.999999 99`;
            const [mantissa, exponentText] = Math.abs(value).toExponential(6).split('e');
            const exponent = Number(exponentText);
            return `${sign}${mantissa}${exponent < 0 ? '-' : ' '}${pad2(Math.abs(exponent))}`;
        }

        formatNumber(value) {
            if (typeof value !== 'number' || Number.isNaN(value)) return 'Error 0';
            value = this.clamp(value);
            const magnitude = Math.abs(value);
            if (this.scientific && value !== 0) return this.formatScientific(value);
            if (magnitude >= 1e10) return this.formatScientific(value);
            // The display holds 10 digits, so large numbers show fewer decimals.
            const integerDigits = magnitude < 1 ? 1 : Math.floor(Math.log10(magnitude)) + 1;
            let decimals = this.scientific ? 6 : Math.min(this.displayDecimals, Math.max(0, 10 - integerDigits));
            let text = magnitude.toFixed(decimals);
            if (Number(text) >= 1e10) return this.formatScientific(value);
            if (Number(text) === 0 && magnitude !== 0) {
                // Show the first significant digit when the fixed format would round it away.
                decimals = Math.ceil(-Math.log10(magnitude));
                if (decimals > 9) return this.formatScientific(value);
                text = magnitude.toFixed(decimals);
            }
            if (this.scientific && value === 0) return '0.000000 00';
            const formatted = this.addThousandsSeparator(text);
            return `${value < 0 ? '-' : ''}${formatted}${decimals === 0 ? '.' : ''}`;
        }

        snapshot() {
            return JSON.parse(JSON.stringify({
                stack: this.stack,
                lastX: this.lastX,
                memory: this.memory,
                nj: this.nj,
                statistics: this.statistics,
                financial: this.financial,
                cashFlows: this.cashFlows,
                cashFlowCounts: this.cashFlowCounts,
                beginMode: this.beginMode,
                compoundOddPeriod: this.compoundOddPeriod,
                dateFormat: this.dateFormat,
                displayDecimals: this.displayDecimals,
                scientific: this.scientific,
                display: this.display,
                errorPending: this.errorPending,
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
