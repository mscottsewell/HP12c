const fs = require('node:fs');
const vm = require('node:vm');

function createHelp(fetch, landscape = false) {
    const elements = new Map();
    const mediaQuery = { matches: landscape };
    const windowListeners = new Map();
    const createElement = () => {
        const classes = new Set();
        return {
            style: {}, children: [], attributes: new Map(), textContent: '', innerHTML: '', inert: false,
            classList: {
                contains: name => classes.has(name),
                add: name => classes.add(name),
                remove: name => classes.delete(name),
                toggle(name, force) {
                    const shouldAdd = force ?? !classes.has(name);
                    if (shouldAdd) classes.add(name);
                    else classes.delete(name);
                    return shouldAdd;
                }
            },
            appendChild(child) {
                if (child.parentElement) {
                    const siblings = child.parentElement.children;
                    siblings.splice(siblings.indexOf(child), 1);
                }
                child.parentElement = this;
                this.children.push(child);
            },
            contains(target) {
                return target === this || this.children.some(child => child.contains(target));
            },
            setAttribute(name, value) { this.attributes.set(name, value); },
            focus() { this.focused = true; },
            querySelector(selector) {
                if (selector === 'h2') {
                    if (!this.heading) this.heading = createElement();
                    return this.heading;
                }
                return null;
            }
        };
    };
    const context = vm.createContext({
        fetch,
        console: { error: jest.fn() },
        window: {
            matchMedia: () => mediaQuery,
            addEventListener: (name, listener) => windowListeners.set(name, listener)
        },
        document: {
            addEventListener: jest.fn(),
            getElementById(id) {
                if (!elements.has(id)) elements.set(id, createElement());
                return elements.get(id);
            },
            querySelector(selector) {
                if (selector === '.calculator-section' || selector === '.help-section') {
                    const id = selector.slice(1);
                    if (!elements.has(id)) elements.set(id, createElement());
                    return elements.get(id);
                }
                return null;
            },
            createElement
        }
    });
    vm.runInContext(fs.readFileSync(require.resolve('../src/help.js'), 'utf8'), context);
    return {
        context, elements,
        initialize() {
            context.document.addEventListener.mock.calls.find(([name]) => name === 'DOMContentLoaded')[1]();
        },
        resize(matches) {
            mediaQuery.matches = matches;
            windowListeners.get('resize')();
        }
    };
}

const data = {
    tvm: { title: 'Time Value of Money', examples: [{ name: 'Loan payment' }] },
    math: { title: 'Math', examples: [{ name: 'Addition' }] }
};

test('support drawer updates its accessible and inert state when opened and closed', () => {
    const { context, elements } = createHelp(jest.fn());
    context.toggleSupportPanel(true);
    const panel = elements.get('support-panel');
    const toggle = elements.get('support-toggle');
    const backdrop = elements.get('drawer-backdrop');
    const calculator = elements.get('calculator-section');

    expect(panel.classList.contains('is-open')).toBe(true);
    expect(panel.attributes.get('aria-hidden')).toBe('false');
    expect(panel.inert).toBe(false);
    expect(toggle.attributes.get('aria-expanded')).toBe('true');
    expect(toggle.textContent).toBe('Close');
    expect(backdrop.inert).toBe(false);
    expect(calculator.inert).toBe(true);
    expect(panel.heading.focused).toBe(true);

    context.toggleSupportPanel(false);
    expect(panel.classList.contains('is-open')).toBe(false);
    expect(panel.inert).toBe(true);
    expect(toggle.attributes.get('aria-expanded')).toBe('false');
    expect(toggle.textContent).toBe('Steps & FAQ');
    expect(backdrop.inert).toBe(true);
    expect(calculator.inert).toBe(false);
    expect(toggle.focused).toBe(true);
});

