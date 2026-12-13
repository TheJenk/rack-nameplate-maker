# Rack Nameplate Maker

Type a name, spin the 3D preview, and download a nameplate STL that snaps into the
hex vents on a 3D-printed mini rack.

![The nameplate maker showing a yellow "Home Lab" plate](docs/preview.png)

Everything runs in the browser. Names are never uploaded.

## What it fits

The clips are made for the Lab Rax **ventilated horizontal edge**, or any panel with the same vents:

| Vent | Size |
| --- | --- |
| Hex opening, flat to flat | 10.4 mm, points up and down |
| Spacing along the row | 12 mm |
| Center row wall depth | 13 mm |
| Open area | at least 222 × 40 mm for the longest names |

The clips stick out 2.6 mm behind the center row.

## Limits

- Up to 18 characters: `A–Z a–z 0–9`, spaces and `- _ + = . , : ' ! ? / # & ( )`
- The plate grows with the name, from 44 mm to 210 mm long. Past that, letters shrink to fit,
  down to 75%. Names too wide even then are refused, because the walls between letters get too thin to print.
- Plates are 26 mm tall, or about 30 mm when the name has letters like g, j, p, q or y.

## Printing

1. Print the STL as it loads: lettering on the bed, clips up, no supports.
2. Use 3 or 4 walls so the clip arms are solid. PETG flexes best; PLA works if you press gently.
3. Press over each pair of clips until it clicks. To remove the plate, squeeze each pair from behind and push.

Printers vary, so the page has **Tight**, **Standard** and **Loose** clip fits (0.08, 0.15 and 0.25 mm
clearance per side) and a small test clip to try first. Standard has been printed and fitted; the
other two have only been checked in the 3D model.

## Run it yourself

Needs Node 22 or newer.

```sh
npm install
npm run dev       # local site
npm test          # checks the geometry: watertight, one piece, seats and hooks
npm run build     # static site in dist/
```

Pushes to `main` are tested and published by GitHub Actions. In the repository settings, set
**Pages → Source** to **GitHub Actions** once.

## How it works

| File | Job |
| --- | --- |
| `src/glyphs.js` | The alphabet, drawn from code on a 2.9 mm stroke |
| `src/nameplate.js` | Text layout, limits, plate, clips and the preview's stand-in rack panel |
| `src/stl.js` | Binary STL export |
| `src/worker.js`, `src/geometry-client.js` | Run the geometry off the main thread |
| `src/viewer.js` | 3D preview |
| `src/main.js` | The page |

To fit a different hex pattern, change `HEX` in `src/nameplate.js`. To add a character, add it to
`src/glyphs.js` and to `SUPPORTED` in `src/nameplate.js`, then run
`npm run specimen -- specimen.svg` to see the whole alphabet.

Built with [manifold-3d](https://github.com/elalish/manifold) (Apache 2.0) and
[three.js](https://threejs.org) (MIT).

## Credits

[Lab Rax](https://the-diy-life.com/introducing-lab-rax-a-3d-printable-modular-10-rack-system/) is a
modular 10-inch rack by Michael Klements. This is an unofficial add-on, not affiliated with that
project, and contains none of its files.

## License

[MIT](LICENSE). Nameplates you make are yours.
