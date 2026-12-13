// Geometry runs here so typing and spinning stay smooth.
import Module from "manifold-3d";
import wasmUrl from "manifold-3d/manifold.wasm?url";
import { createNameplateBuilder, toTriangles } from "./nameplate.js";

const ready = Module({ locateFile: () => wasmUrl }).then((wasm) => {
  wasm.setup();
  return createNameplateBuilder(wasm);
});

self.onmessage = async ({ data: { id, type, text, options } }) => {
  try {
    const builder = await ready;
    let result;
    if (type === "plate") {
      const { shape, ...plan } = builder.plan(text);
      result = plan;
      if (plan.ok) {
        const solid = builder.buildPlate({ ...plan, shape }, options);
        result.triangles = toTriangles(solid);
        result.volume = solid.volume();
      }
    } else {
      const solid = type === "panel" ? builder.buildPanel() : builder.buildTestClip(options);
      result = { ok: true, triangles: toTriangles(solid) };
    }
    self.postMessage({ id, result }, result.triangles ? [result.triangles.buffer] : []);
  } catch (error) {
    self.postMessage({ id, error: String(error?.message ?? error) });
  }
};
