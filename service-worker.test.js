const fs = require('node:fs');
const vm = require('node:vm');

function worker(overrides = {}) {
    const events = {};
    const cache = { addAll: jest.fn().mockResolvedValue(undefined), match: jest.fn() };
    const caches = {
        open: jest.fn().mockResolvedValue(cache),
        keys: jest.fn().mockResolvedValue(['unrelated-app', 'hp12c-calculator-v6', 'hp12c-calculator-dev']),
        delete: jest.fn().mockResolvedValue(true)
    };
    const context = vm.createContext({
        URL, caches,
        fetch: jest.fn().mockResolvedValue({ source: 'network' }),
        self: {
            location: { origin: 'https://calculator.example' },
            clients: { claim: jest.fn().mockResolvedValue(undefined) },
            addEventListener: (name, handler) => { events[name] = handler; }
        },
        ...overrides
    });
    vm.runInContext(fs.readFileSync(require.resolve('./service-worker.js'), 'utf8'), context);
    return { events, context, cache, caches };
}

test('installation rejects when a required precache resource fails', async () => {
    const { events, cache } = worker();
    cache.addAll.mockRejectedValue(new Error('Missing release asset'));
    let installed;
    events.install({ waitUntil: promise => { installed = promise; } });
    await expect(installed).rejects.toThrow('Missing release asset');
});

test('online requests prefer the network over stale cache', async () => {
    const { events, cache } = worker();
    let response;
    events.fetch({
        request: { method: 'GET', url: 'https://calculator.example/index.html' },
        respondWith: promise => { response = promise; }
    });
    await expect(response).resolves.toEqual({ source: 'network' });
    expect(cache.match).not.toHaveBeenCalled();
});

test('offline requests recover from the active release cache', async () => {
    const { events, cache } = worker({ fetch: jest.fn().mockRejectedValue(new Error('Offline')) });
    cache.match.mockResolvedValue({ source: 'cache' });
    let response;
    events.fetch({
        request: { method: 'GET', url: 'https://calculator.example/help.js' },
        respondWith: promise => { response = promise; }
    });
    await expect(response).resolves.toEqual({ source: 'cache' });
});

test('external requests and writes are not intercepted', () => {
    const { events } = worker();
    const respondWith = jest.fn();
    events.fetch({ request: { method: 'GET', url: 'https://fonts.example/font' }, respondWith });
    events.fetch({ request: { method: 'POST', url: 'https://calculator.example/' }, respondWith });
    expect(respondWith).not.toHaveBeenCalled();
});

test('activation deletes only old calculator caches', async () => {
    const { events, caches } = worker();
    let activated;
    events.activate({ waitUntil: promise => { activated = promise; } });
    await activated;
    expect(caches.delete.mock.calls).toEqual([['hp12c-calculator-v6']]);
});