test('FAQ sits under the calculator normally and moves into the landscape drawer without losing its state', () => {
    const { context, elements, initialize, resize } = createHelp(jest.fn());
    initialize();
    const help = elements.get('help-section');
    const calculatorPanel = elements.get('calculator-panel');
    const panel = elements.get('support-panel');
    expect(help.parentElement).toBe(calculatorPanel);
    expect(panel.inert).toBe(false);

    context.toggleFAQ();
    resize(true);
    expect(help.parentElement).toBe(panel);
    expect(calculatorPanel.children).not.toContain(help);
    expect(panel.inert).toBe(true);
    expect(elements.get('help-content').style.display).toBe('block');

    context.toggleSupportPanel(true);
    resize(false);
    expect(help.parentElement).toBe(calculatorPanel);
    expect(panel.children).not.toContain(help);
    expect(panel.inert).toBe(false);
    expect(panel.classList.contains('is-open')).toBe(false);
    expect(elements.get('help-content').style.display).toBe('block');
});

test('landscape starts with FAQ in the drawer and moving focused help into a closed drawer focuses its toggle', () => {
    const { context, elements, initialize, resize } = createHelp(jest.fn(), true);
    initialize();
    const help = elements.get('help-section');
    const panel = elements.get('support-panel');
    expect(help.parentElement).toBe(panel);
    expect(panel.inert).toBe(true);

    resize(false);
    const faqButton = context.document.getElementById('faq-btn');
    help.appendChild(faqButton);
    context.document.activeElement = faqButton;
    resize(false);
    expect(faqButton.focused).not.toBe(true);
    resize(true);
    expect(elements.get('support-toggle').focused).toBe(true);
});

test('FAQ is lazy, shares in-flight requests, and renders the latest selected category', async () => {
    let finish;
    const fetch = jest.fn(() => new Promise(resolve => { finish = resolve; }));
    const { context, elements } = createHelp(fetch);
    expect(fetch).not.toHaveBeenCalled();
    const first = context.showCategory('tvm');
    const second = context.showCategory('math');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith('./src/faq-data.json');
    finish({ ok: true, json: async () => data });
    await Promise.all([first, second]);
    expect(elements.get('category-title').textContent).toBe('Math');
    expect(elements.get('example-buttons').children.map(button => button.textContent)).toEqual(['Addition']);
    await context.showCategory('tvm');
    expect(fetch).toHaveBeenCalledTimes(1);
});

test('failed FAQ requests show a retry control and can recover', async () => {
    const fetch = jest.fn()
        .mockResolvedValueOnce({ ok: false, status: 503 })
        .mockResolvedValueOnce({ ok: true, json: async () => data });
    const { context, elements } = createHelp(fetch);
    await context.showCategory('tvm');
    expect(elements.get('category-title').textContent).toMatch(/Unable to load/);
    const retry = elements.get('example-buttons').children[0];
    expect(retry.textContent).toBe('Retry');
    await retry.onclick();
    expect(elements.get('category-title').textContent).toBe('Time Value of Money');
    expect(fetch).toHaveBeenCalledTimes(2);
});

test('repeated clicks on the same loading category do not duplicate examples', async () => {
    let finish;
    const fetch = jest.fn(() => new Promise(resolve => { finish = resolve; }));
    const { context, elements } = createHelp(fetch);
    const first = context.showCategory('tvm');
    const second = context.showCategory('tvm');
    finish({ ok: true, json: async () => data });
    await Promise.all([first, second]);
    expect(elements.get('example-buttons').children.map(button => button.textContent)).toEqual(['Loan payment']);
});

test('returning to categories while loading does not reopen the example list', async () => {
    let finish;
    const { context, elements } = createHelp(() => new Promise(resolve => { finish = resolve; }));
    const loading = context.showCategory('tvm');
    context.showCategoryMenu();
    finish({ ok: true, json: async () => data });
    await loading;
    expect(elements.get('help-example-list').style.display).toBe('none');
    expect(elements.get('example-buttons').children).toHaveLength(0);
});
