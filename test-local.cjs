// Exercise the unmodified worker handler using packaged files in place of HTTP.
// Deny network access once the two local modules have loaded.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

async function audit(mime) {
  const read = name => fs.readFileSync("docs/" + name);
  const requests = [], scripts = new Set([
    "engine.js","native.js","extensions.js","bundle.js","wasm_exec.js",
  ]);
  let offline = false, last, token = 0;
  const env = vm.createContext({
    crypto: globalThis.crypto, performance, TextEncoder, TextDecoder,
    WebAssembly, Uint8Array, ArrayBuffer, DataView, console, setTimeout,
    clearTimeout, navigator: {},
    postMessage: v => { last = structuredClone(v); },
    importScripts: (...files) => {
      for (const file of files) {
        assert(!offline && scripts.delete(file), "Unexpected script " + file);
        vm.runInContext(read(file).toString(), env, {filename:file});
      }
    },
    fetch: async (name, options) => {
      requests.push(name);
      assert(!offline, "Requested a resource after initialization");
      assert(["kernel.wasm","models.wasm"].includes(name));
      assert.equal(options.method,"GET");
      assert.equal(options.mode,"same-origin");
      assert.equal(options.credentials,"omit");
      assert.equal(options.redirect,"error");
      assert(!options.body);
      return new Response(read(name), {headers: {"Content-Type":mime}});
    },
  });
  env.self = env;
  vm.runInContext(read("worker.js").toString(), env, {filename:"worker.js"});
  assert.equal(vm.runInContext("typeof repoFetch",env),"undefined");
  async function simulate(id,t,fresh=true) {
    const values=t?t.inputs.map(x=>x.value):vm.runInContext("labs["+id+"].inputs.map(x=>x.v)",env);
    await env.onmessage({data:{id,values,t,token:++token,gpu:true,fresh}});
    assert.equal(last.token,token);
    assert(!last.error, "Simulator " + id + " failed: " + last.error);
    assert(last.frames.length && last.stats.length);
    assert(last.backend.includes("Rust"));
    return last;
  }
  assert((await simulate(1)).backend.includes("Rust"));
  assert.deepEqual(requests,["kernel.wasm"]);
  assert((await simulate(233)).backend.includes("Go"));
  assert.equal(scripts.size,0);
  assert.deepEqual(requests,["kernel.wasm","models.wasm"]);
  offline=true;
  for(let id=1;id<=240;id++)await simulate(id);
  const example=JSON.parse(read("simulator.json"));
  const result=await simulate("example",example);
  assert.deepEqual(result.frames.at(-1).m,[20,12]);
  const cache=await simulate("example",example,false);
  assert(cache.hit);
  assert.deepEqual(requests,["kernel.wasm","models.wasm"]);
  console.log(mime + ": 240 built-ins, custom model and cache passed with resource access blocked after initialization.");
}
(async()=>{
  for(const path of ["functions","docs/functions","docs/_worker.js","netlify/functions","netlify/edge-functions","api","docs/api",".github/workflows"])
    assert(!fs.existsSync(path), "Unexpected hosted code: " + path);
  for(const file of ["app.js","engine.js","extensions.js","native.js","bundle.js","catalog.js","worker.js"]) {
    const code=fs.readFileSync("docs/"+file,"utf8");
    assert(!/XMLHttpRequest|sendBeacon|WebSocket|EventSource|https?:\/\/(?!github\.com\/)/.test(code),file);
    if(file!=="worker.js")assert(!/\bfetch\s*\(/.test(code),file);
  }
  await audit("application/wasm");
  await audit("application/octet-stream");
})().catch(error=>{console.error(error); process.exitCode=1});
