const { CalculatorEngine, COMMANDS } = typeof module !== 'undefined' && module.exports
    ? require('./calculator-engine.js')
    : globalThis;

class HP12cCalculator extends CalculatorEngine {
    constructor() {
        const storedPrecision = HP12cCalculator.readSetting('hp12c_displayDecimals');
        const displayDecimals = storedPrecision !== null && /^[0-9]$/.test(storedPrecision)
            ? Number(storedPrecision)
            : 2;
        super({ displayDecimals });

        this.registersPanelEnabled = HP12cCalculator.readSetting('hp12c_debug_showRegisters') === 'true';
        this.steps = [];
        this.stepCounter = 0;
        this.lastStepWasNumber = false;
        this.pendingHistoryCommand = null;

        this.initializeEventListeners();
        this.updateDisplay();
        this.showReadyStep();
    }

    static readSetting(key) {
        try {
            return localStorage.getItem(key);
        } catch (error) {
            console.warn(`Cannot read calculator setting ${key}:`, error);
            return null;
        }
    }

    static saveSetting(key, value) {
        try {
            localStorage.setItem(key, value);
        } catch (error) {
            console.warn(`Cannot save calculator setting ${key}:`, error);
        }
    }

    readSetting(key) { return HP12cCalculator.readSetting(key); }
    saveSetting(key, value) { HP12cCalculator.saveSetting(key, value); }

    initializeEventListeners() {
        document.querySelectorAll('.calc-btn').forEach(button => {
            button.addEventListener('click', event => {
                event.preventDefault();
                this.handleButtonPress(button);
            });
        });
    }

    handleButtonPress(button) {
        const metadata = {
            primary: button.dataset.primary,
            f: button.dataset.f,
            g: button.dataset.g
        };
        const key = button.dataset.key;
        const previousDisplay = this.display;
        const wasNewNumber = this.isNewNumber;

        button.classList.add('pressed');
        setTimeout(() => button.classList.remove('pressed'), 200);

        const outcome = this.press(key, metadata);
        if (outcome.action === 'show-memory') this.showMemory();
        else if (outcome.action === 'toggle-stack') this.toggleStackDebug();

        if (outcome.command === 'precision') {
            this.saveSetting('hp12c_displayDecimals', String(this.displayDecimals));
            this.reformatSteps();
        } else if (!outcome.modifier && outcome.command !== 'clear-error') {
            this.recordOutcome(key, metadata, outcome, previousDisplay, wasNewNumber);
        }

        this.updateDisplay();
        this.updateFunctionIndicators();
        return outcome;
    }

    recordOutcome(key, metadata, outcome, previousDisplay, wasNewNumber) {
        const command = outcome.command;
        const definition = COMMANDS[command];
        if (command === 'ON') {
            this.clearHistory();
            return;
        }

        if (command === 'CLx') {
            this.clearHistory();
            return;
        }

        if (command === 'REG') {
            this.clearHistory();
            return;
        }

        if (outcome.awaiting === 'register') {
            if (command === 'STO' || command === 'RCL') this.pendingHistoryCommand = { command };
            else if (this.pendingHistoryCommand && ['+', '−', '×', '÷'].includes(command)) {
                this.pendingHistoryCommand.operator = command;
            }
            return;
        }

        if (outcome.register !== undefined && this.pendingHistoryCommand) {
            const registerCommand = this.pendingHistoryCommand.command;
            const operator = this.pendingHistoryCommand.operator ? ` ${this.pendingHistoryCommand.operator}` : '';
            this.addStep(`${registerCommand}${operator} ${outcome.registerName ?? outcome.register}`, registerCommand, outcome.value ?? this.getX());
            this.pendingHistoryCommand = null;
            this.lastStepWasNumber = false;
            return;
        }

        const displayButton = this.displayKey(key, metadata, command);
        const isNumber = (/^\d$/.test(key) && command === key)
            || (key === 'decimal' && command === '.')
            || (key === 'eex' && command === 'EEX')
            || command === 'CHS';
        const invalidNumericResult = typeof outcome.value === 'number' && !Number.isFinite(outcome.value);
        const result = outcome.status === 'ok' && outcome.value != null && !invalidNumericResult
            ? outcome.value : this.display;
        const appendToPrevious = this.steps.length > 0
            && (this.lastStepWasNumber || command === 'ENTER'
                || ['+', '−', '×', '÷', 'STO', 'RCL'].includes(command));

        if (outcome.status === 'unsupported') {
            this.addStep(displayButton, command, this.display, 'Not implemented in this classroom simulator');
            this.lastStepWasNumber = false;
            return;
        }

        if (outcome.status === 'not-converged' || outcome.status === 'invalid-input') {
            if (command === 'RCL') this.pendingHistoryCommand = null;
            this.addStep(displayButton, command, this.display, outcome.message || 'The calculation did not produce a valid result');
            this.lastStepWasNumber = false;
            return;
        }

        if (definition?.kind === 'mode' || definition?.kind === 'clear' || outcome.test) {
            if (command === 'C') {
                this.pendingHistoryCommand = null;
                this.addStep('STO EEX', command, this.compoundOddPeriod ? 'C on' : 'C off');
                this.lastStepWasNumber = false;
                return;
            }
            this.addStep(displayButton, command, outcome.test ? String(outcome.value).toUpperCase() : previousDisplay);
            this.lastStepWasNumber = false;
            return;
        }

        if (isNumber && this.lastStepWasNumber) {
            this.updateLastStep(displayButton, command, result);
        } else if (appendToPrevious) {
            this.updateLastStep(displayButton, command, result);
            this.lastStepWasNumber = false;
        } else {
            this.addStep(displayButton, command, result);
            this.lastStepWasNumber = isNumber;
        }

        if (!wasNewNumber && !isNumber && command !== 'ENTER') {
            this.lastStepWasNumber = false;
        }
    }

