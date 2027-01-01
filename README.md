# Label Printer

A web page to design and print labels on the Fichero Bluetooth label printer sold by Action (a rebranded AiYin D11s), without the official app. The interface is in English and French.

**Open it: https://sorylokan.github.io/Label-Printer/**

No account, no ads, no tracking. Labels stay in your browser, and you can save them to a file.

## Use

1. Open the page in Chrome or Edge, on Android or a computer. Firefox, Safari and iPhone browsers don't support Web Bluetooth.
2. Turn the printer on and close the official app.
3. Tap the Bluetooth button and pick the printer.
4. Pick your roll in the "Roll" tab, or add it with its size and color. The first time, set its alignment there too ("Print settings").
5. Design the label, then print.

On Android, Chrome's menu can install the page as an app. It still needs a connection to open.

Clearing the browser's data deletes the labels: save them to a file now and then ("Back up all").

## Location and internet

- **Location**: the page never asks for your position and never reads it. Android 11 and older require the location permission to search for any Bluetooth device, so Chrome may ask for it. Android 12 and newer ask for "Nearby devices" instead.
- **Internet**: it's a web page, so it needs a connection to open and to load its fonts (from jsDelivr). The 216 built-in icons are already in the page. Once it's open, you can keep designing and printing offline.
- **Online icon search**: only if you tap "Search for more icons online". The word you typed is sent to [Iconify](https://iconify.design), nothing else. The icon you pick is copied into the label, so it stays there offline.
- GitHub and jsDelivr see a visit, as with any website, but never your labels.

## Features

- Text, QR codes, icons, images, frames and lines
- 216 built-in icons, and many more through an online search. Two-tone icons print their light part as a dot pattern
- 14 fonts, and text that grows to fill its box
- 8 line styles: solid, dashed, dotted, dash-dot, double, wave, zigzag, square
- Rotation and mirroring (except QR codes, which stay upright so phones can read them)
- Layers, locking, undo and redo
- Rolls: each one keeps its size, color and alignment, and the page asks you to swap when a label needs another one
- Numbered series: put `#` in a text or QR code, set start, end, step and digits
- Print queue: different labels, copies and series in one go, grouped by roll; if the printer stops, it resumes where it left off
- Alignment correction with a test cross
- Dark theme, with a light option
- The preview shows the dots sent to the printer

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
- Online icon search: [Iconify](https://iconify.design). Only icon sets with a free license are shown, with their author and license listed under the results
- Code written with the help of Claude

Personal project, not affiliated with Action, Fichero or AiYin.
