// Turns a name into a printable snap-in nameplate.
//
// Part coordinates (mm): the engraved face lies on the bed at z = 0 and the
// clips point up (+z), so the exported STL loads ready to print. Because the
// face points down, the lettering is mirrored in x.
import { createGlyphs, TIGHT, ASCENDER } from "./glyphs.js";
import { createShapes } from "./shapes.js";

/** The hex pattern the clips fit into. */
export const HEX = {
  pitch: 12, // centre to centre along the row
  flats: 10.392, // opening, flat to flat
  wallDepth: 13, // depth of the centre row's walls
  rowOffset: 10.5, // centre row to the next row
  windowLength: 222,
  windowHeight: 40.18,
};

export const PLATE = {
  thickness: 3,
  engraveDepth: 1,
  sideMargin: 5.5,
  verticalMargin: 4.42,
  minLength: 44,
  maxLength: 210,
  minHeight: 22,
  corner: 5,
  chamfer: 0.6,
};

/** Clearance per side between a clip arm and the hex wall. */
export const FITS = { tight: 0.08, standard: 0.15, loose: 0.25 };

export const MAX_CHARS = 18;
/** Letters may shrink this far to fit; below it, walls get too thin to print. */
export const MIN_SCALE = 0.75;

const CLIP = { thickness: 1.6, width: 5, catch: 0.6 };
const LETTER_GAP = 1.75;
const TIGHT_GAP = 1.2;
const WORD_SPACE = 5.5;

const SUPPORTED =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_+=.,:'!?/#&()";
export const SYMBOLS = SUPPORTED.slice(62);
const supported = new Set(SUPPORTED);

