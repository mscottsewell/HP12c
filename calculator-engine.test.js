const fs = require('node:fs');
const path = require('node:path');
const { CalculatorEngine, COMMANDS } = require('./calculator-engine.js');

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
        expect(engine.formatNumber(0)).toBe('0.0000');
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

    test('financial commands calculate on a fresh display and store entered values', () => {
        const engine = new CalculatorEngine();
        engine.financial = { n: 10, i: 8, pv: -5000, pmt: 0, fv: 10000 };
        expect(engine.press('n', { primary: 'n' }).value).toBe(10);
        engine.clearAll();
        engine.clearFinancial();
        engine.press('4', { primary: '4' });
        engine.press('0', { primary: '0' });
        expect(engine.press('n', { primary: 'n' }).value).toBe(40);
        expect(engine.n).toBe(40);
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

    test('statistics have a namespace separate from user memory', () => {
        const engine = new CalculatorEngine();
        engine.memory.fill(9);
        engine.stack = [3, 85, 0, 0];
        engine.sigmaPlus();
        expect(engine.statistics).toMatchObject({ count: 1, sumX: 3, sumY: 85 });
        expect(engine.memory).toEqual(new Array(20).fill(9));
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
        expect(Number.isNaN(outcome.value)).toBe(true);
    });

    test('every configured function has a registered command or modifier', () => {
        const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
        const configured = [...html.matchAll(/data-(?:primary|f|g)="([^"]+)"/g)]
            .map(match => match[1])
            .filter(Boolean);
        const modifiersAndDigits = new Set(['f', 'g', ...'0123456789', '.', 'EEX']);
        const commands = configured.filter(command => !modifiersAndDigits.has(command));
        expect(commands.filter(command => !COMMANDS[command])).toEqual([]);
    });
});
