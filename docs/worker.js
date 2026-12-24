importScripts("engine.js", "native.js", "extensions.js", "bundle.js");
const clock = () => performance.now(),
  cache = new Map();
let goReady,
  adapter,
  pipeline,
  device,
  totalBytes = 0;
// Only fixed same-origin static modules are loaded. No query string, input
// data or simulation results are sent when a module is requested.
async function localWasm(name, imports = {}) {
  if (name !== "kernel.wasm" && name !== "models.wasm")
    throw Error("Unexpected computation module");
  const response = await fetch(name, {
    method: "GET",
    mode: "same-origin",
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
  });
  if (!response.ok) throw Error("Local module unavailable: " + name);
  if (WebAssembly.instantiateStreaming &&
      response.headers.get("content-type")?.split(";")[0] === "application/wasm")
    return WebAssembly.instantiateStreaming(response, imports);
  return WebAssembly.instantiate(await response.arrayBuffer(), imports);
}
let rust = localWasm("kernel.wasm")
  .then((r) => {
    W = r.instance.exports;
    return true;
  })
  .catch(() => false);
async function loadGo() {
  importScripts("wasm_exec.js");
  const go = new Go(),
    mod = await localWasm("models.wasm", go.importObject);
  go.run(mod.instance);
  if (!self.goSim) fail("Go module failed to start");
}
async function gpuMap(id, x, y) {
  if (!navigator.gpu) return null;
  try {
    if (!device) {
      adapter = await navigator.gpu.requestAdapter();
      if (!adapter) return null;
      device = await adapter.requestDevice();
      device.lost.then(() => {
        device = null;
        pipeline = null;
      });
      const code =
        "@group(0) @binding(0) var<storage, read_write> a: array<u32>; @compute @workgroup_size(32) fn main(@builtin(global_invocation_id) id: vec3u){let i=id.x; let x=a[32];let y=a[33]; a[i]=select((i*(x+y))%32u,(i*x+y)/8u,a[34]==44u);}";
      pipeline = await device.createComputePipelineAsync({
        layout: "auto",
        compute: {
          module: device.createShaderModule({ code }),
          entryPoint: "main",
        },
      });
    }
    let b = device.createBuffer({
        size: 140,
        usage:
          GPUBufferUsage.STORAGE |
          GPUBufferUsage.COPY_DST |
          GPUBufferUsage.COPY_SRC,
      }),
      o = device.createBuffer({
        size: 128,
        usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
      });
    device.queue.writeBuffer(b, 128, new Uint32Array([x, y, id]));
    let enc = device.createCommandEncoder(),
      pass = enc.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(
      0,
      device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: { buffer: b } }],
      }),
    );
    pass.dispatchWorkgroups(1);
    pass.end();
    enc.copyBufferToBuffer(b, 0, o, 0, 128);
    device.queue.submit([enc.finish()]);
    await o.mapAsync(GPUMapMode.READ);
    let result = new Uint32Array(o.getMappedRange().slice(0));
    o.unmap();
    o.destroy();
    b.destroy();
    return result.every(
      (v, i) =>
        v === (id === 44 ? W.sector(i * x + y, 8) : W.bank(i * (x + y), 32)),
    )
      ? result
      : null;
  } catch {
    return null;
  }
}
function summary(frames) {
  return frames[0].m.map((_, j) => {
    let a = frames.map((f) => f.m[j]);
    if (!W.stats) return [min(...a), avg(a), max(...a)];
    let v = new Float64Array(W.memory.buffer, W.ptr(), a.length + 3);
    v.set(a);
    W.stats(a.length);
    return Array.from(v.slice(a.length));
  });
}
onmessage = async ({ data: { token, id, values, t, gpu, check, fresh } }) => {
  try {
    let start = clock(),
      key = JSON.stringify([id, values, t, gpu]),
      hit = cache.get(key);
    if (hit && !check && !fresh) {
      cache.delete(key);
      cache.set(key, hit);
      postMessage({
        ...hit,
        token,
        hit: true,
        compute: 0,
        init: 0,
        gpuMs: 0,
        worker: clock() - start,
      });
      return;
    }
    let wasm = await rust,
      go = !t && !labs[id].fn;
    if (go)
      await (goReady ??= loadGo().catch((err) => {
        goReady = null;
        throw err;
      }));
    let init = clock() - start,
      gs = clock(),
      g = gpu && [44, 45].includes(id) ? await gpuMap(id, ...values) : null,
      gpuMs = g ? clock() - gs : 0,
      now = clock();
    let frames = t
      ? custom(t, values)
      : go
        ? JSON.parse(goSim(id, ...values))
        : run(id, values, g);
    if (check) {
      postMessage({ token, valid: true });
      return;
    }
    let stats = summary(frames),
      compute = clock() - now + gpuMs,
      bytes = new TextEncoder().encode(JSON.stringify(frames)).length;
    let item = {
      frames,
      stats,
      compute,
      bytes,
      init,
      gpuMs,
      backend: [
        go
          ? "Go"
          : t || id <= 10 || [13, 14, 15, 16, 17, 175].includes(id)
            ? ""
            : "JS",
        wasm ? "Rust" : "JS",
        g ? "WebGPU" : "",
      ]
        .filter(Boolean)
        .join(" + "),
      worker: clock() - start,
    };
    if (hit) totalBytes -= hit.bytes;
    cache.set(key, item);
    totalBytes += bytes;
    while (cache.size > 24 || totalBytes > 8e6) {
      let k = cache.keys().next().value;
      totalBytes -= cache.get(k).bytes;
      cache.delete(k);
    }
    postMessage({ ...item, token });
  } catch (e) {
    postMessage({ token, error: e.message });
  }
};
