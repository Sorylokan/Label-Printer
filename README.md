# Label Printer

Design and print labels on the **Fichero** Bluetooth label printer sold by **Action** (a rebranded AiYin **D11s**), straight from your browser. Free, in English and French, without the official app.

### [Open Label Printer](https://sorylokan.github.io/Label-Printer/)

Works in Chrome and Edge, on Android and computers. **Not on iPhone, and not in Firefox or Safari**: they don't support Web Bluetooth.

![The label editor on a computer: a coffee label, the tools below it and the saved labels on the left](docs/computer.png)

## Why

An update of the official app broke all my saved labels and made the prints worse. The printer itself was fine, so I made a page that talks to it directly:

- nothing to install, no account, no ads, no tracking;
- labels stay in your browser, and you can save them to a file;
- what you see is what prints, dot for dot.

<img src="docs/phone.png" width="280" alt="The same editor on a phone, with the label at the top and the tools under the thumb">

## Use

0. Uninstall the Fichero app (optional, but satisfying).
1. Open the page in Chrome or Edge.
2. Turn the printer on. You don't need the official app, but if it's still installed, make sure it's closed, not just in the background: the printer can only be connected to one app at a time.
3. Tap the Bluetooth button and pick the printer.
4. Pick your roll in the "Roll" tab, or add it with its size and color. The first time, set its alignment there too ("Print settings").
   **Don't aim for edge-to-edge printing.** You can print right up to the right end of the label, but the left end, which comes out first, always keeps a blank strip of 1 to 2 mm: the printer starts a little late and can't pull the paper back. No setting in the page removes it, but [there is a trick](#edge-to-edge-printing) for developers. On labels wider than 12 mm, the top and bottom keep a blank strip too, because the print head is 12 mm wide.
5. Design the label, then print.

On Android, Chrome's menu can install the page as an app. It still needs a connection to open.

Clearing the browser's data deletes the labels: save them to a file now and then ("Back up all").

## Location and internet

- **Location**: the page never asks for your position and never reads it. Android 11 and older require the location permission to search for any Bluetooth device, so Chrome may ask for it. Android 12 and newer ask for "Nearby devices" instead.
- **Internet**: it's a web page, so it needs a connection to open and to load its fonts (from jsDelivr). The 216 built-in icons are already in the page. Once it's open, you can keep designing and printing offline.
- **Icons from Iconify**: only if you add one from the "Custom" tab. [Iconify](https://iconify.design) then gets the icon's name, nothing else. The icon is copied into the label, so it stays there offline.
- GitHub and jsDelivr see a visit, as with any website, but never your labels.

## Features

- Text, QR codes, barcodes (Code 128), icons, images, frames and lines
- 216 built-in icons, and any icon from [Iconify](https://icon-sets.iconify.design/): paste its name in the "Custom" tab. Two-tone icons print their light part as a dot pattern
- 14 fonts, and text that grows to fill its box
- 8 line styles: solid, dashed, dotted, dash-dot, double, wave, zigzag, square
- Rotation and mirroring (except QR codes and barcodes, which stay upright so phones can read them)
- Layers, locking, undo and redo
- Rolls: each one keeps its size, color and alignment, and the page asks you to swap when a label needs another one
- Numbered series: put `#` in a text, QR code or barcode, set start, end, step and digits
- Print queue: different labels, copies and series in one go, grouped by roll; if the printer stops, it resumes where it left off
- Alignment correction with a test cross
- Dark theme, with a light option
- The preview shows the dots sent to the printer

## Edge-to-edge printing

The page doesn't do this, but the printer can, along the length of the label. We tested it on a real D11s with 14 × 30 mm labels:

- After each label, the page sends `1D 0C` (next label). The printer then stops 1 to 2 mm past the left edge of the next one, which is where the blank strip comes from.
- Between two labels, send `1B 4A n` (feed `n` dots, 8 dots per mm) instead, so the paper stops right at the edge:
  - after the first label: `n = (pitch - blank) × 8 - rows`
  - after the next ones: `n = pitch × 8 - rows`

  `pitch` is the distance in mm from one left edge to the next, `blank` is the strip on a normal print, and `rows` is the length of the image in dots. Here: 38 mm, 2 mm and 240 rows, so 48, then 64.
- End with `1D 0C`, so the printer lines up on the gap again.

Limits: the first label keeps its blank strip, since nothing was printed before it to place it. We only tried 3 labels in a row, so a longer run may drift. The last half millimeter before `1D 0C` was missing each time.

## Run locally

Plain HTML, CSS and JavaScript, no build step. Serve the folder, e.g. `npx serve .`: Web Bluetooth needs `localhost` or `https`.

- `locales/`: the texts, one file per language
- `src/data/`: icons, label storage
- `src/print/`: rendering to dots, Bluetooth
- `src/ui/`: the page
- `src/lib/`: QR code library

The scripts share their variables, so their order in `index.html` matters.

## Add a language

Copy `locales/en.js`, translate the texts on the right, then add the language to `LANGUES` in `src/i18n.js` and its `<script>` line in `index.html`. `node --test` checks that nothing is missing.

## Credits

- Printer protocol: [0xMH/fichero-printer](https://github.com/0xMH/fichero-printer) (MIT)
- QR codes: qrcode-generator by Kazuhiko Arase (MIT)
- Icons: [Material Design Icons](https://pictogrammers.com) by Pictogrammers (Apache 2.0)
- "Custom" tab: [Iconify](https://iconify.design). Each icon set has its own license, shown on its page
- Code written with the help of Claude

## License

You can use, change and share this project for free, as long as you keep the [license](LICENSE) with it. **You can't sell it**, or sell something that is mostly based on it. Printing labels for your shop is fine.

In legal terms: MIT with the Commons Clause. The QR code library and the icons keep their own licenses.

Personal project, not affiliated with Action, Fichero or AiYin.
