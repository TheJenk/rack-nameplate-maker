// The nameplate alphabet, drawn from primitives on a 2.9 mm stroke.
//
// Every glyph is a function returning a 2D CrossSection in millimetres, with the
// baseline at y = 0 and the left edge at x = 0. Squared letters with round
// corners and small "stencil" gaps keep every stroke and wall wide enough to
// print with a 0.4 mm nozzle.

import { createShapes } from "./shapes.js";

export const STROKE = 2.9;
export const X_HEIGHT = 12.06;
export const CAP_HEIGHT = 16;
export const ASCENDER = 17.16;
export const DESCENDER = 4.3;

const S = STROKE;
const XH = X_HEIGHT;
const CAP = CAP_HEIGHT;
const ASC = ASCENDER;
const D = DESCENDER;
const GAP = 1.13; // stencil gap
const R = 4; // outer corner radius
const r = 1.1; // inner corner radius
const T = 2.76; // thinner stroke for letters with three stacked bars

/** Build the glyph table against a loaded manifold-3d module. */
export function createGlyphs(wasm) {
  const { poly, box, union, rr } = createShapes(wasm);

  const all = (q) => [q, q, q, q];
  const ring = (w, h, radii = all(R)) =>
    rr(w, h, radii).subtract(rr(w - 2 * S, h - 2 * S, all(r), S, S));
  const flipX = (g, w) => g.mirror([1, 0]).translate([w, 0]);
  const flipY = (g, h) => g.mirror([0, 1]).translate([0, h]);
  const turn = (g, w, h) => g.rotate(180).translate([w, h]);

  // --- shapes shared by upper and lower case ------------------------------

  /** C-shape open on the right. */
  const cee = (w, h, t = S, left = [R, R]) => {
    const open = h - 2 * t;
    const q = Math.min(r, open * 0.4); // keep the two inner corners from meeting
    const [low, high] = left.map((rad) => Math.min(rad, h * 0.45));
    return rr(w, h, [low, 0, 0, high]).subtract(rr(w + 9, open, [q, 0, 0, q], t, t));
  };

  const ess = (w, h, t) => {
    const half = (h + t) / 2;
    // each half stops short on the middle bar so the other's round corner shows
    const part = cee(w, half, t).subtract(box(w - R, -1, w + 1, t));
    return union(part.translate([0, h - half]), turn(part, w, half));
  };

  const ex = (w, h, t) =>
    union(
      poly([0, 0], [t, 0], [w, h], [w - t, h]),
      poly([w - t, 0], [w, 0], [t, h], [0, h]),
    );

  const vee = (w, h, t) => {
    const foot = t * 0.97;
    const a = (w - foot) / 2; // where the outer edge lands
    const apex = (h * (w / 2 - t)) / a; // keeps inner and outer edges parallel
    return poly([0, h], [a, 0], [w - a, 0], [w, h], [w - t, h], [w / 2, h - apex], [t, h]);
  };

  const zed = (w, h, t, run) =>
    poly([0, t], [0, 0], [w, 0], [w, t], [run, t], [w, h - t], [w, h], [0, h], [0, h - t], [w - run, h - t]);

  /** Two arches (or cups when flipped) on a middle stem. */
  const arches = (w, h, radii, stemTop) => {
    const gap = (w - 3 * S) / 2;
    return rr(w, h, radii)
      .subtract(rr(gap, h, [0, 0, r, r], S, -S))
      .subtract(rr(gap, h, [0, 0, r, r], 2 * S + gap, -S))
      .subtract(box(S + gap - 0.01, -1, 2 * S + gap + 0.01, h - stemTop));
  };

  const chevron = (x, h, reach, t) =>
    poly([x + reach, h], [x + reach + t, h], [x + t, h / 2], [x + reach + t, 0], [x + reach, 0], [x, h / 2]);

  const dot = (x, y) => box(x, y, x + S, y + S);

  // --- lower-case building blocks -----------------------------------------

  const W = 13.36;
  const bowlB = () =>
    rr(W, XH, [R, R, R, 0])
      .subtract(rr(W - 2 * S, XH - 2 * S, [r, r, r, 0], S, S))
      .subtract(box(S - 0.01, XH - S - 0.01, S + GAP, XH + 1));
  const bee = () => union(bowlB(), box(0, R, S, ASC));
  const pee = () => union(flipY(bowlB(), XH), box(0, -D, S, XH - R));
  const arch = (radii) =>
    rr(W, XH, radii).subtract(rr(W - 2 * S, XH, [0, 0, r, 0], S, -S));
  const hook = (w) =>
    // descending stem that turns left under the letter
    rr(w, D + R, [0, R, 0, 0], 0, -D).subtract(box(-1, S - D, w - S, R + 1));
  const a = () => {
    const w = 13.2;
    const inner = rr(w - 2 * T, XH - 2 * T, all(r), T, T);
    const arm = rr(w, XH, [0, R, R, 0])
      .subtract(inner)
      .subtract(box(-1, -1, 6, XH - T - 0.3))
      .subtract(box(-1, XH / 2, S, XH + 1));
    const loop = rr(w - T - GAP, 8, [R, 0, 0, R]).subtract(rr(20, 8 - 2 * T, [r, 0, 0, r], T, T));
    return union(arm, loop);
  };
  const ell = () => rr(6.2, ASC, [R, 0, 0, 0]).subtract(rr(20, 20, [r, 0, 0, 0], S, S));
  const tee = () =>
    union(
      rr(9, CAP, [R, 0, 0, 0]).subtract(rr(20, 20, [r, 0, 0, 0], S, S)),
      box(S + GAP, XH - S, 9, XH),
    );

  // --- capitals -----------------------------------------------------------

  const bowlP = () =>
    union(
      rr(W + 2.6, 10.8, [0, 5.2, R, 1.5], 0, 5.2)
        .subtract(rr(W + 2.6 - 2 * S, 5, [0, 2.4, r, 0], S, 8.1))
        .subtract(box(-1, 5, S + GAP, 8.11)),
      box(0, 0, S, 14),
    );

  const glyphs = {
    // capitals
    A: () =>
      union(
        rr(16, CAP, [0, 0, R, R]).subtract(rr(16 - 2 * S, CAP, [0, 0, r, r], S, -S)),
        box(S + GAP, 4.6, 16 - S + 0.1, 4.6 + S),
      ),
    B: () =>
      rr(15.5, CAP, [0, R, R, 0])
        .subtract(rr(15.5 - 2 * S, 3.65, [0, r, r, 0], S, S))
        .subtract(rr(15.5 - 2 * S, 3.65, [0, r, r, 0], S, 9.45))
        .subtract(box(S, 6, S + GAP, 10))
        .subtract(poly([16, 9.6], [14.2, 8], [16, 6.4])),
    C: () => cee(14.5, CAP),
    D: () =>
      rr(16, CAP, [0, 5.5, 5.5, 0]).subtract(rr(16 - 2 * S, CAP - 2 * S, [0, 2.6, 2.6, 0], S, S)),
    E: () => union(cee(13.5, CAP, S, [1.5, 1.5]), box(S + GAP, 6.55, 12, 6.55 + S)),
    F: () =>
      union(
        rr(13.5, CAP, [0, 0, 0, 1.5]).subtract(box(S, -1, 20, CAP - S)),
        box(S + GAP, 6, 12, 6 + S),
      ),
    G: () =>
      union(
        rr(16, CAP, [R, R, 0, R])
          .subtract(rr(16 - 2 * S, CAP - 2 * S, [r, r, 0, r], S, S))
          .subtract(box(16 - S - 0.1, 8.6, 17, CAP - S)),
        box(8.2, 8.6 - S, 16, 8.6),
      ),
    H: () => union(box(0, 0, S, CAP), box(16 - S, 0, 16, CAP), box(S + GAP, 6.55, 16 - S, 6.55 + S)),
    I: () => box(0, 0, S, CAP),
    J: () =>
      rr(12.4, CAP, [R, R, 0, 0])
        .subtract(rr(12.4 - 2 * S, 30, [r, r, 0, 0], S, S))
        .subtract(box(-1, 5.6, 12.4 - S, 30)),
    K: () => union(box(0, 0, S, CAP), chevron(S + 1, CAP, 6.5, 4)),
    L: () => rr(14.2, CAP, [1.5, 0, 0, 0]).subtract(box(S, S, 20, 20)),
    M: () =>
      poly([0, 0], [0, 16], [3.6, 16], [8.5, 9], [13.4, 16], [17, 16], [17, 0], [14.1, 0], [14.1, 11.95], [8.5, 3.95], [2.9, 11.95], [2.9, 0]),
    N: () =>
      poly([0, 0], [0, 16], [3.2, 16], [13.1, 4.4], [13.1, 16], [16, 16], [16, 0], [12.8, 0], [2.9, 11.6], [2.9, 0]),
    O: () => ring(16, CAP),
    P: () => bowlP(),
    Q: () => union(ring(16, CAP), box(11, 0, 18.2, S)),
    R: () => union(bowlP(), poly([6.2, 5.3], [10.7, 5.3], [16.7, 0], [12.2, 0])),
    S: () => ess(14.5, CAP, S),
    T: () => union(box(0, CAP - S, 15, CAP), box(6.05, 0, 8.95, CAP - 1)),
    U: () => rr(16, CAP, [R, R, 0, 0]).subtract(rr(16 - 2 * S, 30, [r, r, 0, 0], S, S)),
    V: () => vee(16, CAP, 3.2),
    W: () => flipY(arches(20, CAP, [0, 0, R, R], 11.5), CAP),
    X: () => ex(16, CAP, 3.8),
    Y: () =>
      poly([0, 16], [3.7, 16], [8, 10.29], [12.3, 16], [16, 16], [9.45, 7.3], [9.45, 0], [6.55, 0], [6.55, 7.3]),
    Z: () => zed(14.5, CAP, S, 4.3),

    // lower case
    a,
    b: bee,
    c: () => cee(12, XH),
    d: () => flipX(bee(), W),
    e: () => turn(a(), 13.2, XH),
    f: () =>
      union(
        rr(9, ASC, [0, 0, 0, R]).subtract(rr(20, ASC, [0, 0, 0, r], S, -S)),
        box(S + GAP, XH - S - 0.6, 8.2, XH - 0.6),
      ),
    g: () => union(ring(W, XH), box(W - S, 0, W, XH / 2), hook(W - 1.6).translate([1.6, 0])),
    h: () =>
      union(arch([0, 0, R, 0]).subtract(box(S - 0.01, XH - S - 0.01, S + GAP, XH + 1)), box(0, 0, S, ASC)),
    i: () => union(box(0, 0, S, XH), dot(0, 14)),
    j: () => union(box(3.6, 0, 3.6 + S, XH), hook(3.6 + S), dot(3.6, 14)),
    k: () => union(box(0, 0, S, ASC), chevron(S + 1, XH, 5.1, 4)),
    l: ell,
    m: () => arches(19.4, XH, [0, 0, R, 1.5], XH),
    n: () => arch([0, 0, R, 1.5]),
    o: () => ring(W, XH),
    p: pee,
    q: () => flipX(pee(), W),
    r: () => rr(9, XH, [0, 0, 0, 1.5]).subtract(box(S, -1, 20, XH - S)),
    s: () => ess(12.4, XH, T),
    t: tee,
    u: () => turn(arch([0, 0, R, 1.5]), W, XH),
    v: () => vee(13.4, XH, 3.4),
    w: () => flipY(arches(19, XH, [0, 0, R, R], 9), XH),
    x: () => ex(14.6, XH, 4),
    y: () =>
      union(
        rr(W, XH, [R, R, 0, 0]).subtract(rr(W - 2 * S, 30, [r, r, 0, 0], S, S)),
        box(W - S, 0, W, XH / 2),
        hook(W - 1.6).translate([1.6, 0]),
      ),
    z: () => zed(12, XH, T, 4.6),

    // digits
    0: () => ring(13.6, CAP),
    1: () => union(box(3.2, 0, 3.2 + S, CAP), box(0, CAP - S, 4, CAP)),
    2: () => flipX(ess(13.6, CAP, S), 13.6),
    3: () =>
      rr(13.6, CAP, [0, R, R, 0])
        .subtract(rr(23.6 - S, 3.65, [0, r, r, 0], -10, S))
        .subtract(rr(23.6 - S, 3.65, [0, r, r, 0], -10, 9.45))
        .subtract(box(-1, 6, 3, 10))
        .subtract(poly([14, 9.6], [12.3, 8], [14, 6.4])),
    4: () =>
      union(
        rr(13.8, 12, [1.5, 0, 0, 0], 0, 4).subtract(box(S, 4 + S, 20, 20)),
        box(8.6, 0, 8.6 + S, 11),
      ),
    5: () => {
      const half = (CAP + S) / 2;
      return union(
        cee(13.2, half, S, [0, 0]).subtract(box(13.2 - R, -1, 14, S)).translate([0, CAP - half]),
        turn(cee(13.2, half, S), 13.2, half),
      );
    },
    6: () =>
      rr(13.6, CAP, [R, R, 0, R])
        .subtract(rr(13.6 - 2 * S, 3.65, all(r), S, S))
        .subtract(rr(20, 3.65, [0, 0, 0, r], S, 9.45)),
    7: () => poly([0, 16], [13.2, 16], [13.2, 13.1], [6.9, 0], [3.5, 0], [9.8, 13.1], [0, 13.1]),
    8: () =>
      rr(13.6, CAP, all(R))
        .subtract(rr(13.6 - 2 * S, 3.65, all(r), S, S))
        .subtract(rr(13.6 - 2 * S, 3.65, all(r), S, 9.45)),
    9: () => turn(glyphs[6](), 13.6, CAP),

    // punctuation
    "-": () => box(0, (XH - S) / 2, 6.5, (XH + S) / 2),
    _: () => box(0, 0, 11, S),
    "+": () => union(box(0, 5.1, 10.5, 5.1 + S), box(3.8, 1.3, 3.8 + S, 11.8)),
    "=": () => union(box(0, 2.6, 10.5, 2.6 + S), box(0, 7.6, 10.5, 7.6 + S)),
    ".": () => dot(0, 0),
    ",": () => poly([0, S], [S, S], [S, 0], [1.4, -2.4], [0, -2.4]),
    ":": () => union(dot(0, 1), dot(0, 8)),
    "'": () => box(0, 10.8, S, CAP),
    "!": () => union(dot(0, 0), box(0, S + 1.4, S, CAP)),
    "?": () =>
      union(
        dot(4.8, 0),
        box(4.8, S + 1.4, 4.8 + S, 9.45),
        rr(12.4, 9.45, [0, R, R, 0], 0, 6.55).subtract(rr(22.4 - S, 3.65, [0, r, r, 0], -10, 9.45))
          .subtract(box(-1, 6, 4.8, 9.45)),
      ),
    "/": () => poly([0, 0], [3.4, 0], [10.6, 16], [7.2, 16]),
    "#": () =>
      union(box(2.6, 0, 5.5, CAP), box(9.7, 0, 12.6, CAP), box(0, 3.4, 15.2, 6.3), box(0, 9.7, 15.2, 12.6)),
    "&": () =>
      // a squared epsilon with a tick, closer to a logo ampersand than a typeset one
      union(
        rr(12.6, CAP, [R, R, 0, R])
          .subtract(rr(12.6 - 2 * S, 3.65, all(r), S, S))
          .subtract(rr(20, 3.65, [0, 0, 0, r], S, 9.45)),
        box(9.7, 6.55, 15.6, 6.55 + S),
      ),
    "(": () => cee(6, ASC),
    ")": () => flipX(cee(6, ASC), 6),
  };
  return glyphs;
}

// Letters whose sides slope or are open sit a little closer to their neighbours.
export const TIGHT = new Set("KVXYZkvxz/7TL");