    displayKey(key, metadata, command) {
        if (this.fActive || command === 'f' || command === 'g') return command;
        if (command === 'XYZT') return 'f-+';
        if (metadata.f === command) return `f-${command}`;
        if (metadata.g === command) return `g-${command}`;
        if (key === 'decimal') return '.';
        return metadata.primary || command;
    }

    clearHistory() {
        this.steps = [];
        this.stepCounter = 0;
        this.lastStepWasNumber = false;
        this.pendingHistoryCommand = null;
        const container = document.getElementById('steps-container');
        if (container) container.innerHTML = '';
        this.showReadyStep();
    }

    reformatSteps() {
        this.steps.forEach(step => {
            const value = Number.parseFloat(String(step.result).replaceAll(',', ''));
            if (Number.isFinite(value)) step.result = this.formatNumber(value);
        });
        this.renderSteps();
    }

    renderSteps() {
        const container = document.getElementById('steps-container');
        if (!container) return;
        container.innerHTML = '';
        if (this.steps.length === 0) this.showReadyStep();
        else this.steps.forEach(step => this.renderStep(step));
    }

    showReadyStep() {
        const container = document.getElementById('steps-container');
        if (!container || container.querySelector?.('.step')) return;
        const element = document.createElement('div');
        element.className = 'step ready-step';
        element.innerHTML = `
            <div class="step-number">1</div>
            <div class="step-content"><div class="step-description">Ready</div></div>
            <div class="step-result">${this.formatNumber(0)}</div>`;
        container.appendChild(element);
    }

    addStep(button, command, result, explicitDescription = '') {
        const container = document.getElementById('steps-container');
        container?.querySelector?.('.ready-step')?.remove();
        this.stepCounter++;
        const numericResult = Number.parseFloat(String(result).replaceAll(',', ''));
        const formattedResult = Number.isFinite(numericResult) ? this.formatNumber(numericResult) : String(result);
        const step = {
            number: this.stepCounter,
            button: String(button),
            command,
            description: explicitDescription || this.getStepDescription(command, formattedResult),
            result: formattedResult
        };
        this.steps.push(step);
        this.renderStep(step);
        this.scrollToBottom();
    }

    updateLastStep(button, command, result) {
        const step = this.steps[this.steps.length - 1];
        if (!step) {
            this.addStep(button, command, result);
            return;
        }
        const isDigit = /^\d$/.test(button);
        step.button = isDigit ? `${step.button}${button}` : `${step.button} ${button}`;
        step.command = command;
        const numericResult = Number.parseFloat(String(result).replaceAll(',', ''));
        step.result = Number.isFinite(numericResult) ? this.formatNumber(numericResult) : String(result);
        step.description = this.getStepDescription(command, step.result);
        this.renderSteps();
    }

    getStepDescription(command, result = '') {
        const definition = COMMANDS[command];
        if (!definition) return '';
        if (['n', 'i', 'PV', 'PMT', 'FV'].includes(command)) {
            const action = this.lastCommandStatus === 'ok' && this.isNewNumber ? 'store or calculate' : 'store';
            return `${action} ${definition.description.replace('store or calculate ', '')}`;
        }
        return definition.description;
    }

    formatKeystrokeDisplay(buttonText) {
        return String(buttonText).split(/\s+/).filter(Boolean)
            .map(key => `<span class="step-key">${key}</span>`).join(' ');
    }

    renderStep(step) {
        const container = document.getElementById('steps-container');
        if (!container) return;
        container.querySelector?.('.steps-intro')?.remove();
        const element = document.createElement('div');
        element.className = 'step';
        element.innerHTML = `
            <div class="step-number">${step.number}</div>
            <div class="step-content">
                <div class="step-button">${this.formatKeystrokeDisplay(step.button)}</div>
                ${step.description ? `<div class="step-description">${step.description}</div>` : ''}
            </div>
            <div class="step-result">${step.result}</div>`;
        container.appendChild(element);
    }

    scrollToBottom() {
        const container = document.getElementById('steps-container');
        if (container) container.scrollTop = container.scrollHeight;
    }

