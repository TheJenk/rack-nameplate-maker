// Small 2D drawing helpers on top of manifold-3d's CrossSection.
const ARC_STEPS = 16;

export function createShapes({ CrossSection }) {
  const poly = (...pts) => CrossSection.nonZero([pts]);
  const box = (x0, y0, x1, y1) => poly([x0, y0], [x1, y0], [x1, y1], [x0, y1]);
  const union = (...parts) => CrossSection.union(parts);

  /** Rounded rectangle; radii are [bottomLeft, bottomRight, topRight, topLeft]. */
  function rr(w, h, radii, x = 0, y = 0) {
    const corners = [
      [x, y, 1, 1, 180],
      [x + w, y, -1, 1, 270],
      [x + w, y + h, -1, -1, 0],
      [x, y + h, 1, -1, 90],
    ];
    const pts = [];
    corners.forEach(([cx, cy, sx, sy, start], i) => {
      const rad = radii[i];
      if (!rad) return pts.push([cx, cy]);
      for (let k = 0; k <= ARC_STEPS; k++) {
        const a = ((start + (90 * k) / ARC_STEPS) * Math.PI) / 180;
        pts.push([cx + sx * rad + rad * Math.cos(a), cy + sy * rad + rad * Math.sin(a)]);
      }
    });
    return poly(...pts);
  }
  return { poly, box, union, rr };
}