/** Swap typographic characters for ones we can engrave, and tidy spaces. */
export function normalizeText(raw) {
  return raw
    .replace(/[‘’ʼ`]/g, "'")
    .replace(/[‐-―−]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/** Characters in the text that have no glyph, each listed once. */
export function unsupportedChars(text) {
  return [...new Set([...text].filter((c) => c !== " " && !supported.has(c)))];
}

/** Which hexes (counted from the centre) take clips and which take locators. */
export function clipLayout(length) {
  const last = Math.floor((length / 2 - HEX.flats / 2 - 1.5) / HEX.pitch);
  const inner = Math.floor(last / 2);
  const mirror = (n) => (n === 0 ? [0] : [-n, n]);
  const clips = [...mirror(last), ...(last >= 4 ? mirror(inner) : [])];
  const locators = [0, ...(last >= 3 ? mirror(last - 1) : [])];
  return { clips: clips.sort((a, b) => a - b), locators: locators.sort((a, b) => a - b) };
}

export function createNameplateBuilder(wasm) {
  const { CrossSection, Manifold } = wasm;
  const { poly, rr } = createShapes(wasm);
  const glyphs = createGlyphs(wasm);

  /** Lay text out on a baseline at y = 0, starting at x = 0, at full size. */
  function layoutText(text) {
    const parts = [];
    let x = 0;
    let right = 0;
    for (const ch of text) {
      if (ch === " ") {
        x += WORD_SPACE;
        continue;
      }
      const glyph = glyphs[ch]();
      right = x + glyph.bounds().max[0];
      parts.push(glyph.translate([x, 0]));
      x = right + (TIGHT.has(ch) ? TIGHT_GAP : LETTER_GAP);
    }
    const shape = CrossSection.union(parts);
    return { shape, width: right, bottom: Math.min(0, shape.bounds().min[1]) };
  }

  /**
   * Check text and work out sizes. Returns { ok, error?, text, scale, length,
   * height, shape }; `error` is written for the person typing.
   */
  function plan(raw) {
    const text = normalizeText(raw);
    const count = [...text].length;
    if (!count) return { ok: false, text, error: "Type a name to make a nameplate." };
    const bad = unsupportedChars(text);
    if (bad.length) {
      return {
        ok: false, text,
        error: `Can't engrave ${bad.join(" ")}. Use A–Z, a–z, 0–9, spaces and ${SYMBOLS.split("").join(" ")}`,
      };
    }
    if (count > MAX_CHARS) {
      return { ok: false, text, error: `That's ${count} characters. The limit is ${MAX_CHARS}.` };
    }
    const { shape, width, bottom } = layoutText(text);
    const room = PLATE.maxLength - 2 * PLATE.sideMargin;
    const scale = Math.min(1, room / width);
    if (scale < MIN_SCALE) {
      const over = Math.ceil((1 - (room / MIN_SCALE) / width) * 100);
      return {
        ok: false, text,
        error: `Too wide to print clearly, by about ${over}%. Remove a letter or swap wide ones like M and W for lower case.`,
      };
    }
    const length = Math.max(PLATE.minLength, width * scale + 2 * PLATE.sideMargin);
    const height = Math.max(PLATE.minHeight, (ASCENDER - bottom) * scale + 2 * PLATE.verticalMargin);
    const centred = shape
      .translate([-width / 2, -(ASCENDER + bottom) / 2])
      .scale(scale);
    return { ok: true, text, scale, length, height, shape: centred };
  }

  const slab = (shape, z0, z1) => shape.extrude(z1 - z0).translate([0, 0, z0]);
  const roundedBox = (l, h, rad) => rr(l, h, [rad, rad, rad, rad], -l / 2, -h / 2);

  function plateBody(l, h, rad) {
    const c = PLATE.chamfer;
    return Manifold.hull([
      slab(roundedBox(l - 2 * c, h - 2 * c, rad - c), 0, 0.5),
      slab(roundedBox(l, h, rad), c, PLATE.thickness),
    ]);
  }

  /** Two springy arms that hook behind the walls of one hex. */
  function clip(cx, clearance) {
    const face = HEX.flats / 2 - clearance;
    const barb = face + clearance + CLIP.catch;
    const back = face - CLIP.thickness;
    const base = PLATE.thickness;
    const top = base + HEX.wallDepth;
    const profile = [
      [back - 1, base - 0.5], [face, base - 0.5],
      [face, top - 0.05 - clearance], // ramp meets the wall edge with a hair of preload
      [barb, top - 0.05 + CLIP.catch], [barb, top + 0.9],
      [face - 0.5, top + 2.6], [back, top + 2.6],
      [back, base + 1], [back - 1, base],
    ];
    const arm = poly(...profile);
    return Manifold.union(
      [arm, arm.mirror([1, 0])].map((side) =>
        side.extrude(CLIP.width).rotate([90, 0, 0]).translate([cx, CLIP.width / 2, 0])),
    );
  }

  const hexagon = (inset) => {
    const radius = HEX.pitch / 2 - inset / Math.cos(Math.PI / 6);
    return poly(...Array.from({ length: 6 }, (_, i) => {
      const a = Math.PI / 6 + (i * Math.PI) / 3;
      return [radius * Math.cos(a), radius * Math.sin(a)];
    }));
  };

  /** Shallow hex bump that keeps the plate centred and square. */
  function locator(cx) {
    const z = PLATE.thickness;
    return Manifold.union([
      slab(hexagon(0.2), z - 0.5, z + 2.5),
      slab(hexagon(0.7), z + 2.4, z + 3),
    ]).translate([cx, 0, 0]);
  }

  function buildPlate(p, { border = true, fit = "standard" } = {}) {
    const { length, height } = p;
    let engraving = p.shape;
    if (border) {
      const line = (inset) => roundedBox(length - 2 * inset, height - 2 * inset, PLATE.corner - inset);
      engraving = engraving.add(line(1.9).subtract(line(3.2)));
    }
    const { clips, locators } = clipLayout(length);
    return Manifold.union([
      plateBody(length, height, PLATE.corner)
        .subtract(slab(engraving.mirror([1, 0]), -1, PLATE.engraveDepth)),
      ...clips.map((n) => clip(n * HEX.pitch, FITS[fit])),
      ...locators.map((n) => locator(n * HEX.pitch)),
    ]).simplify(0.0005);
  }

  /** A 16 mm square with a single clip, for checking the fit cheaply. */
  function buildTestClip({ fit = "standard" } = {}) {
    return Manifold.union([plateBody(16, 16, 2), clip(0, FITS[fit])]).simplify(0.0005);
  }

  /** Simplified hex panel used as a stand-in for the rack part in the preview. */
  function buildPanel() {
    const holes = [];
    for (let row = -2; row <= 2; row++) {
      for (let n = -10; n <= 10; n++) {
        holes.push(hexagon(0).translate([(n + (row % 2 ? 0.5 : 0)) * HEX.pitch, row * HEX.rowOffset]));
      }
    }
    const { windowLength: wl, windowHeight: wh } = HEX;
    const open = CrossSection.union(holes).intersect(roundedBox(wl, wh, 0));
    const ridge = Manifold.hull([
      slab(roundedBox(wl + 24, 18.2, 0), 0, 9),
      slab(roundedBox(wl + 24, 12, 0), 0, HEX.wallDepth),
    ]);
    return Manifold.union([slab(roundedBox(282, 48, 3), 0, 3), ridge])
      .subtract(slab(open, -1, 20))
      .translate([0, 0, PLATE.thickness]);
  }

  return { plan, buildPlate, buildTestClip, buildPanel, layoutText };
}

/** Flatten a Manifold to triangle corners: 9 floats per triangle. */
export function toTriangles(solid) {
  const { vertProperties, triVerts, numProp } = solid.getMesh();
  const out = new Float32Array(triVerts.length * 3);
  triVerts.forEach((v, i) => {
    for (let k = 0; k < 3; k++) out[i * 3 + k] = vertProperties[v * numProp + k];
  });
  return out;
}
