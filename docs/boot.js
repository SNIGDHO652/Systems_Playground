// Share compiled code with the worker. Each instance has its own memory.
(async () => {
  const worker = typeof importScripts === "function";
  if (worker) importScripts("wasm_exec.js");
  const go = new Go();
  if (worker) {
    const module = await new Promise(resolve => {
      self.onmessage = event => resolve(event.data);
    });
    return go.run(await WebAssembly.instantiate(module, go.importObject));
  }
  const response = await fetch("app.wasm", {mode:"same-origin", redirect:"error"});
  if (!response.ok) throw Error("Cannot load app.wasm");
  const { instance, module } = WebAssembly.instantiateStreaming &&
    response.headers.get("content-type")?.startsWith("application/wasm")
    ? await WebAssembly.instantiateStreaming(response, go.importObject)
    : await WebAssembly.instantiate(await response.arrayBuffer(), go.importObject);
  self.playgroundModule = module;
  await go.run(instance);
})().catch(error => {
  if (typeof document !== "undefined")
    document.getElementById("main").textContent = "WebAssembly startup failed. " + error;
  else postMessage("error:" + error);
});
