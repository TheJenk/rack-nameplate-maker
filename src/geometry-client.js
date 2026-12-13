// Promise wrapper around the geometry worker. manifold-3d objects live in WASM
// memory, so the worker is swapped for a fresh one every so often to free it.
const JOBS_PER_WORKER = 150;

let worker;
let jobs = 0;
let nextId = 0;
const pending = new Map();

function start() {
  const w = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  w.onmessage = ({ data: { id, result, error } }) => {
    const job = pending.get(id);
    pending.delete(id);
    if (error) job?.reject(new Error(error));
    else job?.resolve(result);
    if (w !== worker && ![...pending.values()].some((p) => p.worker === w)) w.terminate();
  };
  w.onerror = (event) => {
    for (const [id, job] of pending) {
      if (job.worker !== w) continue;
      pending.delete(id);
      job.reject(new Error(event.message || "The 3D tools failed to load."));
    }
    if (w === worker) worker = undefined;
  };
  return w;
}

export function request(type, payload = {}) {
  if (!worker || ++jobs > JOBS_PER_WORKER) {
    const old = worker;
    worker = start();
    jobs = 0;
    if (old && ![...pending.values()].some((p) => p.worker === old)) old.terminate();
  }
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, worker });
    worker.postMessage({ id, type, ...payload });
  });
}
