/**
 * Tests for HP12c Calculator Conversion Functions and Cash Flow Sum
 * Verifies polar/rect conversions, HMS/hours, deg/rad, and cash-flow registers
 */

describe('Conversion Functions and Cash Flow Sum', () => {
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
        calc.cashFlows = [];
        calc.cashFlowCounts = [];
    });

    describe('Polar to Rectangular Conversion (f-→R)', () => {
        test('Convert (5, 53.13°) polar to (3, 4) rectangular', () => {
            // polarToRect expects: Y=θ, X=r
            // So enter θ=53.13 first, then r=5
            calc.setX(5);      // r in X
            calc.enter();      // Move r to Y
            calc.setX(53.13);  // θ in X
            
            calc.polarToRect();
            
            expect(calc.getX()).toBeCloseTo(3, 1); // x coordinate
            expect(calc.stack[1]).toBeCloseTo(4, 1); // y coordinate
        });

        test('Convert (10, 45°) to rectangular', () => {
            calc.setX(10);
            calc.enter();
            calc.setX(45);
            
            calc.polarToRect();
            
            // 10 * cos(45°) ≈ 7.07, 10 * sin(45°) ≈ 7.07
            expect(calc.getX()).toBeCloseTo(7.071, 2);
            expect(calc.stack[1]).toBeCloseTo(7.071, 2);
        });
    });

    describe('Rectangular to Polar Conversion (g-→P)', () => {
        test('Convert (3, 4) rectangular to (5, 53.13°) polar', () => {
            // Enter x = 3, y = 4
            calc.setX(3);
            calc.enter();
            calc.setX(4);
            
            calc.rectToPolar();
            
            expect(calc.getX()).toBeCloseTo(5, 2); // r = √(3²+4²) = 5
            expect(calc.stack[1]).toBeCloseTo(53.13, 1); // θ ≈ 53.13°
        });

        test('Convert (-3, 4) rectangular to polar', () => {
            calc.setX(-3);
            calc.enter();
            calc.setX(4);
            
            calc.rectToPolar();
            
            expect(calc.getX()).toBeCloseTo(5, 2); // r = 5
            expect(calc.stack[1]).toBeCloseTo(126.87, 1); // θ in second quadrant
        });
    });

    describe('Hours to HMS Conversion (g-→H)', () => {
        test('Convert 2.5 hours to H.MS = 2.30', () => {
            calc.setX(2.5);
            calc.hoursToHMS();
            
            // 2.5 hours = 2 hours 30 minutes 0 seconds = 2.3000
            expect(calc.getX()).toBeCloseTo(2.30, 2);
        });

        test('Convert 1.75 hours to H.MS = 1.4500', () => {
            calc.setX(1.75);
            calc.hoursToHMS();
            
            // 1.75 hours = 1 hour 45 minutes = 1.4500
            expect(calc.getX()).toBeCloseTo(1.45, 2);
        });

        test('Convert 3.25 hours to H.MS', () => {
            calc.setX(3.25);
            calc.hoursToHMS();
            
            // 3.25 hours = 3 hours 15 minutes = 3.1500
            expect(calc.getX()).toBeCloseTo(3.15, 2);
        });
    });

    describe('HMS to Hours Conversion (reverse of →H)', () => {
        test('Convert 2.30 (H.MS) to 2.5 hours', () => {
            calc.setX(2.30); // 2 hours 30 minutes
            calc.hmsToHours();
            
            expect(calc.getX()).toBeCloseTo(2.5, 1);
        });

        test('Convert 1.45 (H.MS) to 1.75 hours', () => {
            calc.setX(1.45); // 1 hour 45 minutes
            calc.hmsToHours();
            
            expect(calc.getX()).toBeCloseTo(1.75, 1);
        });

        test('Round trip: hours → HMS → hours', () => {
            calc.setX(3.333); // 3.333 hours
            calc.hoursToHMS();
            const hms = calc.getX();
            
            calc.hmsToHours();
            
            expect(calc.getX()).toBeCloseTo(3.333, 1);
        });
    });

    describe('Radians to Degrees Conversion (g-→DEG)', () => {
        test('Convert π/2 radians to 90 degrees', () => {
            calc.setX(Math.PI / 2);
            calc.radToDeg();
            
            expect(calc.getX()).toBeCloseTo(90, 5);
        });

        test('Convert π radians to 180 degrees', () => {
            calc.setX(Math.PI);
            calc.radToDeg();
            
            expect(calc.getX()).toBeCloseTo(180, 5);
        });

        test('Convert 2π radians to 360 degrees', () => {
            calc.setX(2 * Math.PI);
            calc.radToDeg();
            
            expect(calc.getX()).toBeCloseTo(360, 5);
        });
    });

    describe('Degrees to Radians Conversion (g-→RAD)', () => {
        test('Convert 90 degrees to π/2 radians', () => {
            calc.setX(90);
            calc.degToRad();
            
            expect(calc.getX()).toBeCloseTo(Math.PI / 2, 5);
        });

        test('Convert 180 degrees to π radians', () => {
            calc.setX(180);
            calc.degToRad();
            
            expect(calc.getX()).toBeCloseTo(Math.PI, 5);
        });

        test('Round trip: degrees → radians → degrees', () => {
            calc.setX(45);
            calc.degToRad();
            calc.radToDeg();
            
            expect(calc.getX()).toBeCloseTo(45, 5);
        });
    });

    describe('Cash flows share the storage registers (R0-R19)', () => {
        test('CFo and CFj fill R0 onward and n tracks the last group', () => {
            calc.clearRegisters();
            calc.setX(-1000);
            calc.storeCFo();
            calc.setX(300);
            calc.storeCFj();
            calc.setX(3);
            calc.storeNj();
            calc.setX(500);
            calc.storeCFj();

            expect(calc.memory.slice(0, 3)).toEqual([-1000, 300, 500]);
            expect(calc.nj.slice(0, 3)).toEqual([1, 3, 1]);
            expect(calc.n).toBe(2);
        });

        test('a twenty-first cash-flow group reports Error 6', () => {
            calc.clearRegisters();
            calc.setX(-1000);
            calc.storeCFo();
            for (let group = 1; group <= 19; group++) {
                calc.setX(group);
                calc.storeCFj();
            }
            calc.setX(20);
            expect(calc.storeCFj().status).toBe('invalid-input');
            expect(calc.display).toBe('Error 6');
            expect(calc.n).toBe(19);
        });
    });
});
