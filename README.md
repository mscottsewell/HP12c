# AmyCalc HP12c

A classroom HP12c simulator with illuminated keys, recorded keystrokes, financial
registers, and practice examples. The calculator layout and financial behavior
are preserved from [mscottsewell/HP12c](https://github.com/mscottsewell/HP12c),
imported at commit `590e39b`.

## Development

Use Node.js 22 or later:

```powershell
npm ci
npm start
```

Open http://localhost:8080. Use a web server rather than opening the HTML as a
file: practice examples and offline installation require HTTP.

```powershell
npm test -- --runInBand
npm run build
```

The build writes only the runtime files to `dist`, minifies JavaScript and CSS,
and fingerprints scripts, styles, examples, and images. Source files, tests,
editable artwork, and development dependencies are not part of the public site.
Classic-script global function names remain available to the existing controls;
there is no framework migration.

## Calculator and classroom features

- RPN stack operations, scientific notation, LASTx, and 20 memory registers.
- TVM, cash flows, NPV/IRR, bonds, amortization, and depreciation.
- Statistics, regression, percentages, and date arithmetic.
- Calculation steps, shifted-key highlighting, register visibility, and FAQ examples.
- FAQ sits below the calculator in the regular layout; landscape phones keep
  steps and FAQ together in the side drawer.
- AmyCalc's workbench colors and bell-tower identity frame the original HP-12C
  artwork, including its orange and blue shift functions.
- Persistent decimal precision, installable PWA, and offline runtime assets after
  a successful service worker installation.

For example, press `2`, `ENTER`, `3`, `+` to obtain `5`. Press `f` followed by a
digit to set decimal precision, and `g` followed by `ENTER` to recall LASTx.
See [FUNCTIONS.md](FUNCTIONS.md) for the function reference and
[KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) for simulator limitations.

## Source files

| File | Purpose |
| --- | --- |
| `calculator-engine.js` | DOM-free calculator state machine, command registry, and financial implementation |
| `calculator.js` | Browser adapter for keystrokes, settings, display, and calculation history |
| `help.js`, `faq-data.json` | FAQ UI and editable practice content |
| `index.html`, `styles.css`, `Assets` | Existing layout, appearance, and artwork |
| `service-worker.js`, `manifest.json` | Offline behavior and installation metadata |
| `scripts/build.mjs` | Reproducible static production build |
| `vercel.json` | Production output and HTTP caching configuration |

## Vercel deployment

Create a **new** project named `amycalc-hp12c` in the `PFPSuccess` team
(`pfps-uccess`). The existing `amycalc` project and original GitHub Pages site
are separate and should not be replaced.

```powershell
npx vercel link --yes --project amycalc-hp12c --scope pfps-uccess
npx vercel deploy --prod --scope pfps-uccess
```

`vercel.json` selects `npm run build` and `dist`; no environment variables or
backend services are required. Git integration can be configured once the
modernized source is merged into the intended production branch. Until then,
deploy explicitly from this worktree rather than linking production to the
README-only `main` branch.

HTML, the manifest, and the service worker revalidate; fingerprinted runtime
assets have long-lived immutable HTTP caches. The service worker precaches the
complete release atomically, prefers the network, and uses that release's cache
when offline. A new worker waits for existing tabs to close before activating;
it only removes old AmyCalc caches, not other applications' caches.
Externally hosted Google Fonts are not guaranteed offline.

## Modernization notes

Scripts are deferred instead of blocking HTML parsing. The production calculator
uses one pure engine for all commands and a separate browser adapter for display,
history, storage, and DOM updates. Unsupported commands are reported explicitly,
and iterative financial solvers report non-convergence instead of returning a
success-shaped guess. FAQ data is loaded once
on demand, concurrent requests share a promise, and failures show a retry
control. Browser storage failures are logged without preventing calculator use;
invalid saved precision cannot crash startup. Browser zoom, visible keyboard
focus, screen-reader key labels, a live display, keyboard-operable example
expansion, and reduced-motion preferences are supported.

No framework migration is required. The engine can be constructed and tested
without browser globals, while the visible calculator remains a static PWA.

## Disclaimer

This is an educational simulator, not an official HP product. Verify important
financial results independently.
