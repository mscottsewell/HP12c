/**
 * Integration Tests for HP12c Calculator
 * Verifies complete workflows and multi-step operations
 */

describe('Integration Tests', () => {
    let calc;

    beforeAll(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {});

        // Stub minimal browser environment
        global.window = {};
        global.localStorage = {
            getItem: () => null,
            setItem: () => {},
        };
        const stubEl = {
            textContent: '',
            innerHTML: '',
            style: {},
            classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
            setAttribute: () => {},
            getAttribute: () => null,
            querySelectorAll: () => [],
            querySelector: () => null,
            appendChild: () => {},
            remove: () => {},
        };
        global.document = {
            addEventListener: (name, handler) => { if (name === 'DOMContentLoaded') handler(); },
            querySelectorAll: () => [],
            getElementById: () => stubEl,
            createElement: () => ({ ...stubEl }),
        };

        // Load calculator
        require('../src/calculator.js');
    });

    afterAll(() => {
        jest.restoreAllMocks();
    });

    beforeEach(() => {
        calc = window.calculator;
        calc.clearAll();
        // Reset TVM registers
        calc.n = 0;
        calc.i = 0;
        calc.pv = 0;
        calc.pmt = 0;
        calc.fv = 0;
    });

    describe('Persistent settings', () => {
        test.each(['-1', '10', '1000', 'NaN', '', '4junk'])(
            'invalid precision %s does not break startup',
            value => {
                const getter = jest.spyOn(localStorage, 'getItem').mockReturnValue(value);
                try {
                    const fresh = new calc.constructor();
                    expect(fresh.displayDecimals).toBe(2);
                    expect(fresh.display).toBe('0.00');
                } finally {
                    getter.mockRestore();
                }
            }
        );

        test('valid zero precision remains zero', () => {
            const getter = jest.spyOn(localStorage, 'getItem').mockReturnValue('0');
            try {
                expect(new calc.constructor().displayDecimals).toBe(0);
            } finally {
                getter.mockRestore();
            }
        });

        test('unavailable storage does not prevent startup or saving precision', () => {
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
            const getter = jest.spyOn(localStorage, 'getItem').mockImplementation(() => {
                throw new Error('Storage unavailable');
            });
            const setter = jest.spyOn(localStorage, 'setItem').mockImplementation(() => {
                throw new Error('Storage unavailable');
            });
            try {
                const fresh = new calc.constructor();
                fresh.fActive = true;
                fresh.handleButtonPress({
                    dataset: { key: '2', primary: '2' },
                    classList: { add() {}, remove() {} }
                });
                expect(fresh.displayDecimals).toBe(2);
                expect(warn).toHaveBeenCalledTimes(3);
            } finally {
                getter.mockRestore();
                setter.mockRestore();
                warn.mockRestore();
            }
        });
    });

    describe('Complete TVM Workflow', () => {
        test('shifted AMORT and INT buttons show and record their results', () => {
            const fresh = new calc.constructor();
            const button = (key, primary, f = '') => ({
                dataset: { key, primary, f },
                classList: { add() {}, remove() {} }
            });
            fresh.handleButtonPress(button('f', 'f'));
            fresh.handleButtonPress(button('2', '2'));
            Object.assign(fresh.financial, { n: 0, i: 1, pv: 10000, pmt: -888.4878867834171 });
            fresh.handleButtonPress(button('6', '6'));
            fresh.handleButtonPress(button('f', 'f'));
            fresh.handleButtonPress(button('n', 'n', 'AMORT'));
            expect(fresh.display).toBe('-480.14');
            expect(fresh.steps.at(-1).result).toBe('-480.14');
            expect(fresh.pv).toBeCloseTo(5149.20, 2);
            fresh.handleButtonPress(button('rcl', 'RCL'));
            fresh.handleButtonPress(button('pv', 'PV'));
            expect(fresh.display).toBe('5,149.20');
            expect(fresh.steps.at(-1).button).toBe('RCL PV');
            expect(fresh.steps.at(-1).result).toBe('5,149.20');
            fresh.handleButtonPress(button('rcl', 'RCL'));
            fresh.handleButtonPress(button('n', 'n'));
            expect(fresh.display).toBe('6.00');
            expect(fresh.steps.at(-1).button).toBe('RCL n');

            Object.assign(fresh.financial, { n: 90, i: 12, pv: -10000 });
            fresh.handleButtonPress(button('f', 'f'));
            fresh.handleButtonPress(button('i', 'i', 'INT'));
            expect(fresh.display).toBe('300.00');
            expect(fresh.steps.at(-1).result).toBe('300.00');
        });

        test('unsupported financial recall arithmetic reports an error without leaving a pending recorder command', () => {
            const fresh = new calc.constructor();
            const button = (key, primary) => ({
                dataset: { key, primary },
                classList: { add() {}, remove() {} }
            });
            fresh.pv = 1000;
            fresh.handleButtonPress(button('rcl', 'RCL'));
            fresh.handleButtonPress(button('plus', '+'));
            fresh.handleButtonPress(button('pv', 'PV'));
            expect(fresh.display).toBe('Error 5');
            expect(fresh.steps.at(-1).result).toBe('Error 5');
            expect(fresh.pv).toBe(1000);
            expect(fresh.pendingHistoryCommand).toBeNull();
        });

        test('an unsolvable period calculation reports an error to the classroom', () => {
            const fresh = new calc.constructor();
            Object.assign(fresh.financial, { n: 12, i: 1, pv: 10000, pmt: -50, fv: 0 });
            fresh.handleButtonPress({
                dataset: { key: 'fv', primary: 'FV', f: 'NPV', g: 'CFo' },
                classList: { add() {}, remove() {} }
            });
            fresh.handleButtonPress({
                dataset: { key: 'n', primary: 'n', f: 'AMORT', g: '12×' },
                classList: { add() {}, remove() {} }
            });
            expect(fresh.display).toBe('Error 5');
            expect(fresh.steps.at(-1).result).toBe('Error 5');
            expect(fresh.n).toBe(12);
        });

        test('Loan payment calculation workflow', () => {
            // 30-year loan, $200,000, 6.5% annual rate
            calc.setX(360);    // 30 years × 12 months
            calc.storeN();
            
            calc.setX(6.5 / 12); // 6.5% annual / 12 = monthly rate
            calc.storeI();
            
            calc.setX(200000); // Loan amount
            calc.storePV();
            
            calc.setX(0);      // FV = 0 (fully paid off)
            calc.storeFV();
            
            calc.calculatePMT();
            
            expect(calc.getX()).toBeCloseTo(-1264.14, 0);
        });

        test('Savings goal calculation workflow', () => {
            // Save $500/month for 10 years at 5% annual to reach FV
            calc.setX(120);    // 10 years × 12 months
            calc.storeN();
            
            calc.setX(5 / 12); // 5% annual / 12 = monthly rate
            calc.storeI();
            
            calc.setX(0);      // PV = 0 (starting from zero)
            calc.storePV();
            
            calc.setX(-500);   // Monthly deposit
            calc.storePMT();
            
            calc.calculateFV();
            
            // FV should be positive (accumulation) - expect around $77,641
            expect(calc.getX()).toBeGreaterThan(70000);
            expect(calc.getX()).toBeLessThan(85000);
        });

        test('Calculate time to pay off debt', () => {
            // $10,000 debt, $200/month payment, 12% APR
            calc.setX(10000);
            calc.storePV();
            
            calc.setX(-200);
            calc.storePMT();
            
            calc.setX(12 / 12); // 12% annual / 12 = 1% monthly
            calc.storeI();
            
            calc.setX(0);      // FV = 0 (fully paid off)
            calc.storeFV();
            
            calc.calculateN();
            
            // Should take around 70 months
            expect(calc.getX()).toBeGreaterThan(0);
            expect(calc.getX()).toBeLessThan(100);
        });
    });

    describe('Cash Flow and NPV/IRR Workflow', () => {
        test('Complete cash flow analysis', () => {
            // Investment: -$10,000 initial, +$3,000 for 5 years
            calc.setX(-10000);
            calc.storeCFo();
            
            calc.setX(3000);
            calc.storeCFj();
            calc.setX(5);
            calc.storeNj();
            
            // NPV at 10% discount rate
            calc.i = 10;
            calc.calculateNPV();
            
            expect(calc.getX()).toBeCloseTo(1372.36, 1);
            
            // IRR
            calc.calculateIRR();
            expect(calc.getX()).toBeCloseTo(15.24, 1);
        });
    });

    describe('Statistics Workflow', () => {
        test('Sigma plus workflow', () => {
            calc.clearStatistics();
            
            // Enter data points
            calc.setX(1);
            calc.enter();
            calc.setX(2);
            calc.sigmaPlus();
            
            calc.setX(2);
            calc.enter();
            calc.setX(4);
            calc.sigmaPlus();
            
            calc.setX(3);
            calc.enter();
            calc.setX(6);
            calc.sigmaPlus();
            
            // R1-R6 hold n, Σx, Σx², Σy, Σy², Σxy
            expect(calc.memory.slice(1, 7)).toEqual([3, 12, 56, 6, 14, 28]);
            expect(calc.getX()).toBe(3);
        });
    });

    describe('Memory Workflow', () => {
        test('memory and stack display commands update the browser panels', () => {
            const elements = {
                'registers-container-storage': { style: { display: 'none' } },
                'storage-register-group': { style: { display: 'none' } },
                'storage-registers': { innerHTML: '' },
                'xy-debug': { style: { display: 'none' } }
            };
            const getElement = document.getElementById;
            const getter = jest.spyOn(document, 'getElementById')
                .mockImplementation(id => elements[id] || getElement(id));
            const setter = jest.spyOn(localStorage, 'setItem');
            const button = (key, primary, g = '') => ({
                dataset: { key, primary, f: '', g },
                classList: { add() {}, remove() {} }
            });
            try {
                const fresh = new calc.constructor();
                fresh.handleButtonPress(button('g', 'g'));
                fresh.handleButtonPress(button('9', '9', 'MEM'));
                expect(elements['registers-container-storage'].style.display).toBe('');
                expect(elements['storage-register-group'].style.display).toBe('block');
                expect(elements['storage-registers'].innerHTML).toContain('R0:');
                fresh.toggleStorageRegisters();
                expect(elements['registers-container-storage'].style.display).toBe('none');
                expect(elements['storage-register-group'].style.display).toBe('none');
                expect(setter).toHaveBeenLastCalledWith('hp12c_debug_showRegisters', 'false');
                fresh.handleButtonPress(button('g', 'g'));
                fresh.handleButtonPress(button('9', '9', 'MEM'));
                expect(elements['storage-register-group'].style.display).toBe('block');
                expect(setter).toHaveBeenLastCalledWith('hp12c_debug_showRegisters', 'true');

                fresh.handleButtonPress(button('f', 'f'));
                fresh.handleButtonPress(button('plus', '+'));
                expect(elements['xy-debug'].style.display).toBe('flex');
                expect(fresh.steps.at(-1).button).toBe('f-+');
                fresh.handleButtonPress(button('f', 'f'));
                fresh.handleButtonPress(button('plus', '+'));
                expect(elements['xy-debug'].style.display).toBe('none');
            } finally {
                getter.mockRestore();
                setter.mockRestore();
            }
        });

        test('Complex memory arithmetic workflow', () => {
            // Store running total in R0
            calc.setX(0);
            calc.store(0);
            
            // Add various amounts
            calc.setX(100);
            calc.storeArithmetic(0, 'add');
            
            calc.setX(50);
            calc.storeArithmetic(0, 'add');
            
            calc.setX(25);
            calc.storeArithmetic(0, 'add');
            
            // Check total
            calc.recall(0);
            expect(calc.getX()).toBe(175);
        });

        test('Memory as intermediate storage in calculation', () => {
            // Calculate: (5 + 3) * (10 - 2)
            
            // First part: 5 + 3 = 8
            calc.setX(5);
            calc.enter();
            calc.setX(3);
            calc.add();
            
            // Store in R1
            calc.store(1);
            
            // Second part: 10 - 2 = 8
            calc.setX(10);
            calc.enter();
            calc.setX(2);
            calc.subtract();
            
            // Multiply by stored value
            calc.recallArithmetic(1, 'multiply');
            
            expect(calc.getX()).toBe(64); // 8 * 8
        });
    });

    describe('RPN Stack Behavior', () => {
        test('shifted digit functions end the current recorded number', () => {
            const fresh = new calc.constructor();
            const button = (key, primary, g = '') => ({
                dataset: { key, primary, f: '', g },
                classList: { add() {}, remove() {} }
            });
            fresh.handleButtonPress(button('5', '5'));
            fresh.handleButtonPress(button('g', 'g'));
            fresh.handleButtonPress(button('3', '3', 'n!'));
            fresh.handleButtonPress(button('2', '2'));
            expect(fresh.steps.map(step => step.button)).toEqual(['5 g-n!', '2']);
            expect(fresh.steps[0].result).toBe('120.00');
        });

        test('records exponent digits after a ten-digit mantissa', () => {
            const fresh = new calc.constructor();
            const button = (key, primary) => ({
                dataset: { key, primary, f: '', g: '' },
                classList: { add() {}, remove() {} }
            });
            for (const digit of '1234567890') fresh.handleButtonPress(button(digit, digit));
            fresh.handleButtonPress(button('eex', 'EEX'));
            fresh.handleButtonPress(button('3', '3'));
            expect(fresh.steps[0].button).toBe('1234567890 EEX3');
            expect(fresh.steps[0].result).toBe(fresh.formatNumber(1234567890000));
        });

        test('recorded results match the display for panel actions and arithmetic errors', () => {
            const fresh = new calc.constructor();
            const button = (key, primary, g = '') => ({
                dataset: { key, primary, f: '', g },
                classList: { add() {}, remove() {} }
            });
            fresh.handleButtonPress(button('5', '5'));
            fresh.handleButtonPress(button('g', 'g'));
            fresh.handleButtonPress(button('9', '9', 'MEM'));
            expect(fresh.steps.at(-1).result).toBe('5.00');
            fresh.handleButtonPress(button('enter', 'ENTER'));
            fresh.handleButtonPress(button('0', '0'));
            fresh.handleButtonPress(button('divide', '÷'));
            expect(fresh.display).toBe('Error 0');
            expect(fresh.steps.at(-1).result).toBe('Error 0');
            expect(fresh.stack.slice(0, 2)).toEqual([0, 5]);
        });

        test('CLx starts a new recorded calculation without clearing the lower stack', () => {
            calc.setX(5);
            calc.stack[1] = 8;
            calc.steps = [{ number: 1, button: '5', command: '5', description: '', result: '5.0000' }];
            calc.stepCounter = 1;
            calc.handleButtonPress({
                dataset: { key: 'clx', primary: 'CLx', f: 'REG', g: 'x=0' },
                classList: { add() {}, remove() {} }
            });
            expect(calc.steps).toEqual([]);
            expect(calc.stepCounter).toBe(0);
            expect(calc.stack).toEqual([0, 8, 0, 0]);
        });

        test('Stack lift after operations', () => {
            // Enter 1, 2, 3, 4 into stack
            calc.setX(1);
            calc.enter();
            calc.setX(2);
            calc.enter();
            calc.setX(3);
            calc.enter();
            calc.setX(4);
            
            // Stack should be: T=1, Z=2, Y=3, X=4
            expect(calc.stack[0]).toBe(4);
            expect(calc.stack[1]).toBe(3);
            expect(calc.stack[2]).toBe(2);
            expect(calc.stack[3]).toBe(1);
        });

        test('Stack behavior after ENTER', () => {
            calc.setX(5);
            calc.enter();
            
            // X and Y should both be 5
            expect(calc.stack[0]).toBe(5);
            expect(calc.stack[1]).toBe(5);
            
            // Next digit should not lift stack
            calc.enterDigit('3');
            expect(calc.display).toBe('3');
        });

        test('Complex RPN calculation', () => {
            // Calculate: (3 + 4) * (5 - 2) = 7 * 3 = 21
            // First calculate 3 + 4 = 7
            calc.setX(3);
            calc.enter();
            calc.setX(4);
            calc.add(); // X = 7, Y drops
            
            // Now calculate 5 - 2 = 3
            // But we need to preserve the 7 first
            calc.enter(); // Duplicate 7 into Y
            calc.setX(5);
            calc.enter();
            calc.setX(2);
            calc.subtract(); // X = 3
            
            calc.multiply(); // 7 * 3 = 21
            
            expect(calc.getX()).toBe(21);
        });
    });

    describe('Edge Cases', () => {
        test('Division by zero shows Error 0 and keeps the stack', () => {
            calc.setX(5);
            calc.enter();
            calc.setX(0);
            calc.divide();

            expect(calc.display).toBe('Error 0');
            expect(calc.stack.slice(0, 2)).toEqual([0, 5]);
        });

        test('Results beyond the 12C range clamp to ±9.999999999E99', () => {
            calc.setX(1e50);
            calc.enter();
            calc.multiply();
            expect(calc.getX()).toBe(9.999999999e99);
            expect(calc.display).toBe('9.999999 99');
        });

        test('Results smaller than 1E-99 become zero', () => {
            calc.setX(1e-60);
            calc.enter();
            calc.multiply();
            expect(calc.getX()).toBe(0);
        });

        test('Negative interest rate in TVM', () => {
            calc.n = 12;
            calc.i = -2; // Negative rate
            calc.pv = 1000;
            calc.pmt = 0;
            calc.calculateFV();
            
            // FV should be less than PV with negative rate
            expect(calc.getX()).toBeLessThan(1000);
        });

        test('Zero interest rate in TVM', () => {
            calc.n = 12;
            calc.i = 0;
            calc.pv = 1000;
            calc.pmt = -100;
            calc.calculateFV();
            
            // With 0% interest: FV = -PV - PMT*n
            expect(calc.getX()).toBe(200); // -1000 - (-100*12) = -1000 + 1200 = 200
        });

        test('Empty cash flow array for NPV', () => {
            calc.cashFlows = [];
            calc.calculateNPV();
            expect(calc.getX()).toBe(0);
        });

        test('Empty cash flow array for IRR', () => {
            calc.cashFlows = [];
            calc.calculateIRR();
            expect(calc.getX()).toBe(0);
        });

        test('Single cash flow for IRR', () => {
            calc.cashFlows = [-1000];
            calc.calculateIRR();
            expect(calc.getX()).toBe(0);
        });
    });
});
