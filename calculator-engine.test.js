const fs = require('node:fs');
const path = require('node:path');
const { CalculatorEngine, COMMANDS } = require('./calculator-engine.js');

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
