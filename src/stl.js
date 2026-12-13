/** Write triangle corners (9 floats each) as a binary STL, resting on z = 0. */
export function trianglesToStl(tri) {
  const count = tri.length / 9;
  const min = [Infinity, Infinity, Infinity];
  for (let i = 0; i < tri.length; i++) min[i % 3] = Math.min(min[i % 3], tri[i]);

  const buffer = new ArrayBuffer(84 + count * 50);
  const view = new DataView(buffer);
  new TextEncoder().encodeInto("Rack Nameplate Maker, units: mm", new Uint8Array(buffer, 0, 80));
  view.setUint32(80, count, true);

  for (let t = 0; t < count; t++) {
    const p = Array.from({ length: 9 }, (_, k) => tri[t * 9 + k] - min[k % 3]);
    const u = [p[3] - p[0], p[4] - p[1], p[5] - p[2]];
    const v = [p[6] - p[0], p[7] - p[1], p[8] - p[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(...n) || 1;
    [...n.map((c) => c / len), ...p].forEach((f, k) => view.setFloat32(84 + t * 50 + k * 4, f, true));
  }
  return buffer;
}

/** "Mr. Protocol" -> "mr-protocol-nameplate.stl" */
export function stlFileName(text, suffix = "nameplate") {
  const slug = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${slug ? slug + "-" : ""}${suffix}.stl`;
}
