const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('production build fingerprints references and precaches only existing runtime files', () => {
    const root = path.join(__dirname, '..');
    execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: root });
    const dist = path.join(root, 'dist');
    const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
    const worker = fs.readFileSync(path.join(dist, 'service-worker.js'), 'utf8');
    const context = vm.createContext({ self: { addEventListener() {} } });
    vm.runInContext(`${worker}\nthis.precache = urlsToCache;`, context);
    for (const url of context.precache) {
        expect(fs.existsSync(path.join(dist, url === './' ? 'index.html' : url))).toBe(true);
    }
    for (const [, url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
        if (!url.startsWith('https://')) expect(fs.existsSync(path.join(dist, url))).toBe(true);
    }
    expect(html).toMatch(/defer src="calculator\.[0-9a-f]{16}\.js"/);
    expect(html).toMatch(/defer src="calculator-engine\.[0-9a-f]{16}\.js"/);
    expect(html.indexOf('calculator-engine.')).toBeLessThan(html.indexOf('calculator.', 20));
    expect(html).not.toMatch(/\?v=/);
    expect(fs.existsSync(path.join(dist, 'package.json'))).toBe(false);
    const helpFile = fs.readdirSync(dist).find(name => /^help\..*\.js$/.test(name));
    const faq = fs.readFileSync(path.join(dist, helpFile), 'utf8').match(/\.\/(faq-data\.[0-9a-f]{16}\.json)/);
    expect(faq).not.toBeNull();
    expect(fs.existsSync(path.join(dist, faq[1]))).toBe(true);
    expect(context.precache).toContain(`./${faq[1]}`);
    execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: root });
    expect(fs.readFileSync(path.join(dist, 'service-worker.js'), 'utf8')).toBe(worker);
}, 30000);
