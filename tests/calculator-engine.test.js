const fs = require('node:fs');
const path = require('node:path');
const { CalculatorEngine, COMMANDS } = require('../src/calculator-engine.js');

function enter(engine, value) {
    for (const key of String(value)) {
        engine.press(key === '.' ? 'decimal' : key, { primary: key });
    }
}

function press(engine, key, command = key.toUpperCase(), shift = null, primary = command) {
    if (shift) engine.press(shift, { primary: shift });
    return engine.press(key, { primary, f: shift === 'f' ? command : '', g: shift === 'g' ? command : '' });
}

describe('Calculator engine boundary', () => {
    test('constructs and runs without browser globals', () => {
        const engine = new CalculatorEngine();
        expect(engine.formatNumber(0)).toBe('0.00');
        expect(() => engine.press('2', { primary: '2' })).not.toThrow();
    });

    test.each([
        ['n', { n: 10, i: 8, pv: -5000, pmt: 0, fv: 10000 }, 'calculateN', 10],
        ['PV', { n: 10, i: 8, pmt: 0, fv: 10000 }, 'calculatePV', -4631.93],
        ['PMT', { n: 10, i: 8, pv: -5000, fv: 0 }, 'calculatePMT', 745.15],
        ['FV', { n: 10, i: 8, pv: -5000, pmt: 0 }, 'calculateFV', 10794.62]
    ])('calculates %s through the canonical engine', (name, registers, method, expected) => {
        const engine = new CalculatorEngine();
        Object.assign(engine.financial, registers);
        const outcome = engine[method]();
        expect(outcome.status).toBe('ok');
        expect(outcome.value).toBeCloseTo(expected, 2);
    });

    test('executes RPN arithmetic through the same command path used by buttons', () => {
        const engine = new CalculatorEngine();
        engine.press('2', { primary: '2' });
        engine.press('enter', { primary: 'ENTER' });
        engine.press('3', { primary: '3' });
        const outcome = engine.press('plus', { primary: '+' });
        expect(outcome.status).toBe('ok');
        expect(engine.getX()).toBe(5);
    });

    test.each([
        ['swap', engine => {
            press(engine, 'xy', 'x↔y');
            press(engine, 'xy', 'x↔y');
        }],
        ['roll', engine => {
            for (let index = 0; index < 4; index++) press(engine, 'roll', 'R↓');
        }]
    ])('%s preserves a number being entered and starts a fresh entry afterward', (name, moveStack) => {
        const engine = new CalculatorEngine();
        enter(engine, 2);
        press(engine, 'enter', 'ENTER');
        enter(engine, 3);
        moveStack(engine);
        expect(engine.getX()).toBe(3);
        enter(engine, 4);
        expect(press(engine, 'plus', '+').value).toBe(7);
    });

    test.each([false, true])('storing an entered value preserves X (arithmetic: %s)', arithmetic => {
        const engine = new CalculatorEngine();
        enter(engine, 5);
        press(engine, 'sto', 'STO');
        if (arithmetic) press(engine, 'plus', '+');
        enter(engine, 1);
        enter(engine, 2);
        expect(press(engine, 'plus', '+').value).toBe(7);
        expect(engine.memory[1]).toBe(5);
    });

    test('recalling memory and LASTx preserves the number being entered', () => {
        const memory = new CalculatorEngine();
        enter(memory, 5);
        press(memory, 'sto', 'STO');
        enter(memory, 1);
        enter(memory, 3);
        press(memory, 'rcl', 'RCL');
        enter(memory, 1);
        expect(press(memory, 'plus', '+').value).toBe(8);

        const lastX = new CalculatorEngine();
        enter(lastX, 2);
        press(lastX, 'enter', 'ENTER');
        enter(lastX, 3);
        press(lastX, 'plus', '+');
        enter(lastX, 4);
        press(lastX, 'enter', 'LSTx', 'g', 'ENTER');
        expect(press(lastX, 'plus', '+').value).toBe(7);
    });

    test('changing display precision preserves the entered value at full precision', () => {
        const engine = new CalculatorEngine();
        enter(engine, '12.345');
        press(engine, 'f', 'f');
        enter(engine, 2);
        expect(engine.display).toBe('12.35');
        expect(engine.getX()).toBeCloseTo(12.345, 10);
        enter(engine, 1);
        expect(press(engine, 'plus', '+').value).toBeCloseTo(13.345, 10);
    });

    test('changing precision finalizes a typed scientific-notation value', () => {
        const engine = new CalculatorEngine();
        enter(engine, 2);
        press(engine, 'eex', 'EEX');
        press(engine, 'chs', 'CHS');
        enter(engine, 3);
        press(engine, 'f', 'f');
        enter(engine, 4);
        expect(engine.getX()).toBeCloseTo(0.002, 10);
        expect(engine.display).toBe('0.0020');
    });

    test('days between uses the second date as typed', () => {
        const engine = new CalculatorEngine();
        enter(engine, '1.152024');
        press(engine, 'enter', 'ENTER');
        enter(engine, '3.202024');
        expect(press(engine, 'eex', 'ΔDYS', 'g', 'EEX').value).toBe(65);
    });

    test.each([1000, -1000])('calculates the original period count in BEGIN mode for PV %s', pv => {
        const engine = new CalculatorEngine();
        Object.assign(engine.financial, { n: 5, i: 10, pv, pmt: 0, fv: 0 });
        engine.beginMode = true;
        engine.calculatePMT();
        engine.n = 0;
        expect(engine.calculateN().value).toBe(5);
    });

    test.each([
        [false, 0.01, 12],
        [true, 0.0001, 360],
        [false, 0.000001, 5],
        [false, 5, 360]
    ])('round-trips an integer period count (BEGIN %s, rate %s, periods %s)', (beginMode, i, n) => {
        const engine = new CalculatorEngine();
        Object.assign(engine.financial, { n, i, pv: 1000, pmt: 0, fv: 0 });
        engine.beginMode = beginMode;
        engine.calculatePMT();
        engine.n = 0;
        expect(engine.calculateN().value).toBe(n);
    });

    test.each([
        [0, 1000.4, -100, 10],
        [0, 1000.5, -100, 11],
        [0, 1010, -100, 11],
        [0.01, 1000, -83.38750923557974, 12]
    ])('rounds a fractional period count down below 0.005 and up otherwise (rate %s, PV %s)', (i, pv, pmt, expected) => {
        const engine = new CalculatorEngine();
        Object.assign(engine.financial, { n: 0, i, pv, pmt, fv: 0 });
        expect(engine.calculateN().value).toBe(expected);
    });

    test.each([
        [1, -50],
        [0, 0],
        [-100, -100]
    ])('reports an unsolvable period calculation (rate %s, payment %s)', (i, pmt) => {
        const engine = new CalculatorEngine();
        Object.assign(engine.financial, { n: 12, i, pv: 10000, pmt, fv: 0 });
        const outcome = engine.calculateN();
        expect(outcome.status).toBe('invalid-input');
        expect(engine.display).toBe('Error 5');
        expect(engine.n).toBe(12);
    });

    test('amortizes successive payment groups through the shifted key and updates financial registers', () => {
        const engine = new CalculatorEngine({ displayDecimals: 2 });
        enter(engine, 12);
        press(engine, 'n', 'n');
        enter(engine, 1);
        press(engine, 'i', 'i');
        enter(engine, 10000);
        press(engine, 'pv', 'PV');
        press(engine, 'pmt', 'PMT');
        expect(engine.display).toBe('-888.49');
        enter(engine, 0);
        press(engine, 'n', 'n');
        enter(engine, 6);
        press(engine, 'n', 'AMORT', 'f', 'n');
        expect(engine.display).toBe('-480.14');
        expect(engine.pv).toBeCloseTo(5149.20, 2);
        expect(engine.n).toBe(6);
        press(engine, 'xy', 'x↔y');
        expect(engine.display).toBe('-4,850.80');
        press(engine, 'roll', 'R↓');
        press(engine, 'roll', 'R↓');
        expect(engine.getX()).toBe(6);
        press(engine, 'rcl', 'RCL');
        expect(press(engine, 'pv', 'PV').value).toBeCloseTo(5149.20, 2);
        press(engine, 'rcl', 'RCL');
        expect(press(engine, 'n', 'n').value).toBe(6);

        enter(engine, 6);
        press(engine, 'n', 'AMORT', 'f', 'n');
        expect(engine.display).toBe('-181.72');
        press(engine, 'xy', 'x↔y');
        expect(engine.display).toBe('-5,149.22');
        expect(engine.pv).toBeCloseTo(-0.02, 2);
        expect(engine.n).toBe(12);
    });

    test.each([
        [1000, -600, -100, -500, 500],
        [-1000, 600, 100, 500, -500]
    ])('amortization follows the payment sign for PV %s', (pv, pmt, interest, principal, balance) => {
        const engine = new CalculatorEngine({ displayDecimals: 2 });
        Object.assign(engine.financial, { n: 0, i: 10, pv, pmt });
        engine.setX(1);
        expect(engine.amortization().value).toBe(interest);
        expect(engine.stack[1]).toBe(principal);
        expect(engine.pv).toBe(balance);
        expect(engine.n).toBe(1);
    });

    test('BEGIN mode skips interest only for the first payment across successive calls', () => {
        const engine = new CalculatorEngine({ displayDecimals: 2 });
        Object.assign(engine.financial, { n: 0, i: 10, pv: 1000, pmt: -500 });
        engine.beginMode = true;
        engine.setX(1);
        expect(engine.amortization().value).toBe(0);
        expect(engine.pv).toBe(500);
        engine.setX(1);
        expect(engine.amortization().value).toBe(-50);
        expect(engine.stack[1]).toBe(-450);
        expect(engine.pv).toBe(50);
        expect(engine.n).toBe(2);
    });

    test('amortization rounds each payment to the selected precision', () => {
        const engine = new CalculatorEngine({ displayDecimals: 2 });
        Object.assign(engine.financial, { n: 0, i: 13.25 / 12, pv: 50000, pmt: -573.35 });
        engine.setX(12);
        expect(engine.amortization().value).toBeCloseTo(-6608.89, 2);
        expect(engine.stack[1]).toBeCloseTo(-271.31, 2);
        expect(engine.pv).toBeCloseTo(49728.69, 2);
    });

    test.each([[2, -0.02], [4, -0.015]])(
        'amortization rounds interest using %s display decimals',
        (displayDecimals, interest) => {
            const engine = new CalculatorEngine({ displayDecimals });
            Object.assign(engine.financial, { n: 0, i: 10, pv: 0.15, pmt: -0.1 });
            engine.setX(1);
            expect(engine.amortization().value).toBeCloseTo(interest, 6);
        }
    );

    test.each([[-0.005, -0.01, 0.99], [0.005, 0.01, 1.01]])(
        'amortization rounds half-cent payment %s away from zero',
        (pmt, principal, balance) => {
            const engine = new CalculatorEngine({ displayDecimals: 2 });
            Object.assign(engine.financial, { n: 0, i: 0, pv: 1, pmt });
            engine.setX(1);
            engine.amortization();
            expect(engine.stack[1]).toBe(principal);
            expect(engine.pv).toBe(balance);
        }
    );

    test.each([0, -1, 1.5, 1000001])('invalid amortization count %s reports an error without changing financial registers', count => {
        const engine = new CalculatorEngine();
        Object.assign(engine.financial, { n: 2, i: 10, pv: 1000, pmt: -100 });
        const before = { ...engine.financial };
        engine.setX(count);
        expect(engine.amortization().status).toBe('invalid-input');
        expect(engine.display).toBe('Error 5');
        expect(engine.financial).toEqual(before);
        expect(engine.getX()).toBe(count);
    });

    test('a rejected scientific-notation payment count allows a fresh entry', () => {
        const engine = new CalculatorEngine();
        enter(engine, 1);
        press(engine, 'eex', 'EEX');
        press(engine, 'chs', 'CHS');
        enter(engine, 1);
        expect(press(engine, 'n', 'AMORT', 'f', 'n').status).toBe('invalid-input');
        expect(press(engine, '7', '7').command).toBe('clear-error');
        enter(engine, 7);
        expect(engine.getX()).toBe(7);
        expect(engine.display).toBe('7');
    });

    test.each([-10000, 10000])('simple interest returns both bases and principal for PV %s', pv => {
        const engine = new CalculatorEngine({ displayDecimals: 2 });
        Object.assign(engine.financial, { n: 90, i: 12, pv, pmt: -5, fv: 9 });
        const before = { ...engine.financial };
        const outcome = press(engine, 'i', 'INT', 'f', 'i');
        expect(outcome.value).toBeCloseTo(-pv * 0.12 * 90 / 360, 10);
        expect(engine.stack[1]).toBe(-pv);
        expect(engine.financial).toEqual(before);
        press(engine, 'roll', 'R↓');
        press(engine, 'xy', 'x↔y');
        expect(engine.getX()).toBeCloseTo(-pv * 0.12 * 90 / 365, 10);
        expect(press(engine, 'plus', '+').value).toBeCloseTo(-pv * (1 + 0.12 * 90 / 365), 10);
    });

    test('simple interest example works with entered financial registers and 360-day total', () => {
        const engine = new CalculatorEngine({ displayDecimals: 2 });
        enter(engine, 90);
        press(engine, 'n', 'n');
        enter(engine, 12);
        press(engine, 'i', 'i');
        enter(engine, 10000);
        press(engine, 'chs', 'CHS');
        press(engine, 'pv', 'PV');
        press(engine, 'i', 'INT', 'f', 'i');
        expect(engine.display).toBe('300.00');
        press(engine, 'plus', '+');
        expect(engine.display).toBe('10,300.00');
    });

    test('amortization overflow reports an error without partially changing registers', () => {
        const engine = new CalculatorEngine();
        Object.assign(engine.financial, { n: 0, i: 100, pv: Number.MAX_VALUE, pmt: -1 });
        const before = { ...engine.financial };
        engine.setX(2);
        expect(engine.amortization().status).toBe('invalid-input');
        expect(engine.display).toBe('Error 5');
        expect(engine.financial).toEqual(before);
    });

    test.each([
        ['n', 'n', 12],
        ['i', 'i', 5],
        ['pv', 'PV', 1000],
        ['pmt', 'PMT', -100],
        ['fv', 'FV', 50]
    ])('RCL %s recalls its financial value without overwriting it', (key, command, expected) => {
        const engine = new CalculatorEngine();
        Object.assign(engine.financial, { n: 12, i: 5, pv: 1000, pmt: -100, fv: 50 });
        const before = { ...engine.financial };
        engine.setX(7);
        press(engine, 'rcl', 'RCL');
        const outcome = press(engine, key, command);
        expect(outcome).toMatchObject({ status: 'ok', command: 'RCL', registerName: command, value: expected });
        expect(engine.stack.slice(0, 2)).toEqual([expected, 7]);
        expect(engine.financial).toEqual(before);
        expect(engine.waitingForRegister).toBeNull();
    });

    test('a financial key stores X unless it follows another financial key', () => {
        const engine = new CalculatorEngine();
        engine.financial = { n: 10, i: 8, pv: -5000, pmt: 0, fv: 10000 };
        engine.press('4', { primary: '4' });
        engine.press('0', { primary: '0' });
        expect(engine.press('n', { primary: 'n' }).value).toBe(40);
        expect(engine.n).toBe(40);
        engine.n = 10;
        engine.press('xy', { primary: 'x↔y' });
        engine.press('xy', { primary: 'x↔y' });
        engine.press('fv', { primary: 'FV' });
        expect(engine.fv).toBe(40);
        expect(engine.press('n', { primary: 'n' }).status).toBe('invalid-input');
        expect(engine.display).toBe('Error 5');
    });

    test('FAQ future value sequence calculates after storing PV', () => {
        const engine = new CalculatorEngine();
        for (const key of ['8']) engine.press(key, { primary: key });
        engine.press('n', { primary: 'n' });
        engine.press('6', { primary: '6' });
        engine.press('i', { primary: 'i' });
        engine.press('1', { primary: '1' });
        engine.press('0', { primary: '0' });
        engine.press('0', { primary: '0' });
        engine.press('0', { primary: '0' });
        engine.press('chs', { primary: 'CHS' });
        engine.press('pv', { primary: 'PV' });
        const outcome = engine.press('fv', { primary: 'FV' });
        expect(outcome.command).toBe('FV');
        expect(engine.pv).toBe(-1000);
        expect(outcome.value).toBeCloseTo(1593.8481, 4);
    });

    test.each([
        {
            name: 'present value',
            run(engine) {
                enter(engine, 4); press(engine, 'n', 'n');
                enter(engine, 10); press(engine, 'i', 'i');
                enter(engine, 11000); press(engine, 'fv', 'FV');
                return press(engine, 'pv', 'PV').value;
            },
            expected: -7513.15
        },
        {
            name: 'future value of annual deposits',
            run(engine) {
                enter(engine, 30); press(engine, 'n', 'n');
                enter(engine, 7.5); press(engine, 'i', 'i');
                enter(engine, 2000); press(engine, 'chs', 'CHS'); press(engine, 'pmt', 'PMT');
                return press(engine, 'fv', 'FV').value;
            },
            expected: 206798.81
        },
        {
            name: 'future value of an investment',
            run(engine) {
                enter(engine, 20); press(engine, 'n', 'n');
                enter(engine, 7); press(engine, 'i', 'i');
                enter(engine, 10000); press(engine, 'chs', 'CHS'); press(engine, 'pv', 'PV');
                return press(engine, 'fv', 'FV').value;
            },
            expected: 38696.84
        },
        {
            name: 'present value of annual annuity',
            run(engine) {
                enter(engine, 15); press(engine, 'n', 'n');
                enter(engine, 8); press(engine, 'i', 'i');
                enter(engine, 36000); press(engine, 'pmt', 'PMT');
                return press(engine, 'pv', 'PV').value;
            },
            expected: -308141.23
        },
        {
            name: 'present value of monthly annuity',
            run(engine) {
                enter(engine, 15); press(engine, 'n', '12×', 'g', 'n');
                enter(engine, 8); press(engine, 'i', '12÷', 'g', 'i');
                enter(engine, 3000); press(engine, 'pmt', 'PMT');
                return press(engine, 'pv', 'PV').value;
            },
            expected: -313921.78
        },
        {
            name: 'rounded periods',
            run(engine) {
                enter(engine, 8); press(engine, 'i', 'i');
                enter(engine, 5000); press(engine, 'chs', 'CHS'); press(engine, 'pv', 'PV');
                enter(engine, 10000); press(engine, 'fv', 'FV');
                return press(engine, 'n', 'n').value;
            },
            expected: 10
        },
        {
            name: 'interest rate',
            run(engine) {
                enter(engine, 10); press(engine, 'n', 'n');
                enter(engine, 1000); press(engine, 'chs', 'CHS'); press(engine, 'pv', 'PV');
                enter(engine, 2000); press(engine, 'fv', 'FV');
                return press(engine, 'i', 'i').value;
            },
            expected: 7.18
        }
    ])('matches the FAQ TVM example for $name', ({ run, expected }) => {
        expect(run(new CalculatorEngine())).toBeCloseTo(expected, 2);
    });

    test.each([
        {
            name: 'power',
            run(engine) {
                enter(engine, 3); press(engine, 'enter', 'ENTER');
                enter(engine, 4); return press(engine, 'yx', 'y^x').value;
            },
            expected: 81
        },
        {
            name: 'square root',
            run(engine) { enter(engine, 144); return press(engine, 'yx', '√x', 'g').value; },
            expected: 12
        },
        {
            name: 'factorial',
            run(engine) { enter(engine, 5); return press(engine, '3', 'n!', 'g', '3').value; },
            expected: 120
        },
        {
            name: 'natural logarithm',
            run(engine) { enter(engine, 100); return press(engine, 'percent', 'LN', 'g', '%T').value; },
            expected: 4.60517
        },
        {
            name: 'exponential',
            run(engine) { enter(engine, 2); return press(engine, '1x', 'e^x', 'g', '1/x').value; },
            expected: 7.38906
        },
        {
            name: 'reciprocal',
            run(engine) { enter(engine, 8); return press(engine, '1x', '1/x').value; },
            expected: 0.125
        },
        {
            name: 'compound expression',
            run(engine) {
                enter(engine, 15); press(engine, 'enter', 'ENTER'); enter(engine, 25); press(engine, 'plus', '+');
                enter(engine, 8); press(engine, 'enter', 'ENTER'); enter(engine, 3); press(engine, 'minus', '−');
                return press(engine, 'multiply', '×').value;
            },
            expected: 200
        },
        {
            name: 'percentage',
            run(engine) {
                enter(engine, 250); press(engine, 'enter', 'ENTER');
                enter(engine, 15); return press(engine, 'percentdb', '%').value;
            },
            expected: 37.5
        },
        {
            name: 'percentage change',
            run(engine) {
                enter(engine, 80000); press(engine, 'enter', 'ENTER');
                enter(engine, 95000); return press(engine, 'delta', 'Δ%').value;
            },
            expected: 18.75
        },
        {
            name: 'percentage of total',
            run(engine) {
                enter(engine, 180000); press(engine, 'enter', 'ENTER');
                enter(engine, 45000); return press(engine, 'percent', '%T').value;
            },
            expected: 25
        },
        {
            name: 'markup',
            run(engine) {
                enter(engine, 60); press(engine, 'enter', 'ENTER');
                enter(engine, 35); press(engine, 'percentdb', '%');
                return press(engine, 'plus', '+').value;
            },
            expected: 81
        },
        {
            name: 'discount',
            run(engine) {
                enter(engine, 150); press(engine, 'enter', 'ENTER');
                enter(engine, 20); press(engine, 'percentdb', '%');
                return press(engine, 'minus', '−').value;
            },
            expected: 120
        }
    ])('matches the FAQ arithmetic example for $name', ({ run, expected }) => {
        expect(run(new CalculatorEngine())).toBeCloseTo(expected, 3);
    });

    test('matches FAQ statistics examples', () => {
        const mean = new CalculatorEngine();
        [10, 15, 20, 25, 30].forEach(value => {
            enter(mean, value);
            press(mean, 'sum', 'Σ+');
        });
        expect(press(mean, '0', 'x̄', 'g').value).toBeCloseTo(20, 8);

        const deviation = new CalculatorEngine();
        [5, 10, 15, 20, 25].forEach(value => {
            enter(deviation, value);
            press(deviation, 'sum', 'Σ+');
        });
        expect(press(deviation, 'decimal', 's', 'g', '.').value).toBeCloseTo(7.90569, 4);

        const weighted = new CalculatorEngine();
        [[85, 3], [90, 2], [78, 1]].forEach(([score, weight]) => {
            enter(weighted, score); press(weighted, 'enter', 'ENTER');
            enter(weighted, weight); press(weighted, 'sum', 'Σ+');
        });
        expect(press(weighted, '6', 'x̄,w', 'g').value).toBeCloseTo(85.5, 8);
    });

    test('matches FAQ investment examples', () => {
        const npv = new CalculatorEngine();
        enter(npv, 1000); press(npv, 'chs', 'CHS'); press(npv, 'pv', 'CFo', 'g');
        [300, 400, 500].forEach(value => {
            enter(npv, value); press(npv, 'pmt', 'CFj', 'g');
        });
        enter(npv, 10); press(npv, 'i', 'i');
        expect(press(npv, 'pv', 'NPV', 'f').value).toBeCloseTo(-21.04, 2);

        const irr = new CalculatorEngine();
        enter(irr, 500000); press(irr, 'chs', 'CHS'); press(irr, 'pv', 'CFo', 'g');
        enter(irr, 40000); press(irr, 'pmt', 'CFj', 'g');
        enter(irr, 9); press(irr, 'fv', 'Nj', 'g');
        enter(irr, 40000); press(irr, 'enter', 'ENTER');
        enter(irr, 650000); press(irr, 'plus', '+'); press(irr, 'pmt', 'CFj', 'g');
        expect(press(irr, 'fv', 'IRR', 'f').value).toBeCloseTo(9.89, 2);
    });

    test('CLx preserves Y, Z, T and financial state', () => {
        const engine = new CalculatorEngine();
        engine.stack = [1, 2, 3, 4];
        engine.n = 12;
        const outcome = engine.press('clx', { primary: 'CLx' });
        expect(outcome.status).toBe('ok');
        expect(engine.stack).toEqual([0, 2, 3, 4]);
        expect(engine.n).toBe(12);
    });

    test('statistics accumulate in R1-R6 like the HP-12C', () => {
        const engine = new CalculatorEngine();
        engine.memory.fill(9);
        engine.stack = [3, 85, 0, 0];
        engine.sigmaPlus();
        expect(engine.memory.slice(0, 7)).toEqual([9, 10, 12, 18, 94, 7234, 264]);
        expect(engine.statistics).toMatchObject({ count: 10, sumX: 12, sumY: 94 });
        expect(engine.getX()).toBe(10);
        press(engine, 'sst', 'Σ', 'f', 'SST');
        expect(engine.memory.slice(0, 7)).toEqual([9, 0, 0, 0, 0, 0, 0]);
        expect(engine.stack).toEqual([0, 0, 0, 0]);
    });

    test('STO and RCL address both memory banks', () => {
        const engine = new CalculatorEngine();
        engine.setX(7);
        engine.press('sto', { primary: 'STO' });
        engine.press('decimal', { primary: '.' });
        engine.press('2', { primary: '2' });
        expect(engine.memory[12]).toBe(7);
        engine.setX(0);
        engine.press('rcl', { primary: 'RCL' });
        engine.press('decimal', { primary: '.' });
        engine.press('2', { primary: '2' });
        expect(engine.getX()).toBe(7);
    });

    test('solver failure is explicit rather than returning a plausible guess', () => {
        const engine = new CalculatorEngine();
        engine.cashFlows = [1000, 1000];
        engine.cashFlowCounts = [1, 1];
        const outcome = engine.calculateIRR();
        expect(outcome.status).toBe('not-converged');
        expect(outcome.value).toBeNull();
        expect(engine.display).toBe('Error 3');
    });

    test('every configured function has a registered command or modifier', () => {
        const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
        const configured = [...html.matchAll(/data-(?:primary|f|g)="([^"]+)"/g)]
            .map(match => match[1])
            .filter(Boolean);
        const modifiersAndDigits = new Set(['f', 'g', ...'0123456789', '.', 'EEX']);
        const commands = configured.filter(command => !modifiersAndDigits.has(command));
        expect(commands.filter(command => !COMMANDS[command])).toEqual([]);
    });
});

