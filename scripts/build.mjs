import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { transform } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = path.join(root, 'dist');
const hash = content => createHash('sha256').update(content).digest('hex').slice(0, 16);
const read = file => readFile(path.join(root, file));
const files = new Map();
const replacements = new Map();

// Keep classic-script global names so existing inline classroom controls still work.
for (const file of [
  'src/faq-data.json', 'src/styles.css', 'src/calculator-engine.js', 'src/calculator.js', 'src/help.js',
  'Assets/AmyCalc_HP_12c_Background.png', 'Assets/college-logo.svg',
  'Assets/icon-192.png', 'Assets/icon-512.png'
]) {
  let content = await read(file);
  if (file === 'src/help.js') {
    content = Buffer.from(content.toString().replace('./src/faq-data.json', `./${replacements.get('src/faq-data.json')}`));
  }
  if (file.endsWith('.js') || file.endsWith('.css')) {
    const result = await transform(content.toString(), {
      loader: file.endsWith('.css') ? 'css' : 'js',
      minifyWhitespace: true,
      minifySyntax: true,
      minifyIdentifiers: false,
      target: ['es2022'],
      legalComments: 'none'
    });
    content = Buffer.from(result.code);
  }
  // Preserve deployed asset paths while keeping source files under src/.
  const outputFile = file.startsWith('src/') ? file.slice('src/'.length) : file;
  const extension = path.extname(outputFile);
  const name = `${outputFile.slice(0, -extension.length)}.${hash(content)}${extension}`;
  replacements.set(file, name);
  files.set(name, content);
}

const replacePaths = text => {
  for (const [original, replacement] of replacements) text = text.replaceAll(original, replacement);
  return text;
};
files.set('index.html', Buffer.from(replacePaths((await read('index.html')).toString())));
files.set('manifest.json', Buffer.from(replacePaths((await read('manifest.json')).toString())));
const revision = hash(Buffer.concat([...files.values()]));
const precache = ['./', ...[...files.keys()].map(file => `./${file}`)];
const worker = (await read('service-worker.js')).toString()
  .replace("'hp12c-calculator-dev'", JSON.stringify(`hp12c-calculator-${revision}`))
  .replace(/const urlsToCache = \[[\s\S]*?\];/, `const urlsToCache = ${JSON.stringify(precache)};`);
files.set('service-worker.js', Buffer.from(worker));

await rm(dist, { recursive: true, force: true });
for (const [file, content] of files) {
  const destination = path.join(dist, file);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, content);
}
console.log(`Built ${files.size} production files (revision ${revision}) in dist.`);
