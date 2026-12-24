const fs = require("fs"),
  vm = require("vm"),
  load = (s) =>
    vm.runInThisContext(fs.readFileSync("docs/" + s, "utf8"), { filename: s }),
  assert = require("assert");
globalThis.crypto ??= require("crypto").webcrypto;
load("engine.js");
load("native.js");
load("extensions.js");
load("importer.js");
load("bundle.js");
load("catalog.js");
load("wasm_exec.js");
async function check() {
  W = (await WebAssembly.instantiate(fs.readFileSync("docs/kernel.wasm")))
    .instance.exports;
  let go = new Go();
  go.run(
    (
      await WebAssembly.instantiate(
        fs.readFileSync("docs/models.wasm"),
        go.importObject,
      )
    ).instance,
  );
  let count = 0;
  for (let id = 1; id <= 240; id++) {
    let l = labs[id];
    assert(l, "missing " + id);
    for (let j = 0; j <= 3; j++) {
      let values = l.inputs.map((o) =>
        o.text || !j
          ? o.v
          : o.opts
            ? j % o.opts.length
            : j === 1
              ? o.l
              : j === 2
                ? o.h
                : Math.floor((o.l + o.h) / 2),
      );
      let f = l.fn ? run(id, values) : JSON.parse(goSim(id, ...values));
      assert(
        f.length > 0 &&
          f.length <= 3000 &&
          f.every(
            (r) =>
              r.m.every(Number.isFinite) && r.m.length === l.metrics.length,
          ),
        "bad " + id + " " + JSON.stringify(values),
      );
      count++;
    }
  }
  const final = (i, ...p) => run(i, p).at(-1).m;
  assert.deepEqual(final(15, 3, "1 2 3 4 1 2 5 1 2 3 4 5"), [9, 10, 1]);
  for (let i = 0; i < 2; i++) {
    assert.equal(final(25, i, 8, 4)[0], [16, 64][i]);
    assert.equal(final(71, i, "TTTNTTTNTTTNTTTN")[0], [7, 4][i]);
    assert.equal(final(44, [1, 8][i], 0)[0], [4, 32][i]);
    assert.equal(final(31, i, 0)[0], i + 1);
    assert.equal(
      run(1, [[1, 4][i], 0, "5 2 1", "0 0 0"])
        .at(-1)
        .state[2].split("|")[5],
      [2, 6][i],
    );
  }
  assert.deepEqual(custom(template, []).at(-1).m, [20, 12]);
  assert.equal(validateImport(template), template);
  for (const field of ["inputs", "metrics"]) {
    const repeated = structuredClone(template);
    repeated[field][1].label = " " + repeated[field][0].label + " ";
    assert.throws(() => validateImport(repeated),
      (e) => e.message.startsWith(field + "[1].label repeats"));
    assert.equal(new Set(displayLabels(repeated[field], field)).size, 2);
    assert.equal(custom(repeated, []).length, repeated.steps);
  }
  const names = displayLabels(
    ["Rate", "Rate", "Rate (2)", "Rate"].map(label => ({label})), "metrics"
  );
  assert.deepEqual(names, ["Rate", "Rate (3)", "Rate (2)", "Rate (4)"]);
  assert.equal(Object.keys(Object.fromEntries(names.map((k,i) => [k,i]))).length, 4);
  console.log("Import label checks and legacy export tests passed");
  for (let x of [
    { steps: 9999 },
    { state: null },
    { format: "bad" },
    { metrics: [] },
    { next: { queue: "oops", drops: 1 } },
    { next: { queue: ["/", 1, 0], drops: 1 } },
  ])
    assert.throws(() => custom({ ...template, ...x }, []));
  console.log(count, "model runs and reference tests passed");
}
check().catch((e) => {
  console.error(e);
  process.exit(1);
});
async function imports() {
  assert.equal(repoName("https://github.com/owner/sample.git"), "owner/sample");
  for (let url of [
    "invalid",
    "https://github.com/org/repo/blob/main/a",
    "https://github.com.invalid/example/a",
    "http://github.com/a/b",
  ])
    assert.throws(() => repoName(url));
  let url = "https://github.com/example/simulator";
  const realFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (api, req) => {
      assert.equal(
        api,
        "https://api.github.com/repos/example/simulator/contents/simulator.json",
      );
      assert.equal(req.credentials, "omit");
      return new Response(JSON.stringify(template));
    };
    assert.equal(
      validateImport(JSON.parse(await repoFetch(url))).title,
      template.title,
    );
    for (let status of [403, 404, 429, 500]) {
      globalThis.fetch = async () => new Response("", { status });
      await assert.rejects(() => repoFetch(url));
    }
    globalThis.fetch = async () => new Response("X".repeat(65537));
    await assert.rejects(() => repoFetch(url), /64 KiB/);
    globalThis.fetch = async () => {
      throw Error("offline");
    };
    await assert.rejects(() => repoFetch(url), /unreachable/);
    console.log("GitHub import fixture tests passed");
  } finally {
    globalThis.fetch = realFetch;
  }
}
imports().catch((e) => {
  console.error(e);
  process.exit(1);
});

// Verify both origin-root hosting and GitHub project Pages subpath hosting.
function checkPackage() {
  const page = fs.readFileSync("docs/index.html", "utf8");
  const worker = fs.readFileSync("docs/worker.js", "utf8");
  const app = fs.readFileSync("docs/app.js", "utf8");
  const assets = [
    ...Array.from(page.matchAll(/(?:src|href)="([^"#]+)"/g), m => m[1]),
    ...Array.from(app.matchAll(/new Worker\("([^"]+)"\)/g), m => m[1]),
    ...Array.from(worker.matchAll(/"([a-z_]+\.(?:js|wasm))"/g), m => m[1]),
    "simulator.json"
  ];
  for (const name of ["worker.js","wasm_exec.js","kernel.wasm","models.wasm","app.js"]) {
    assert(assets.includes(name), "Missing asset reference " + name);
  }
  for (const base of ["https://example.org/", "https://example.org/Systems-Playground/"]) {
    for (const file of assets) {
      const url = new URL(file, base);
      assert(url.href.startsWith(base), "Escaped site base " + file);
      assert(fs.statSync("docs/" + url.href.slice(base.length)).size > 0, file);
    }
  }
  assert(fs.existsSync("docs/.nojekyll"));
  assert.deepStrictEqual(JSON.parse(fs.readFileSync("simulator.json")), template);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync("docs/simulator.json")), template);
  console.log("Root and subpath asset checks passed");
}
checkPackage();
