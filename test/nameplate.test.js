import test from "node:test";
import assert from "node:assert/strict";
import Module from "manifold-3d";
import {
  createNameplateBuilder, toTriangles, clipLayout, normalizeText, unsupportedChars,
  FITS, HEX, MAX_CHARS, MIN_SCALE, PLATE, SYMBOLS,
} from "../src/nameplate.js";
import { createGlyphs } from "../src/glyphs.js";
import { trianglesToStl, stlFileName } from "../src/stl.js";

const wasm = await Module();
wasm.setup();
const builder = createNameplateBuilder(wasm);

/** Read an STL back and confirm every edge is shared by exactly two triangles. */
function checkStl(buffer) {
  const view = new DataView(buffer);
  const count = view.getUint32(80, true);
  assert.equal(buffer.byteLength, 84 + count * 50);
  const edges = new Map();
  const max = [0, 0, 0];
  let lowest = Infinity;
  for (let t = 0; t < count; t++) {
    const v = [0, 1, 2].map((c) => {
      const p = [0, 1, 2].map((k) => view.getFloat32(84 + t * 50 + 12 + c * 12 + k * 4, true));
      p.forEach((n, k) => { assert.ok(Number.isFinite(n)); max[k] = Math.max(max[k], n); });
      lowest = Math.min(lowest, p[2]);
      return p.join();
    });
    for (let i = 0; i < 3; i++) {
      const a = v[i], b = v[(i + 1) % 3];
      assert.notEqual(a, b, "degenerate triangle");
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      const e = edges.get(key) ?? [0, 0];
      e[a < b ? 0 : 1]++;
      edges.set(key, e);
    }
  }
  const bad = [...edges.values()].filter(([f, b]) => f !== 1 || b !== 1).length;
  assert.equal(bad, 0, `${bad} edges are not watertight`);
  assert.equal(lowest, 0);
  return max;
}

const names = [
  "Mr-Protocol", "Jenx Lab", "I", "gypsy jq", "R&D #1 (ok)?", "0123456789", "MMMMMMMM",
  "the quick brown", "ABCDEFGHIJKL", "stuvwxyz.,:'!/", "fjord_=+", "iiiiiiiiiiiiiiiiii",
];

for (const name of names) {
  for (const fit of Object.keys(FITS)) {
    test(`"${name}" (${fit}) is one watertight solid that fits`, () => {
      const p = builder.plan(name);
      assert.ok(p.ok, p.error);
      const solid = builder.buildPlate(p, { fit });
      assert.equal(solid.decompose().length, 1);
      const [x, y, z] = checkStl(trianglesToStl(toTriangles(solid)));
      assert.ok(Math.abs(x - p.length) < 0.01 && x <= PLATE.maxLength + 0.01);
      assert.ok(Math.abs(y - p.height) < 0.01 && y < HEX.windowHeight);
      assert.ok(Math.abs(z - 18.6) < 0.01);

      const panel = builder.buildPanel();
      const overlap = (dz) => solid.translate([0, 0, -dz]).intersect(panel).volume();
      assert.ok(overlap(0) < 0.2, `seated overlap ${overlap(0)}`);
      assert.ok(overlap(0.6) > 2, "hooks should catch when pulled out");
    });
  }
}

test("engraving leaves solid material behind every letter", () => {
  const p = builder.plan("Mr-Protocol");
  const solid = builder.buildPlate(p);
  assert.ok(solid.slice(0.5).area() < solid.slice(1.5).area() - 500);
  assert.ok(Math.abs(solid.slice(1.5).area() - solid.slice(2.2).area()) < 0.5);
});

test("lettering and border do not run into each other", () => {
  for (const name of names) {
    const p = builder.plan(name);
    const b = p.shape.bounds();
    const inner = 3.2 + 0.8;
    assert.ok(b.max[0] <= p.length / 2 - inner && b.min[0] >= -p.length / 2 + inner, name);
    assert.ok(b.max[1] <= p.height / 2 - inner && b.min[1] >= -p.height / 2 + inner, name);
  }
});

test("clip positions match the plates that were printed and fitted", () => {
  assert.deepEqual(clipLayout(154.8), { clips: [-5, -2, 2, 5], locators: [-4, 0, 4] });
  assert.deepEqual(clipLayout(121.9), { clips: [-4, -2, 2, 4], locators: [-3, 0, 3] });
});

test("clips and locators never share a hex and stay under the plate", () => {
  for (let l = PLATE.minLength; l <= PLATE.maxLength; l += 1) {
    const { clips, locators } = clipLayout(l);
    assert.ok(clips.length >= 2);
    assert.equal(new Set([...clips, ...locators]).size, clips.length + locators.length, `length ${l}`);
    assert.ok(Math.max(...clips) * HEX.pitch + HEX.flats / 2 < l / 2);
  }
});

test("limits", () => {
  assert.equal(builder.plan("   ").ok, false);
  assert.match(builder.plan("a".repeat(MAX_CHARS + 1)).error, /limit is 18/);
  assert.match(builder.plan("W".repeat(MAX_CHARS)).error, /Too wide/);
  assert.match(builder.plan("Café 🚀").error, /é 🚀/);
  const long = builder.plan("ABCDEFGHIJKLMN");
  assert.ok(long.ok && long.scale < 1 && long.scale >= MIN_SCALE);
});

test("text clean-up", () => {
  assert.equal(normalizeText("  Sam’s   Lab – 2 "), "Sam's Lab - 2");
  assert.deepEqual(unsupportedChars("é a é"), ["é"]);
  assert.equal(stlFileName("Mr. Protocol"), "mr-protocol-nameplate.stl");
  assert.equal(stlFileName("&&"), "nameplate.stl");
});

test("every advertised character has a glyph that starts at x = 0", () => {
  const glyphs = createGlyphs(wasm);
  const listed = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789" + SYMBOLS;
  assert.deepEqual([...listed].sort(), Object.keys(glyphs).sort());
  for (const ch of listed) {
    const b = glyphs[ch]().bounds();
    assert.ok(Math.abs(b.min[0]) < 0.02, `${ch} starts at ${b.min[0]}`);
    assert.ok(b.max[1] <= 17.17 && b.min[1] >= -4.31, `${ch} height`);
  }
});

test("test clip is printable", () => {
  for (const fit of Object.keys(FITS)) checkStl(trianglesToStl(toTriangles(builder.buildTestClip({ fit }))));
});
