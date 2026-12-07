# AmyCalc HP-12C Simulator

A free, web-based **HP-12C financial calculator built for teaching**. Every key you press is written to a **Calculation Steps** list, so students can see exactly what was entered and repeat the same keystrokes on their own physical HP-12C.

**Use it now: [amycalc-hp12c.vercel.app](https://amycalc-hp12c.vercel.app)**, or open the [GitHub Pages site](https://mscottsewell.github.io/HP12c/). It runs in any modern browser on a classroom projector, laptop, tablet, or phone, with nothing to install.

![AmyCalc HP-12C on a classroom screen: a mortgage payment of -1,264.14 with the five recorded keystroke steps, starting with g END, beside the calculator](docs/screenshots/desktop-classroom.png)

> This is the updated version of the original HP12c teaching calculator. It keeps the same classroom ideas, with an AmyCalc look, more faithful HP-12C math, phone layouts, and offline support.

## Features

### A real HP-12C keyboard

- The full HP-12C keyboard, with its gold **f** and blue **g** shifted functions printed on each key.
- **RPN (Reverse Polish Notation)** with the four-level X, Y, Z, T stack, ENTER, x↔y, R↓, and LSTx.
- **Time value of money**: n, i, PV, PMT, FV, BEGIN/END modes, and the 12× and 12÷ shortcuts.
- **Cash flows**: CF₀, CFj, Nj, NPV, and IRR.
- **Loans and investments**: AMORT, INT, bond PRICE and YTM, and SL, SOYD, and DB depreciation.
- **Math, percentages, and statistics**: powers, roots, logs, factorials, %, Δ%, %T, Σ+, mean, standard deviation, weighted mean, and linear estimates.
- **Calendar functions**: DATE and ΔDYS, in either M.DY or D.MY format.
- Error messages (`Error 0`, `Error 5`, and so on) appear as they do on the real calculator.

### Made for the classroom

- **Calculation Steps recorder**: each step shows the keys pressed, what they did (for example, "store or calculate payment"), and the value on the display.
- **Lit-up keys**: keys glow when pressed, and the f or g row lights up after a shift key, so the room can follow along on a projector.
- **Financial registers**: n, i, PV, PMT, and FV are shown under the calculator as soon as you use them.
- **Storage registers**: press `g` `MEM` (the 9 key) to show R0–R9 and R.0–R.9.
- **Display indicators**: f, g, BEGIN, D.MY, and C light up just like the real display.
- **Practice examples**: the **FAQ** button opens 27 worked examples with the problem, the keystrokes, and the answer.

### Why it helps students

- **See and repeat**: students watch the keystrokes, then copy them on their own calculator.
- **Check your work**: compare each recorded step with what you pressed to find a slip.
- **Learn RPN by doing**: the stack and registers make the "invisible" part of the calculator visible.
- **Practice anywhere**: on a phone, between classes, or offline once the page has loaded.

## Quick Start

| You want to… | Do this |
| --- | --- |
| Use it in class or at home | Open [amycalc-hp12c.vercel.app](https://amycalc-hp12c.vercel.app) |
| Keep it like an app | Use your browser's **Install** or **Add to Home Screen** option |
| Use it with no internet | Open the page once while online; it then works offline |
| Run your own copy | See [Development](#development) |

## Using the Simulator

### Your first calculation (RPN)

The HP-12C uses RPN: enter the first number, press **ENTER**, enter the second number, then press the operation.

| Problem | Keystrokes | Display |
| --- | --- | --- |
| 2 + 3 | `2` `ENTER` `3` `+` | `5.00` |
| 12 × 7 | `12` `ENTER` `7` `×` | `84.00` |
| (3 + 4) × 5 | `3` `ENTER` `4` `+` `5` `×` | `35.00` |

The answer stays on the display, so you can keep working with it without pressing ENTER again.

### Gold f and blue g keys

Press `f` (gold) or `g` (blue), then press a key to use the function printed **above** (gold) or **below** (blue) it.

- `f` `CLx` (**REG**) clears all registers. `f` `x↔y` (**FIN**) clears only the financial registers.
- `f` followed by a digit sets the number of decimal places shown. For example, `f` `4` shows four places. The default is 2, and your choice is remembered next time.
- `g` `ENTER` (**LSTx**) brings back the last number before an operation.
- `g` `7` (**BEG**) and `g` `8` (**END**) choose when payments happen.

### Example: a mortgage payment

What is the monthly payment on a $200,000, 30-year loan at 6.5% per year?

| Step | Keystrokes | What it does |
| --- | --- | --- |
| 1 | `f` `CLx` | Clear all registers (f REG) |
| 2 | `g` `8` | Choose END mode: payments at the end of each month, as in a standard mortgage |
| 3 | `360` `n` | 30 years × 12 = 360 monthly payments |
| 4 | `6.5` `g` `i` | Annual rate ÷ 12 (g 12÷) gives the monthly rate |
| 5 | `200000` `PV` | Amount borrowed |
| 6 | `PMT` | Calculate the payment: **-1,264.14** |

Clearing the registers does not change BEGIN/END mode, so step 2 matters. In BEGIN mode (`g` `7`) the same keystrokes give a different payment.

The payment is negative because it is money you pay out. This is the HP-12C **cash-flow sign convention**: money received is positive and money paid is negative.

### Calculation Steps

The **Calculation Steps** panel lists every operation in order:

- **Keys** show exactly what was pressed, including the f or g shift (for example, `g-12÷`).
- **Descriptions** say what the step did in plain words.
- **Values** show the display after the step.

Have students compare the steps on screen with the keys they pressed on their own calculator.

### Practice examples (FAQ)

Press **FAQ** under the calculator, choose a topic, and pick an example. Each one shows the problem, the keystrokes (press **Steps** to reveal them), and the answer, so students can try it first and then check.

![A practice example showing the problem, the keystrokes, and the result, with the same keystrokes in Calculation Steps](docs/screenshots/practice-example.png)

| Topic | Examples |
| --- | --- |
| 💰 Time Value of Money | 8 |
| 🔢 Math Functions | 7 |
| 💯 Percentages | 5 |
| 📊 Statistics | 3 |
| 📈 Investment Analysis (NPV and IRR) | 2 |
| 💡 Tips and Common Errors | 2 |

### On a phone

<table>
  <tr>
    <td width="32%"><img src="docs/screenshots/phone-portrait.png" alt="AmyCalc on a phone held upright, with the financial registers and steps below the calculator"></td>
    <td><img src="docs/screenshots/phone-landscape.png" alt="AmyCalc on a phone held sideways, with large keys and a Steps and FAQ tab on the right"></td>
  </tr>
</table>

- **Upright**: the calculator, registers, FAQ, and steps are stacked so you can scroll through them. A reminder suggests turning the phone for bigger keys.
- **Sideways**: the calculator fills the screen. Tap **Steps & FAQ** on the right edge to slide those panels in, and tap **Close** to hide them.

## Classroom Use

### For instructors

- **Project it**: open the site on the classroom screen. The steps panel and lit keys let everyone follow along.
- **Teach by example**: work a problem live, then point to the recorded steps while students repeat them.
- **Pause and check**: ask students to compare their display with the step values to find where they went wrong.
- **Assign practice**: send students to the FAQ examples for homework or review.

### For students

- **Follow along**: press the same keys on your own HP-12C as they appear in the steps.
- **Practice anywhere**: use your phone when your calculator isn't with you.
- **Check your keystrokes**: if your answer differs, look at the steps to find the difference.
- **Start simple**: try the Math and Percentage examples before Time Value of Money.

### Suggested learning path

1. **RPN basics**: ENTER, the four arithmetic keys, and chaining calculations.
2. **f and g keys**: reaching the gold and blue functions, and setting decimal places.
3. **Percentages**: %, Δ%, and %T.
4. **Time value of money**: n, i, PV, PMT, FV, and the sign convention.
5. **Loans**: amortization with AMORT and INT.
6. **Investments**: NPV and IRR with cash flows.
7. **Statistics**: Σ+, mean, and standard deviation.

## Troubleshooting

| Problem | What to try |
| --- | --- |
| The display shows `Error 5` (or another number) | Press any key to clear it, then check the inputs. For example, TVM values may have the wrong sign. The [function reference](docs/FUNCTIONS.md#display-and-errors) lists every error. |
| An answer has the wrong sign | Money paid out must be negative: use `CHS` to change the sign. |
| An answer is off by a lot | Clear old values first with `f` `CLx` (REG) or `f` `x↔y` (FIN), and check BEGIN/END mode. |
| Too few or too many decimals are shown | Press `f` and a digit (for example `f` `2`). |
| The FAQ examples don't load | Check your connection and press **Retry**. |
| The site looks out of date | Close every AmyCalc tab and open it again to load the newest version. |
| The keys feel too small on a phone | Turn the phone sideways. |

## Accuracy and Limitations

AmyCalc's financial and math results were checked against examples from the official HP-12C manual and against other HP-12C emulators, and the project includes an automated test suite. A few features are not included, most notably **program mode** (PRGM, R/S, GTO). A few edge cases are handled more leniently than on a real calculator. See [KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md) for the details and [FUNCTIONS.md](docs/FUNCTIONS.md) for the complete function reference.

## Development

This is a static site: plain HTML, CSS, and JavaScript, with a small build step. It needs Node.js 22 or later.

```powershell
npm ci
npm start          # http://localhost:8080
npm test           # automated engine and interface tests
npm run build      # production files in dist/
```

Use a web server (`npm start`) rather than opening `index.html` as a file: the practice examples and offline installation need HTTP.

`index.html`, `manifest.json`, and `service-worker.js` stay at the root; the worker's location keeps its scope over the whole site.

| File or folder | Purpose |
| --- | --- |
| [`src/calculator-engine.js`](src/calculator-engine.js) | Calculator logic and financial math, with no browser dependencies |
| [`src/calculator.js`](src/calculator.js) | Connects the engine to the keys, display, registers, and steps |
| [`src/help.js`](src/help.js), [`src/faq-data.json`](src/faq-data.json) | FAQ panel and the editable practice examples |
| [`index.html`](index.html), [`src/styles.css`](src/styles.css), [`Assets/`](Assets/) | Layout, appearance, and artwork |
| [`service-worker.js`](service-worker.js), [`manifest.json`](manifest.json) | Offline support and app installation |
| [`scripts/build.mjs`](scripts/build.mjs) | Production build (minified, fingerprinted files in `dist/`) |
| [`tests/`](tests/) | Automated calculator, interface, build, and offline tests |
| [`docs/`](docs/) | Function reference, known limitations, and README screenshots |

### Adding practice examples

Examples live in `src/faq-data.json`. Each one has a `name`, a `problem`, a list of `steps`, and a `result`. Wrap key names in backticks (for example `` `PMT` ``) so they appear as keys.

### Deployment

The site is hosted on Vercel in the `amycalc-hp12c` project. `vercel.json` runs `npm run build` and publishes `dist/`; no environment variables or servers are needed.

The [GitHub Pages site](https://mscottsewell.github.io/HP12c/) is also updated by [its workflow](.github/workflows/pages.yml), which builds and publishes the same `dist/` output on pushes to `main`.

```powershell
npx vercel link --yes --project amycalc-hp12c --scope pfps-uccess
npx vercel deploy --prod --scope pfps-uccess
```

HTML, the manifest, and the service worker are always revalidated. Fingerprinted assets are cached long term. A new version is used once every open AmyCalc tab has been closed.

## License and Disclaimer

This is an educational simulator for classroom use. It is not an official HP product and is not affiliated with or endorsed by HP Inc. HP and HP-12C are trademarks of HP Inc. Always verify important financial results independently.