// Draw every glyph to an SVG contact sheet:  node scripts/specimen.mjs out.svg
import { writeFileSync } from "node:fs";
import Module from "manifold-3d";
import { createGlyphs } from "../src/glyphs.js";

const wasm = await Module();
wasm.setup();
const glyphs = createGlyphs(wasm);
const perRow = 13;
let body = "";
Object.keys(glyphs).forEach((ch, i) => {
  const g = glyphs[ch]();
  const b = g.bounds();
  const d = g.toPolygons().map((p) => "M" + p.map(([x, y]) => `${x.toFixed(2)},${(-y).toFixed(2)}`).join("L") + "Z").join("");
  const x = (i % perRow) * 25 + 4;
  const y = Math.floor(i / perRow) * 28 + 21;
  body += `<g transform="translate(${x},${y})"><path d="${d}" fill="#222"/><path d="M-1,0H${b.max[0] + 1}" stroke="#e33" stroke-width=".15"/></g>`;
});
const rows = Math.ceil(Object.keys(glyphs).length / perRow);
writeFileSync(process.argv[2] ?? "specimen.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${perRow * 25 + 4} ${rows * 28}" style="background:#fff">${body}</svg>`);