    updateDisplay() {
        let value = this.display;
        if (this.isTyping && !this.display.includes('e')) {
            const numeric = Number.parseFloat(value.replaceAll(',', ''));
            if (Number.isFinite(numeric)) {
                const decimalPart = value.split('.')[1];
                value = this.addThousandsSeparator(String(numeric));
                if (decimalPart !== undefined) value = `${value.split('.')[0]}.${decimalPart}`;
                if (this.display.endsWith('.')) value = `${value.split('.')[0]}.`;
            }
        }
        const screen = document.getElementById('display-screen');
        if (screen) screen.textContent = value;
        this.updateRegisters();
        this.updateXYDebug();
    }

    updateFunctionIndicators() {
        document.getElementById('f-indicator')?.classList.toggle('active', this.fActive);
        document.getElementById('g-indicator')?.classList.toggle('active', this.gActive);
        document.getElementById('begin-indicator')?.classList.toggle('active', this.beginMode);
        document.getElementById('dmy-indicator')?.classList.toggle('active', this.dateFormat === 'DMY');
        document.getElementById('c-indicator')?.classList.toggle('active', this.compoundOddPeriod);
        document.querySelectorAll('.calc-btn').forEach(button => {
            const digit = /^\d$/.test(button.dataset.key);
            button.classList.toggle('f-active', Boolean(this.fActive && button.dataset.f?.trim() && !digit));
            button.classList.toggle('g-active', Boolean(this.gActive && button.dataset.g?.trim()));
        });
    }

    updateRegisters() {
        const values = [
            ['reg-n', this.n, false],
            ['reg-i', `${this.formatRegisterValue(this.i)}%`, true],
            ['reg-pv', `$${this.formatRegisterValue(this.pv)}`, true],
            ['reg-pmt', `$${this.formatRegisterValue(this.pmt)}`, true],
            ['reg-fv', `$${this.formatRegisterValue(this.fv)}`, true]
        ];
        values.forEach(([id, value, formatted]) => {
            const element = document.getElementById(id);
            if (element) element.textContent = formatted ? value : this.formatRegisterValue(value);
        });
        const group = document.getElementById('financial-register-group');
        if (group) group.style.display = Object.values(this.financial).some(value => value !== 0) ? 'block' : 'none';
        this.renderStorageRegisters();
    }

    formatRegisterValue(value) {
        return this.formatNumber(value);
    }

    renderStorageRegisters() {
        const container = document.getElementById('storage-registers');
        if (!container) return;
        const prefix = (index, value) => `<div class="register-item"><span class="register-label">${index < 10 ? 'R' : '.'}${index % 10}:</span><span>${this.formatNumber(value)}</span></div>`;
        container.innerHTML = this.memory.map((value, index) => prefix(index, value)).join('');
        const group = document.getElementById('storage-register-group');
        if (group) group.style.display = this.registersPanelEnabled ? 'block' : 'none';
    }

    toggleStorageRegisters() {
        this.registersPanelEnabled = !this.registersPanelEnabled;
        this.saveSetting('hp12c_debug_showRegisters', String(this.registersPanelEnabled));
        const container = document.getElementById('registers-container-storage');
        if (container) container.style.display = this.registersPanelEnabled ? '' : 'none';
        this.renderStorageRegisters();
    }

    showMemory() {
        this.registersPanelEnabled = true;
        this.saveSetting('hp12c_debug_showRegisters', 'true');
        const container = document.getElementById('registers-container-storage');
        if (container) container.style.display = '';
        this.renderStorageRegisters();
        this.updateDisplay();
    }

    updateXYDebug() {
        ['x', 'y', 'z', 't'].forEach((register, index) => {
            const element = document.getElementById(`debug-${register}`);
            if (element) element.textContent = this.formatNumber(this.stack[index]);
        });
    }

    toggleStackDebug() {
        const panel = document.getElementById('xy-debug');
        if (panel) panel.style.display = panel.style.display === 'none' ? 'flex' : 'none';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.calculator = new HP12cCalculator();
    const storageContainer = document.getElementById('registers-container-storage');
    if (storageContainer) storageContainer.style.display = window.calculator.registersPanelEnabled ? '' : 'none';

    document.querySelectorAll('.calc-btn').forEach(button => {
        const labels = [button.textContent];
        const fFunction = button.getAttribute('data-f');
        const gFunction = button.getAttribute('data-g');
        if (fFunction?.trim()) labels.push(`f: ${fFunction}`);
        if (gFunction?.trim()) labels.push(`g: ${gFunction}`);
        button.setAttribute('aria-label', labels.join(', '));
        button.innerHTML = `<span class="primary-label">${labels[0]}</span>`
            + (fFunction?.trim() ? `<span class="f-label">${fFunction}</span>` : '')
            + `<span class="g-label">${gFunction?.trim() ? gFunction : '&nbsp;'}</span>`;
    });
});

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { HP12cCalculator };
}