describe('HP 12C manual fidelity (keystroke sequences)', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const byPrimary = new Map(), byF = new Map(), byG = new Map();
    for (const m of html.matchAll(/data-key="([^"]*)" data-primary="([^"]*)"(?: data-f="([^"]*)" data-g="([^"]*)")?/g)) {
        const b = { key: m[1], primary: m[2], f: m[3] || '', g: m[4] || '' };
        if (!byPrimary.has(b.primary)) byPrimary.set(b.primary, b);
        if (b.f && !byF.has(b.f)) byF.set(b.f, b);
        if (b.g && !byG.has(b.g)) byG.set(b.g, b);
    }
    const tap = (engine, b) => engine.press(b.key, { primary: b.primary, f: b.f, g: b.g });

    function keys(sequence, engine = new CalculatorEngine()) {
        const tokens = sequence.trim().split(/\s+/);
        for (let i = 0; i < tokens.length; i++) {
            const t = tokens[i];
            if ((t === 'f' || t === 'g') && i + 1 < tokens.length) {
                const next = tokens[++i];
                tap(engine, byPrimary.get(t));
                tap(engine, (t === 'f' ? byF : byG).get(next) || byPrimary.get(next));
            } else if (/^[0-9.]+$/.test(t)) {
                for (const ch of t) tap(engine, byPrimary.get(ch));
            } else {
                tap(engine, byPrimary.get(t));
            }
        }
        return engine;
    }

    test('g END between TVM keys keeps the calculate chain (n is computed)', () => {
        const e = keys('10.5 g 12÷ 35000 PV 325 CHS PMT g END n');
        expect(e.financial.n).toBe(328);
        expect(e.display).toBe('328.00');
    });

    test('STO between TVM keys breaks the chain (next TVM key stores)', () => {
        const e = keys('100 PV 5 STO 1 n');
        expect(e.financial.n).toBe(5);
    });

    test('PRICE stores the price in PV and leaves accrued interest in Y', () => {
        const e = keys('7 ENTER 8 ENTER 8.25 i 6.75 PMT g M.DY 4.282004 ENTER 6.042018 f PRICE');
        expect(e.getX()).toBeCloseTo(87.6221055814, 8);
        expect(e.stack[1]).toBeCloseTo(2.6926229508, 8);
        expect(e.stack[2]).toBe(6.042018);
        expect(e.stack[3]).toBe(4.282004);
        expect(e.financial.pv).toBeCloseTo(87.6221055814, 8);
    });

    test('YTM matches the manual and is stored in i', () => {
        const e = keys('88.375 PV 6.75 PMT g M.DY 4.282004 ENTER 6.042018 f YTM');
        expect(e.getX()).toBeCloseTo(8.150655166, 8);
        expect(e.financial.i).toBeCloseTo(8.150655166, 8);
    });

    test('odd-period PMT uses simple interest, or compound when C is on', () => {
        const simple = keys('36.53 n 15 g 12÷ 4500 PV PMT');
        expect(simple.getX()).toBeCloseTo(-157.027438375, 6);
        const e = keys('STO EEX 36.53 n 15 g 12÷ 4500 PV PMT');
        expect(e.compoundOddPeriod).toBe(true);
        expect(e.getX()).toBeCloseTo(-157.024421038, 6);
    });

    test.each([
        ['10000 PV 500 FV 5 n 2 f SL', 1900, 5700],
        ['10000 PV 500 FV 5 n 200 i 1 f DB', 4000, 5500]
    ])('depreciation %s returns X and remaining value in Y', (seq, x, y) => {
        const e = keys(seq);
        expect(e.getX()).toBeCloseTo(x, 6);
        expect(e.stack[1]).toBeCloseTo(y, 6);
    });

    test('DATE result displays the day-of-week digit', () => {
        expect(keys('g M.DY 6.032004 ENTER 10 g DATE').display).toBe('6.13.2004 7');
    });

    test('f . shows scientific notation and small numbers keep FIX digits', () => {
        expect(keys('19.8745632 ENTER 5 − f .').display).toBe('1.487456 01');
        expect(keys('.0012345 ENTER').display).toBe('0.001');
        expect(keys('.000012345 ENTER').display).toBe('0.00001');
    });

    test('RCL and CLx follow HP stack-lift rules', () => {
        const e = keys('9 STO 1 7 ENTER 8 CLx RCL 1');
        expect(e.stack.slice(0, 2)).toEqual([9, 7]);
    });

    test('a TVM store disables stack lift for the next entry', () => {
        const e = keys('7 ENTER 100000 PV 5');
        expect(e.stack.slice(0, 2)).toEqual([5, 7]);
    });
});