"use strict";
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)],
  by = (s) => document.getElementById(s),
  esc = (v) =>
    String(v).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
const paths = {
  chip: "M5 5h14v14H5z M9 9h6v6H9z M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3",
  dashboard: "M3 3h7v8H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 15h7v6H3z",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3c-1 .4-1 1-1 2m0 3v.1",
  plus: "M12 5v14M5 12h14",
  x: "M6 6l12 12M6 18 18 6",
  menu: "M3 6h18M3 12h18M3 18h18",
  search: "M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6",
  box: "M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10",
  right: "M9 5l7 7-7 7",
  os: "M3 4h18v13H3zM8 21h8m-4-4v4",
  gpu: "M2 5h20v13H2zM13 11.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0M17 9h2m-2 4h2M6 18v2h8v-2",
  network: "M3 3h6v6H3zm12 12h6v6h-6zM3 15h6v6H3zM6 9v6m0-3h12v3",
  server: "M3 3h18v7H3zM3 14h18v7H3zM7 6v1m0 10v1",
  code: "M7 7l-5 5 5 5m10-10 5 5-5 5m-4-14-2 18",
  chart: "M2 12h5l3-8 4 16 3-8h5",
  adjust:
    "M4 6h5m4 0h7M4 18h9m4 0h3M4 12h1m4 0h11M9 4h4v4H9zM5 10h4v4H5zM13 16h4v4h-4z",
  reset: "M3 4v6h6M3 10a9 9 0 1 1 2 8",
  play: "M6 4l13 8-13 8z",
  pause: "M6 4h4v16H6zM14 4h4v16h-4z",
  prev: "M5 5v14M19 5 9 12l10 7z",
  next: "M19 5v14M5 5l10 7-10 7z",
  compare: "M4 4h6v16H4zM14 4h6v16h-6z",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
  table: "M3 4h18v16H3zM3 10h18M3 15h18M10 10v10",
  terminal: "M4 6l6 6-6 6m9 0h7",
  time: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2",
  bolt: "M14 2 4 14h7l-1 8 10-12h-7z",
  layers: "M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
};
const I = (k) =>
  '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="' +
  (["play", "pause"].includes(k) ? "currentColor" : "none") +
  '" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="' +
  paths[k] +
  '"/></svg>';
all("[data-i]").forEach((b) => {
  b.insertAdjacentHTML("afterbegin", I(b.dataset.i));
  b.setAttribute(
    "aria-label",
    b.getAttribute("aria-label") || b.textContent.trim(),
  );
});
const groups = [
  ["Operating systems", "os", [0, 1, 3, 10, 11, 13]],
  ["CPU architecture", "chip", [5, 6, 7, 2, 8, 9]],
  ["GPU & accelerators", "gpu", [4, 23, 21]],
  ["Compilers & embedded", "code", [12, 22]],
  ["Networking", "network", [14, 15]],
  ["Distributed systems", "server", [16, 17, 18, 19, 20]],
];
const domains = R(24, (i) => catalogue[i * 10].domain),
  group = (d) => groups.find((g) => g[2].includes(d)),
  colors = [
    "#65a3ff",
    "#42dbb1",
    "#bd92ff",
    "#f9b65c",
    "#fb7c91",
    "#65d6ef",
    "#df86e5",
    "#bad670",
  ],
  now = () => performance.now(),
  metricFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }),
  axisFormatter = new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }),
  mv = (v) => metricFormatter.format(Number(v.toFixed(3))),
  panel = (title, i, body, right = "") =>
    '<section class="panel"><div class="panelhead"><h2>' +
    I(i) +
    title +
    "</h2>" +
    right +
    "</div>" +
    body +
    "</section>",
  btn = (id, label, i, cls = "") =>
    '<button id="' +
    id +
    '" class="' +
    cls +
    '" aria-label="' +
    label +
    '" title="' +
    label +
    '">' +
    I(i) +
    (cls === "icon" ? "" : label) +
    "</button>";
let installed = [],
  historyLog = [],
  db,
  current,
  labData,
  values,
  trace,
  pos = 0,
  timer,
  playing = false,
  speed = 1,
  version = 0,
  lastID = 1,
  notice,
  historyLimit = 300,
  globalError = "",
  requestId = 0,
  pending = new Map(),
  worker,
  lastPaint = 0,
  telemetry = { long: 0, maxTask: 0, frames: 0, slow: 0 },
  latestRun,
  rafTimes = [],
  wanted = 0;
function toast(t) {
  by("toast").textContent = t;
  clearTimeout(notice);
  notice = setTimeout(() => (by("toast").textContent = ""), 3700);
}
function database() {
  return new Promise((ok, no) => {
    let req = indexedDB.open("systems-playground", 1);
    req.onupgradeneeded = () => {
      for (let s of ["installed", "runs"])
        req.result.createObjectStore(s, { keyPath: "id" });
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => no(req.error);
    req.onblocked = () => no(Error("Storage blocked"));
  });
}
function store(s, k, v) {
  return new Promise((ok, no) => {
    if (!db)
      return no(
        Error("Browser storage unavailable. Enable site data and retry."),
      );
    let tx = db.transaction(s, k === "getAll" ? "readonly" : "readwrite"),
      a = tx.objectStore(s),
      r = k === "getAll" || k === "clear" ? a[k]() : a[k](v);
    tx.oncomplete = () => ok(r.result);
    tx.onabort = () => no(tx.error || Error("Could not save changes"));
  });
}
function track(r) {
  historyLog.unshift(r);
  if (db) {
    store("runs", "put", r).catch(() =>
      toast("Run history could not be saved."),
    );
  }
  while (historyLog.length > historyLimit) {
    let o = historyLog.pop();
    if (db) store("runs", "delete", o.id).catch(() => {});
  }
}
try {
  new PerformanceObserver((l) =>
    l.getEntries().forEach((t) => {
      telemetry.long++;
      telemetry.maxTask = max(telemetry.maxTask, t.duration);
    }),
  ).observe({ type: "longtask", buffered: true });
} catch {}
function ask(data) {
  if (!worker) {
    worker = new Worker("worker.js");
    worker.onmessage = ({ data: r }) => {
      let it = pending.get(r.token);
      if (!it) return;
      pending.delete(r.token);
      it(r);
    };
    worker.onerror = () => {
      worker.terminate();
      worker = null;
      for (let fn of pending.values())
        fn({
          error: "Worker failed. Reload and check that WebAssembly is enabled.",
        });
      pending.clear();
    };
  }
  return new Promise((ok, no) => {
    let token = ++requestId;
    let t = setTimeout(() => {
      pending.delete(token);
      no(Error("Simulation timed out. Retry or turn off WebGPU."));
    }, 25000);
    pending.set(token, (r) => {
      clearTimeout(t);
      if (r.error) no(Error(r.error));
      else ok(r);
    });
    worker.postMessage({ ...data, token });
  });
}
function entries() {
  return [
    ...catalogue.map((x) => ({ ...x, d: F((x.id - 1) / 10) })),
    ...installed.map((x) => ({
      ...x,
      title: x.t.title,
      level: 0,
      domain: domains[x.d],
    })),
  ];
}
function getLab(c) {
  const labels = c.t && displayLabels(c.t.inputs, "inputs");
  return c.t
    ? {
        inputs: c.t.inputs.map((o, i) => ({
          name: labels[i],
          v: o.value,
          l: o.min,
          h: o.max,
          step: 1,
        })),
        metrics: displayLabels(c.t.metrics, "metrics"),
        note: c.t.description,
      }
    : labs[c.id];
}
function tree() {
  let q = by("search").value.trim().toLowerCase(),
    a = entries();
  let link = (c) =>
    '<a href="#' +
    c.id +
    '" class="' +
    (c.id === current?.id && !dashboard() ? "active" : "") +
    '">' +
    esc(c.title) +
    "</a>";
  by("tree").innerHTML =
    '<div class="caps">' +
    (q ? "Search results" : "Explorer") +
    "</div>" +
    (q
      ? a
          .filter((c) =>
            [c.title, c.domain, c.goal, c.t?.description]
              .join(" ")
              .toLowerCase()
              .includes(q),
          )
          .map(link)
          .join("") || '<p class="pad">No simulations found.</p>'
      : groups
          .map(
            ([name, i, ds]) =>
              "<details " +
              (ds.includes(current?.d) ? "open" : "") +
              "><summary>" +
              I(i) +
              name +
              I("right") +
              "</summary>" +
              ds
                .map(
                  (d) =>
                    "<details " +
                    (d === current?.d ? "open" : "") +
                    "><summary>" +
                    I("layers") +
                    esc(domains[d]) +
                    I("right") +
                    '</summary><div class="branch">' +
                    a
                      .filter((c) => c.d === d)
                      .map(link)
                      .join("") +
                    '<button class="add" data-section="' +
                    d +
                    '">' +
                    I("plus") +
                    "Add simulator</button></div></details>",
                )
                .join("") +
              "</details>",
          )
          .join(""));
  by("count").textContent = installed.length;
  if (!q) {
    let el = $("nav .active");
    if (el) {
      let box = by("tree").getBoundingClientRect(),
        r = el.getBoundingClientRect();
      if (r.bottom > box.bottom || r.top < box.top)
        el.scrollIntoView({ block: "center" });
    }
  }
}
function dashboard() {
  return location.hash === "#dashboard";
}
function openModal(title, html, wide = false) {
  pause();
  let m = by("modal");
  m.className = wide ? "wide" : "";
  m.innerHTML =
    '<div class="panelhead"><h2>' +
    esc(title) +
    "</h2>" +
    btn("close", "Close", "x", "icon") +
    '</div><div class="pad">' +
    html +
    "</div>";
  if (!m.open) m.showModal();
  by("close").onclick = () => m.close();
  m.scrollTop = 0;
}
function download(name, data) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [typeof data === "string" ? data : JSON.stringify(data, null, 2)],
      { type: "application/json" },
    ),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1200);
}
const readNum = (v, o) =>
  clamp(
    round((Number(v) - o.l) / (o.step || 1)) * (o.step || 1) + o.l,
    o.l,
    o.h,
  );
function fields(l, v, cpu = false, prefix = "") {
  let output = "",
    processes = "";
  l.inputs.forEach((o, i) => {
    let id = prefix + "v" + i,
      attrs = ' min="' + o.l + '" max="' + o.h + '" step="' + o.step + '"',
      label = esc(o.name);
    if (cpu && ["CPU bursts", "Arrival times"].includes(o.name)) {
      if (o.name === "Arrival times") return;
      let a = seq(v[i]),
        b = seq(v[i + 1]);
      processes =
        '<div class="divider"></div><div class="spread"><h3>Processes</h3><span class="small mono">' +
        a.length +
        ' / 8</span></div><div class="proc small"><span>ID</span><span class="right">Arrival</span><span class="right">Burst</span><span></span></div>' +
        a
          .map(
            (x, j) =>
              '<div class="proc"><span class="pid"><i class="dot" style="background:' +
              colors[j] +
              '"></i>P' +
              (j + 1) +
              "</span>" +
              [1, 0]
                .map(
                  (k) =>
                    '<input type="number" aria-label="P' +
                    (j + 1) +
                    (k ? " arrival" : " burst") +
                    '" data-job="' +
                    j +
                    '" data-type="' +
                    (i + k) +
                    '" min="' +
                    (k ? 0 : 1) +
                    '" max="' +
                    (k ? 60 : 30) +
                    '" value="' +
                    (k ? b[j] || 0 : x) +
                    '">',
                )
                .join("") +
              '<button class="icon" data-del="' +
              j +
              '" aria-label="Remove P' +
              (j + 1) +
              '" ' +
              (a.length < 2 ? "disabled" : "") +
              ">" +
              I("x") +
              "</button></div>",
          )
          .join("") +
        '<button id="newjob" class="full" ' +
        (a.length >= 8 ? "disabled" : "") +
        ">" +
        I("plus") +
        "Add process</button>";
      return;
    }
    output +=
      '<div class="field">' +
      (o.opts
        ? '<label for="' +
          id +
          '">' +
          label +
          '</label><select id="' +
          id +
          '">' +
          o.opts
            .map(
              (t, j) =>
                '<option value="' +
                j +
                '" ' +
                (v[i] === j ? "selected" : "") +
                ">" +
                esc(t) +
                "</option>",
            )
            .join("") +
          "</select>"
        : o.text
          ? '<label for="' +
            id +
            '">' +
            label +
            '</label><textarea rows="2" id="' +
            id +
            '" maxlength="150">' +
            esc(v[i]) +
            "</textarea>"
          : '<div class="spread"><label for="' +
            id +
            '">' +
            label +
            '</label><input aria-label="' +
            label +
            ' value" id="' +
            id +
            'n" type="number" ' +
            attrs +
            ' value="' +
            fmtInput(v[i]) +
            '"></div><input id="' +
            id +
            '" type="range" ' +
            attrs +
            ' value="' +
            v[i] +
            '" style="--pos:' +
            ((v[i] - o.l) * 100) / (o.h - o.l) +
            '%">') +
      "</div>";
  });
  return output + processes;
}
const fmtInput = (v) => +v.toFixed(6);
let deferred;
function setup() {
  by("form").innerHTML =
    fields(labData, values, current.id <= 10) +
    ([44, 45].includes(current.id)
      ? '<label class="row"><input type="checkbox" id="gpu" ' +
        (gpuEnabled ? "checked" : "") +
        ">Use WebGPU if available</label>"
      : "");
  labData.inputs.forEach((o, i) => {
    let el = by("v" + i);
    if (!el) return;
    if (o.opts || o.text)
      el.onchange = () => {
        values[i] = o.text ? el.value : +el.value;
        execute();
      };
    else {
      let num = by("v" + i + "n");
      function change(v) {
        values[i] = fmtInput(readNum(v, o));
        el.value = num.value = values[i];
        el.style.setProperty(
          "--pos",
          ((values[i] - o.l) * 100) / (o.h - o.l) + "%",
        );
        preview();
      }
      el.oninput = () => change(el.value);
      num.onchange = () => change(num.value);
    }
  });
  if (by("newjob")) {
    let i = labData.inputs.findIndex((o) => o.name === "CPU bursts"),
      edit = (j, k) => {
        for (let t = i; t <= i + 1; t++) {
          let a = seq(values[t]);
          if (k) a.push(t === i ? 4 : 0);
          else a.splice(j, 1);
          values[t] = a.join(", ");
        }
        setup();
        execute();
      };
    by("newjob").onclick = () => edit(0, true);
    all("[data-del]").forEach(
      (b) => (b.onclick = () => edit(+b.dataset.del, false)),
    );
    all("[data-job]").forEach(
      (el) =>
        (el.onchange = () => {
          let t = el.dataset.type,
            a = seq(values[t]);
          a[el.dataset.job] = clamp(round(+el.value), +el.min, +el.max);
          el.value = a[el.dataset.job];
          values[t] = a.join(", ");
          execute();
        }),
    );
  }
  if (by("gpu"))
    by("gpu").onchange = (e) => {
      gpuEnabled = e.target.checked;
      execute();
    };
}
let gpuEnabled = true;
function preview() {
  clearTimeout(deferred);
  pause();
  // Invalidate any outstanding result immediately, before the debounce window.
  version++;
  for (let k of ["compare", "export", "play"]) by(k).disabled = true;
  deferred = setTimeout(() => execute(), 90);
}
function route() {
  clearTimeout(deferred);
  pause();
  version++;
  document.body.classList.remove("open");
  by("modal").close();
  by("search").value = "";
  let c = entries().find((c) => String(c.id) === location.hash.slice(1));
  current = c || entries().find((x) => x.id === lastID) || entries()[0];
  lastID = current.id;
  by("simTab").href = "#" + lastID;
  by("simTab").classList.toggle("active", !dashboard());
  by("dashTab").classList.toggle("active", dashboard());
  tree();
  window.scrollTo(0, 0);
  if (dashboard()) {
    showDashboard();
    return;
  }
  labData = getLab(current);
  values = labData.inputs.map((o) => o.v);
  trace = null;
  pos = 0;
  const cpu = current.id <= 10;
  document.title = current.title + " · Systems Playground";
  by("main").innerHTML =
    '<div class="bread">' +
    I(group(current.d)[1]) +
    group(current.d)[0] +
    I("right") +
    esc(current.domain) +
    '</div><div class="spread intro"><div class="title"><h1>' +
    esc(current.title) +
    '</h1><span class="badge b' +
    current.level +
    '">' +
    ["Custom", "Basic", "Intermediate", "Advanced"][current.level] +
    '</span></div><div class="tools">' +
    btn("compare", "Compare", "compare") +
    btn("export", "Export", "download") +
    '</div></div><p class="sub">' +
    esc(
      current.id === 1
        ? "Share CPU time across processes in fixed time slices."
        : current.t?.description || current.question,
    ) +
    '</p><div id="failure" role="alert" class="error"></div><div class="layout"><div class="column">' +
    panel(
      cpu ? "Execution timeline" : "Simulation trace",
      "chart",
      '<div id="legend"></div><div class="chart" id="chart"><svg></svg></div><div class="controls">' +
        btn("play", "Play", "play", "solid") +
        btn("prev", "Previous step", "prev", "icon") +
        btn("next", "Next step", "next", "icon") +
        btn("reset", "Rewind", "reset", "icon") +
        '<input type="range" id="scrub" min="0" max="1" value="0" aria-label="Timeline"><span class="track" id="position"></span><select aria-label="Playback speed" id="speed">' +
        [0.25, 0.5, 1, 2, 4, 8]
          .map(
            (x) =>
              '<option value="' +
              x +
              '" ' +
              (speed === x ? "selected" : "") +
              ">" +
              x +
              "×</option>",
          )
          .join("") +
        "</select></div>",
      '<span class="live" id="step">Computing…</span>',
    ) +
    '<div class="stats" id="stats"></div><div id="state"></div><div id="details"></div></div><div class="column"><section class="panel settings"><div class="panelhead"><h2>' +
    I("adjust") +
    'Configuration</h2><button class="smallbtn" id="defaults">' +
    I("reset") +
    'Reset</button></div><div class="pad" id="form"></div></section>' +
    panel(
      "Model notes",
      "help",
      '<div class="pad"><p class="small">' +
        esc(labData.note || "Inspect " + labData.metrics.join(", ") + ".") +
        ' </p><p class="note">Adjust inputs to recompute. Select any point on the chart to inspect its state.</p></div>',
    ) +
    '<div class="backend" id="backend"></div></div></div>';
  by("play").onclick = toggle;
  by("prev").onclick = () => seek(pos - 1);
  by("next").onclick = () => seek(pos + 1);
  by("reset").onclick = () => seek(0);
  by("speed").onchange = (e) => {
    speed = +e.target.value;
    if (playing) {
      pause();
      toggle();
    }
  };
  by("scrub").oninput = (e) => {
    cancelAnimationFrame(wanted);
    let k = version;
    wanted = requestAnimationFrame(() => {
      if (k === version) seek(+e.target.value);
    });
  };
  by("chart").onclick = (e) => {
    if (!trace) return;
    let r = by("chart").getBoundingClientRect();
    seek(
      round(((e.clientX - r.left - 52) / (r.width - 74)) * trace.frames.length),
    );
  };
  by("defaults").onclick = () => {
    values = labData.inputs.map((o) => o.v);
    setup();
    execute();
  };
  by("compare").onclick = compare;
  by("export").onclick = () =>
    trace &&
    download("trace-" + current.id + ".json", {
      simulation: current.title,
      parameters: latestRun.params,
      metrics: labData.metrics,
      trace: trace.frames,
      performance: latestRun,
    });
  setup();
  execute(true);
}
function params() {
  return Object.fromEntries(
    labData.inputs.map((o, i) => [
      o.name,
      o.opts ? o.opts[values[i]] : values[i],
    ]),
  );
}
function pause() {
  clearInterval(timer);
  playing = false;
  if (by("play")) {
    by("play").title = "Play";
    by("play").innerHTML = I("play") + "Play";
    by("play").setAttribute("aria-label", "Play");
  }
}
function toggle() {
  if (!trace || by("play").disabled) return;
  if (playing) return pause();
  if (pos >= trace.frames.length) pos = 0;
  playing = true;
  by("play").title = "Pause";
  by("play").innerHTML = I("pause") + "Pause";
  by("play").setAttribute("aria-label", "Pause");
  timer = setInterval(() => {
    pos++;
    paint();
    if (pos >= trace.frames.length) pause();
  }, 450 / speed);
}
function seek(v) {
  pause();
  if (!trace) return;
  pos = clamp(v, 0, trace.frames.length);
  paint();
}
async function execute(first = false) {
  clearTimeout(deferred);
  pause();
  let key = ++version,
    started = now(),
    c = current;
  by("failure").textContent = "";
  for (let k of ["compare", "export", "play"]) by(k).disabled = true;
  let record = {
    id: crypto.randomUUID(),
    at: Date.now(),
    lab: c.id,
    name: c.title,
    params: params(),
  };
  try {
    let cold = !worker;
    let data = await ask({ id: c.id, t: c.t, values, gpu: gpuEnabled });
    record.cold = cold;
    if (key !== version) return;
    let recv = now();
    trace = data;
    pos =
      first && c.id === 1
        ? min(10, data.frames.length)
        : first && c.id === 233
          ? C(data.frames.length / 2)
          : data.frames.length;
    by("scrub").max = trace.frames.length;
    by("legend").innerHTML = c.id <= 10 ? "" : legend(labData.metrics);
    by("details").innerHTML = panel(
      "Metric summary",
      "dashboard",
      table(
        ["Metric", "Minimum", "Mean", "Maximum", "Final"],
        data.stats.map((a, j) => [
          labData.metrics[j],
          ...a.map(mv),
          mv(data.frames.at(-1).m[j]),
        ]),
      ),
    );
    paint();
    by("chart").getBoundingClientRect();
    let end = now();
    Object.assign(record, {
      total: end - started,
      compute: data.compute,
      worker: data.worker,
      init: data.init,
      transfer: max(0, recv - started - data.worker),
      gpu: data.gpuMs,
      render: end - recv,
      bytes: data.bytes,
      steps: data.frames.length,
      hit: !!data.hit,
      backend: data.backend,
      metrics: Object.fromEntries(
        labData.metrics.map((n, i) => [n, data.frames.at(-1).m[i]]),
      ),
    });
    latestRun = record;
    track(record);
    by("backend").innerHTML =
      I("bolt") +
      "Local · " + esc(data.backend) +
      " · " +
      (data.hit ? "Cached · " : "") +
      mv(record.total) +
      " ms";
    for (let k of ["compare", "export", "play"]) by(k).disabled = false;
  } catch (err) {
    if (key !== version) return;
    by("failure").textContent = err.message;
    by("step").textContent = "Check inputs";
    trace = null;
    for (let id of ["stats", "state", "details", "chart", "backend"])
      by(id).innerHTML = "";
    track({ ...record, error: err.message });
  }
}
function table(cols, rows, raw = false) {
  return (
    '<div class="scroll"><table><thead><tr>' +
    cols.map((s) => "<th>" + esc(s) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (r) =>
          "<tr>" +
          r.map((v) => "<td>" + (raw ? v : esc(v)) + "</td>").join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}
function legend(names) {
  return (
    '<div class="chartkey">' +
    names
      .map(
        (s, i) =>
          '<span class="key"><i class="dot" style="background:' +
          colors[i] +
          '"></i>' +
          esc(s) +
          "</span>",
      )
      .join("") +
    "</div>"
  );
}
function spark(v, color, j) {
  let lo = min(...v, 0),
    span = max(...v) - lo || 1,
    pts = compact(
      v,
      150,
      (x, i) =>
        [(i * 150) / max(v.length - 1, 1), 29 - (25 * (x - lo)) / span].join(
          ",",
        ),
      (x) => x,
    ).join(" ");
  return (
    '<svg viewBox="0 0 150 32" preserveAspectRatio="none"><defs><linearGradient id="s' +
    j +
    '" x2="0" y2="1"><stop stop-color="' +
    color +
    '" stop-opacity=".25"/><stop offset="1" stop-color="' +
    color +
    '" stop-opacity=".01"/></linearGradient></defs><polygon points="0,32 ' +
    pts +
    ' 150,32" fill="url(#s' +
    j +
    ')"/><polyline points="' +
    pts +
    '" fill="none" stroke="' +
    color +
    '" stroke-width="1.8" vector-effect="non-scaling-stroke"/></svg>'
  );
}
function stat(label, num, unit = "", extra = "") {
  return (
    '<div class="stat"><span>' +
    esc(label) +
    "</span><strong>" +
    esc(num) +
    " <em>" +
    esc(unit) +
    "</em></strong>" +
    extra +
    "</div>"
  );
}
function chart(el, frames, at, cpu, names) {
  let w = el.clientWidth || 640,
    h = el.clientHeight || 260,
    left = 53,
    right = w - 23,
    top = 36,
    bottom = h - 34,
    n = frames.length,
    x = (i) => left + ((right - left) * i) / n;
  let out = "",
    text = (x, y, s, col = "#909bad", anchor = "middle", extra = "") =>
      '<text x="' +
      x +
      '" y="' +
      y +
      '" text-anchor="' +
      anchor +
      '" fill="' +
      col +
      '" ' +
      extra +
      ">" +
      esc(s) +
      "</text>",
    line = (x, y, a, b, c = "#272d37", ex = "") =>
      '<line x1="' +
      x +
      '" x2="' +
      a +
      '" y1="' +
      y +
      '" y2="' +
      b +
      '" stroke="' +
      c +
      '" ' +
      ex +
      "/>";
  let stride = max(1, C(n / max(3, F((right - left) / 43))));
  for (let i = 0; i <= n; i += stride)
    out +=
      line(x(i), top, x(i), bottom, "#2d333f", 'stroke-dasharray="3 4"') +
      text(x(i), bottom + 21, i);
  if (cpu) {
    let m = frames[0].state.length,
      r = (bottom - top) / m;
    for (let j = 0; j < m; j++) {
      let y = top + j * r,
        c = colors[j],
        bh = min(32, r * 0.7);
      out +=
        text(
          25,
          y + r / 2 + 4,
          "P" + (j + 1),
          c,
          "middle",
          'font-weight="bold"',
        ) + line(left, y + r, right, y + r, "#242933");
      for (let i = 0; i < n; ) {
        if (!frames[i].lanes.includes(j)) {
          i++;
          continue;
        }
        let a = i++;
        while (i < n && frames[i].lanes.includes(j)) i++;
        let bw = max(1, x(i) - x(a) - 3);
        out +=
          '<rect x="' +
          (x(a) + 1.5) +
          '" y="' +
          (y + (r - bh) / 2) +
          '" width="' +
          bw +
          '" height="' +
          bh +
          '" rx="' +
          min(5, bw / 3) +
          '" fill="' +
          c +
          '" fill-opacity="' +
          (a < at ? 1 : 0.66) +
          '" stroke="' +
          c +
          '" stroke-opacity=".9"><title>Process ' +
          (j + 1) +
          " · " +
          a +
          "–" +
          i +
          "</title></rect>";
        if (bw > 31)
          out += text(
            (x(a) + x(i)) / 2,
            y + r / 2 + 4,
            "P" + (j + 1),
            "#0c1421",
            "middle",
            'font-weight="bold"',
          );
      }
    }
  } else {
    let lo = min(0, ...frames.map((f) => min(...f.m))),
      hi = max(1, ...frames.map((f) => max(...f.m))),
      y = (v) => bottom - ((bottom - top) * (v - lo)) / (hi - lo);
    for (let j = 0; j <= 4; j++) {
      let v = lo + ((hi - lo) * j) / 4;
      out +=
        line(left, y(v), right, y(v)) +
        text(
          left - 7,
          y(v) + 4,
          axisFormatter.format(v),
          "#8c97a8",
          "end",
          'font-size="11"',
        );
    }
    names.forEach((_, j) => {
      let p = compact(
        frames,
        w,
        (f, i) => x(i + 1) + "," + y(f.m[j]),
        (f) => f.m[j],
      ).join(" ");
      if (!j)
        out +=
          '<polygon fill="' +
          colors[j] +
          '" fill-opacity=".08" points="' +
          x(1) +
          "," +
          bottom +
          " " +
          p +
          " " +
          right +
          "," +
          bottom +
          '"/>';
      out +=
        '<polyline points="' +
        p +
        '" stroke="' +
        colors[j] +
        '" fill="none" stroke-width="2.3" stroke-linejoin="round"/>';
      if (at)
        out +=
          '<circle cx="' +
          x(at) +
          '" cy="' +
          y(frames[at - 1].m[j]) +
          '" r="4" fill="' +
          colors[j] +
          '" stroke="#141921"/>';
    });
  }
  let cx = x(at),
    mint = "#59e5ba",
    tx = clamp(cx, 26, w - 28);
  out +=
    line(cx, 26, cx, bottom + 2, mint, 'stroke-width="1.5"') +
    '<rect x="' +
    (tx - 23) +
    '" y="6" width="46" height="21" rx="5" fill="' +
    mint +
    '"/>' +
    text(
      tx,
      21,
      (cpu ? "t" : "#") + " " + at,
      "#082820",
      "middle",
      'font-weight="bold" font-size="12"',
    );
  el.innerHTML =
    '<svg viewBox="0 0 ' +
    w +
    " " +
    h +
    '" role="img" aria-label="' +
    (cpu ? "Process execution by tick" : "Metric values by step") +
    '">' +
    out +
    "</svg>";
}
function visualState(f) {
  if (!pos) return "";
  const id = current.id;
  if (id === 233)
    return (
      '<div class="pe" style="--n:' +
      f.state.length +
      '">' +
      f.state
        .map((row) =>
          Array.from(row.replace(/ /g, ""))
            .map((x) => '<i class="' + (x === "■" ? "on" : "") + '"></i>')
            .join(""),
        )
        .join("") +
      "</div><small>Lit cells are active processing elements.</small>"
    );
  if (id === 43 || id === 42 || id === 44 || id === 45) {
    let map = R(32, (i) =>
      id === 43
        ? f.state[i] === "–"
          ? null
          : i
        : id === 42
          ? f.state[i]
          : i >= pos
            ? null
            : id === 44
              ? F((i * values[0] + values[1]) / 8)
              : (i * (values[0] + values[1])) % 32,
    );
    return (
      '<div class="lanes">' +
      map
        .map(
          (v, i) =>
            '<span title="Lane ' +
            i +
            '" style="' +
            (v == null
              ? ""
              : "background:" +
                colors[(typeof v === "number" ? v : i) % 8] +
                "30;color:" +
                colors[(typeof v === "number" ? v : i) % 8]) +
            '">' +
            (v == null ? "–" : esc(v)) +
            "</span>",
        )
        .join("") +
      "</div><small>" +
      {
        42: "Thread coordinates",
        43: "Active lanes",
        44: "Sector ID by lane",
        45: "Bank ID by lane",
      }[id] +
      " · lanes 0–31 in row order</small>"
    );
  }
  if ([13, 14, 16, 17, 175].includes(id))
    return (
      '<div class="lanes">' +
      R(
        values[0],
        (i) =>
          '<span class="' +
          (f.state[i] ? "good" : "") +
          '">' +
          esc(f.state[i] ?? "–") +
          "</span>",
      ).join("") +
      "</div><small>Slot contents in index order</small>"
    );
  if (id === 76 || id === 75 || id === 77 || id === 80)
    return (
      '<div class="chips">' +
      f.state
        .map(
          (t) =>
            '<span class="chip" style="color:' +
            (/left/.test(t)
              ? colors[1]
              : /needs/.test(t)
                ? colors[3]
                : /retired/.test(t)
                  ? colors[0]
                  : "#8997ab") +
            '">' +
            esc(t) +
            "</span>",
        )
        .join("") +
      "</div>"
    );
  return (
    '<div class="chips">' +
    f.state.map((s) => '<span class="chip">' + esc(s) + "</span>").join("") +
    "</div>"
  );
}
function paint() {
  if (!trace || !by("chart")) return;
  let a = trace.frames,
    n = a.length,
    f = a[max(0, pos - 1)],
    cpu = current.id <= 10;
  by("scrub").value = pos;
  by("scrub").style.setProperty("--pos", pct(pos, n) + "%");
  by("position").textContent = pos + " / " + n;
  by("step").innerHTML =
    (cpu ? "T = " : "Step ") +
    pos +
    " <b>" +
    (cpu ? "ticks" : "of " + n) +
    "</b>";
  by("prev").disabled = !pos;
  by("next").disabled = pos >= n;
  chart(by("chart"), a, pos, cpu, labData.metrics);
  let ix = cpu ? [4, 1, 2, 3] : R(labData.metrics.length);
  by("stats").innerHTML = ix
    .map((j, k) => {
      let name = labData.metrics[j];
      return stat(
        cpu && j === 4 ? "CPU utilization" : name,
        mv(pos ? f.m[j] : 0),
        cpu ? (j === 4 ? "%" : "ticks") : "",
        spark(
          [0, ...a.slice(0, pos).map((x) => x.m[j])],
          colors[[1, 0, 2, 3, 4][k]],
          k,
        ),
      );
    })
    .join("");
  let event =
    '<div class="event">' +
    I("terminal") +
    esc(pos ? f.text : "Ready to start") +
    "</div>";
  if (cpu) {
    let rows = f.state.map((s, i) => {
      let [p, t, b, r, w, start, end, status] = s.split("|");
      if (!pos) {
        r = b;
        w = 0;
        status = +t ? "New" : "Ready";
      }
      return [
        '<span class="pid"><i class="dot" style="background:' +
          colors[i] +
          '"></i>' +
          p +
          "</span>",
        t,
        b,
        r,
        w,
        '<span class="' +
          (status === "Running" ? "good" : "") +
          '">' +
          status +
          "</span>",
      ];
    });
    by("state").innerHTML = panel(
      "Process state",
      "table",
      table(
        ["Process", "Arrival", "Burst", "Remaining", "Wait", "Status"],
        rows,
        true,
      ) + event,
      '<span class="small">' + rows.length + " processes</span>",
    );
  } else
    by("state").innerHTML = panel(
      "Current state",
      "terminal",
      '<div class="pad"><div class="txt">' +
        esc(pos ? f.text : "Initial state") +
        "</div>" +
        visualState(f) +
        "</div>" +
        table(
          ["Step", ...labData.metrics],
          a
            .slice(max(0, pos - 5), pos)
            .map((v, i) => [max(0, pos - 5) + i + 1, ...v.m.map(mv)]),
        ),
    );
}
function compare() {
  let base = trace,
    c = current,
    b = [...values],
    v = labData;
  if (v.inputs[0].opts) b[0] = (b[0] + 1) % v.inputs[0].opts.length;
  else if (!v.inputs[0].text)
    b[0] =
      b[0] === v.inputs[0].h
        ? v.inputs[0].l
        : min(v.inputs[0].h, b[0] + max(1, v.inputs[0].step));
  openModal(
    "Compare configurations",
    '<p>A keeps your current inputs. Adjust B and compare the final metrics.</p><div id="bfields" class="cards">' +
      fields(v, b, false, "b") +
      '</div><button class="solid" id="compareNow">Run comparison</button><div class="error" id="cmpErr"></div><div id="cmp"></div>',
    true,
  );
  v.inputs.forEach((o, i) => {
    let n = by("bv" + i + "n"),
      el = by("bv" + i);
    if (n) {
      el.oninput = () => {
        n.value = el.value;
        el.style.setProperty(
          "--pos",
          ((el.value - o.l) * 100) / (o.h - o.l) + "%",
        );
      };
      n.onchange = () => {
        el.value = readNum(n.value, o);
        el.oninput();
      };
    }
  });
  by("compareNow").onclick = async () => {
    let div = by("cmp");
    by("cmpErr").textContent = "";
    try {
      let other = v.inputs.map((o, i) =>
          o.text ? by("bv" + i).value : +by("bv" + i).value,
        ),
        d = await ask({ id: c.id, t: c.t, values: other, gpu: gpuEnabled });
      if (!div.isConnected) return;
      div.innerHTML =
        '<div class="cards">' +
        ["A · Current", "B · Alternative"]
          .map((s, i) =>
            panel(
              s,
              "chart",
              '<div id="ch' + i + '" class="chart"><svg></svg></div>',
            ),
          )
          .join("") +
        "</div>" +
        (c.id <= 10 ? "" : legend(v.metrics)) +
        table(
          ["Final metric", "A", "B", "B − A"],
          v.metrics.map((n, i) => {
            let x = base.frames.at(-1).m[i],
              y = d.frames.at(-1).m[i];
            return [n, mv(x), mv(y), mv(y - x)];
          }),
        );
      [base, d].forEach((r, i) =>
        chart(by("ch" + i), r.frames, r.frames.length, c.id <= 10, v.metrics),
      );
      div.scrollIntoView({ block: "nearest" });
    } catch (e) {
      by("cmpErr").textContent = e.message;
    }
  };
  by("compareNow").click();
}
function showDashboard() {
  document.title = "Dashboard · Systems Playground";
  by("main").innerHTML =
    '<div class="dashboard"><div class="spread"><h1>Performance dashboard</h1>' +
    '<div class="tools">' +
    btn("bench", "Benchmark", "bolt") +
    btn("report", "Export runs", "download") +
    "</div>" +
    '</div><p class="sub">All computations run in this browser. History covers the last 300 primary runs on this device. Comparisons and playback are excluded.</p><div class="tools"><select aria-label="Simulator filter" id="labfilter"><option value="">All simulators</option>' +
    [...new Map(historyLog.map((r) => [r.lab, r.name])).entries()]
      .map(([id, n]) => '<option value="' + id + '">' + esc(n) + "</option>")
      .join("") +
    '</select><select aria-label="Run filter" id="hitfilter"><option>All runs</option><option>Fresh computations</option><option>Cache hits</option><option>Failures</option><option>Cold worker</option><option>Warm worker</option></select><select aria-label="Time range" id="rangefilter"><option>All time</option><option>Last hour</option><option>Last 24 hours</option></select><button id="clear">Clear history</button></div><div id="reportView"></div></div>';
  by("bench").onclick = benchmark;
  function show() {
    let set = historyLog.filter(
        (r) =>
          (!by("labfilter").value || String(r.lab) === by("labfilter").value) &&
          [
            true,
            !r.error && !r.hit,
            r.hit,
            !!r.error,
            r.cold,
            !r.cold && !r.hit && !r.error,
          ][by("hitfilter").selectedIndex] &&
          Date.now() - r.at <
            [Infinity, 36e5, 864e5][by("rangefilter").selectedIndex],
      ),
      a = set.filter((r) => !r.error),
      v = a.map((r) => r.total).sort((a, b) => a - b),
      p = (x) => v[C(x * v.length) - 1] || 0,
      mean = (k) => avg(a.map((r) => r[k])),
      rate = pct(a.filter((r) => r.hit).length, a.length),
      fresh = a.filter((r) => !r.hit);
    by("report").onclick = () =>
      download("performance.json", { session: telemetry, runs: set });
    let div = by("reportView");
    div.innerHTML =
      '<div class="stats">' +
      [
        ["Runs", set.length, ""],
        ["Median latency", p(0.5), "ms"],
        ["p95 latency", p(0.95), "ms"],
        ["p99 latency", p(0.99), "ms"],
        ["Cache hit rate", rate, "%"],
        ["Failures", set.length - a.length, ""],
      ]
        .map(([l, v, u]) => stat(l, mv(v), u))
        .join("") +
      "</div>";
    if (!set.length) {
      div.innerHTML +=
        '<p class="pad">No matching runs. Open a simulator or change your filters.</p>';
      return;
    }
    let history = a.slice(0, 60).reverse(),
      names = ["Total ms", "Compute ms", "Render ms"];
    if (a.length) {
      div.innerHTML +=
        panel(
          "Recent latency",
          "chart",
          legend(names) + '<div class="chart" id="perf"><svg></svg></div>',
          "<small>Last " + history.length + " successful runs</small>",
        ) +
        '<div class="cards">' +
        panel(
          "Average latency breakdown",
          "time",
          table(
            ["Stage", "Mean ms"],
            [
              ["Runtime startup", "init"],
              ["Compute incl. GPU", "compute"],
              ["Worker overhead", "extra"],
              ["Dispatch & transfer", "transfer"],
              ["Render & layout", "render"],
              ["Total", "total"],
            ].map(([n, k]) => [
              n,
              mv(
                k === "extra"
                  ? max(0, mean("worker") - mean("init") - mean("compute"))
                  : mean(k),
              ),
            ]),
          ),
        ) +
        panel(
          "Throughput and resources",
          "bolt",
          table(
            ["Signal", "Value"],
            [
              ["Mean steps", mv(mean("steps"))],
              [
                "Fresh steps / s",
                sum(fresh.map((r) => r.compute))
                  ? mv(
                      (1000 * sum(fresh.map((r) => r.steps))) /
                        sum(fresh.map((r) => r.compute)),
                    )
                  : "—",
              ],
              ["Mean trace size", mv(mean("bytes") / 1024) + " KiB"],
              ["WebGPU runs", fresh.filter((r) => r.gpu).length],
              [
                "Session long tasks",
                PerformanceObserver.supportedEntryTypes.includes("longtask")
                  ? telemetry.long
                  : "Unavailable",
              ],
              [
                "Session JS heap",
                performance.memory
                  ? mv(performance.memory.usedJSHeapSize / 1048576) + " MiB"
                  : "Unavailable",
              ],
            ],
          ),
        ) +
        "</div>";
      chart(
        by("perf"),
        history.map((r) => ({ m: [r.total, r.compute, r.render] })),
        history.length,
        false,
        names,
      );
    }
    div.innerHTML += pageMetrics();
    div.innerHTML +=
      panel(
        "Run history",
        "table",
        table(
          [
            "Time",
            "Simulator",
            "Runtime",
            "Total ms",
            "Compute ms",
            "Steps",
            "Trace KiB",
            "Inspect",
          ],
          set.map((r, i) => [
            esc(new Date(r.at).toLocaleString()),
            esc(r.name),
            esc(
              r.error
                ? "Failed"
                : r.hit
                  ? "Cache"
                  : r.cold
                    ? "Cold · " + r.backend
                    : r.backend,
            ),
            ...(r.error
              ? ["—", "—", "—", "—"]
              : [mv(r.total), mv(r.compute), r.steps, mv(r.bytes / 1024)]),
            '<button class="smallbtn" data-run="' + i + '">Details</button>',
          ]),
          true,
        ),
      ) +
      '<p class="note">Timing ends at synchronous DOM layout and excludes screen paint. Dispatch includes worker startup, queueing and data transfer. Trace size measures serialized JSON. Percentiles use nearest rank. Values under timer resolution may read zero. Heap and long tasks reflect the current page session.</p>';
    all("[data-run]").forEach(
      (b) =>
        (b.onclick = () => {
          let r = set[b.dataset.run];
          openModal(
            r.name,
            (r.error
              ? '<div class="error">' + esc(r.error) + "</div>"
              : table(
                  ["Modeled metric", "Final value"],
                  Object.entries(r.metrics),
                ) +
                "<p>Measured " +
                mv(r.total) +
                " ms · " +
                esc(r.backend) +
                (r.hit ? " · cached" : "") +
                "</p>") +
              table(["Parameter", "Value"], Object.entries(r.params)) +
              (entries().some((c) => c.id === r.lab)
                ? '<a class="btn" href="#' + r.lab + '">Open simulator</a>'
                : ""),
          );
        }),
    );
  }
  all(".dashboard select").forEach((s) => (s.onchange = show));
  show();
  by("clear").onclick = () =>
    openModal(
      "Clear all run history?",
      '<p>Saved simulators will stay on this device.</p><button id="confirm">Clear all runs</button>',
    ) ||
    (by("confirm").onclick = async () => {
      try {
        if (db) await store("runs", "clear");
      } catch {
        by("confirm").textContent = "Storage unavailable. Retry";
        return;
      }
      historyLog = [];
      by("modal").close();
      showDashboard();
    });
}
const guide =
  "<details><summary>" +
  I("code") +
  'Format and upload instructions</summary><ol><li>Download the example and edit it as UTF-8 JSON, up to 64 KiB. Keep the exact field names.</li><li>Place <code>simulator.json</code> in the root of a public GitHub repository on its default branch, then paste the repository link above. Or choose the file directly.</li><li>Use 2–500 steps, 1–8 integer inputs (±1 million), 1–12 numeric state fields and 1–5 metrics. Give each input its own label and each metric its own label. Use unique lowercase identifiers up to 24 characters. Start with a letter. Digits and underscores are allowed.</li><li>Write expressions as JSON arrays with the operator first. Use variables, numeric constants, or <code>tick</code> starting at 1. All next values read the previous state. Metrics read the updated state.</li><li>Binary operators are <code>+ - * / % min max &lt; &gt; =</code>. Unary operators are <code>floor ceil abs</code>. Use <code>["if", test, yes, no]</code> for conditions. Keep expressions within 14 nested levels, 600 total nodes, and results within ±10¹⁵. Initial values and constants must be within ±10⁹.</li></ol><pre>' +
  esc(JSON.stringify(template, null, 2)) +
  "</pre></details>";
function add(d = current?.d || 0, old = null) {
  openModal(
    old ? "Refresh simulator" : "Add simulator",
    '<div class="field"><label for="section">Section</label><select id="section">' +
      domains
        .map(
          (n, i) =>
            '<option value="' +
            i +
            '" ' +
            (d === i ? "selected" : "") +
            ">" +
            esc(n) +
            "</option>",
        )
        .join("") +
      '</select></div><div class="tabs"><button id="viaGit" class="solid">GitHub repository</button><button id="viaFile">JSON file</button></div><div id="source"></div><p class="small">The app reads simulator.json as data. The validated copy stays in this browser profile until removed or site data is cleared. Refresh manually to pull changes.</p><div class="row"><button id="example">' +
      I("download") +
      'Download template</button><button id="testExample">Try example</button></div>' +
      guide +
      '<div class="error" role="alert" id="importErr"></div><button id="save" class="solid">' +
      (old ? "Validate and replace" : "Validate and add") +
      "</button>",
  );
  let local = false,
    busy = false;
  function choose(v) {
    if (busy) return;
    local = v;
    by("viaGit").classList.toggle("solid", !v);
    by("viaFile").classList.toggle("solid", v);
    by("source").innerHTML = v
      ? '<label class="field">Select simulator.json<input type="file" accept=".json,application/json" id="file"></label>'
      : '<label class="field">Public repository URL<input id="url" type="url" placeholder="https://github.com/owner/repository" value="' +
        esc(old?.url || "") +
        '"></label>';
    by("importErr").textContent = "";
  }
  choose(false);
  by("viaGit").onclick = () => choose(false);
  by("viaFile").onclick = () => choose(true);
  by("example").onclick = () => download("simulator.json", template);
  async function install(demo) {
    if (busy) return;
    let err = by("importErr"),
      save = by("save"),
      d = +by("section").value;
    save.disabled = true;
    busy = true;
    save.textContent = "Validating…";
    err.textContent = "";
    try {
      let url = "",
        raw;
      if (demo) raw = JSON.stringify(template);
      else if (local) {
        let f = by("file").files[0];
        if (!f) fail("Choose a JSON file.");
        if (f.size > 65536) fail("File exceeds 64 KiB");
        if (!/\.json$/i.test(f.name)) fail("Use a .json file");
        raw = await f.text();
      } else {
        url = "https://github.com/" + repoName(by("url").value);
        raw = await repoFetch(url);
      }
      let t;
      try {
        t = JSON.parse(raw);
      } catch (e) {
        fail("Invalid JSON. " + e.message);
      }
      validateImport(t);
      await ask({ t, values: t.inputs.map((o) => o.value), check: true });
      if (!save.isConnected || !by("modal").open) return;
      if (
        installed.some(
          (x) =>
            x.id !== old?.id &&
            x.d === d &&
            (x.t.title.toLowerCase() === t.title.toLowerCase() ||
              (url && x.url.toLowerCase() === url.toLowerCase())),
        )
      )
        fail(
          "Already installed here. Use My simulators to refresh or remove it.",
        );
      let obj = {
        id: old?.id || "custom-" + crypto.randomUUID(),
        d,
        t,
        url,
        at: Date.now(),
      };
      await store("installed", "put", obj);
      installed = [obj, ...installed.filter((x) => x.id !== obj.id)];
      navigator.storage?.persist?.().catch(() => {});
      by("modal").close();
      document.body.classList.remove("open");
      if (location.hash === "#" + obj.id) route();
      else location.hash = obj.id;
      toast("Saved in this browser");
    } catch (e) {
      err.textContent =
        e.message + (old ? " Your existing copy is unchanged." : "");
      err.scrollIntoView({ block: "nearest" });
    } finally {
      busy = false;
      save.disabled = false;
      save.textContent = old ? "Validate and replace" : "Validate and add";
    }
  }
  by("save").onclick = () => install(false);
  by("testExample").onclick = () => install(true);
  if (old) {
    by("testExample").remove();
    by("section").disabled = true;
  }
}
function library() {
  openModal(
    "My simulators",
    "<p>" +
      esc(
        globalError ||
          "Saved in this browser. Download the JSON file to back up a simulator or transfer it to another device.",
      ) +
      '</p><button id="another">' +
      I("plus") +
      "Add simulator</button>" +
      installed
        .map(
          (x, j) =>
            '<div class="record"><h3>' +
            esc(x.t.title) +
            "</h3><small>" +
            esc(domains[x.d]) +
            " · " +
            esc(new Date(x.at).toLocaleDateString()) +
            '</small><div class="txt">' +
            esc(x.url || "Local JSON") +
            '</div><div class="tools"><button data-open="' +
            j +
            '">Open</button><button data-save="' +
            j +
            '">Backup</button><button data-refresh="' +
            j +
            '">' +
            (x.url ? "Refresh" : "Replace") +
            '</button><button data-remove="' +
            j +
            '" class="warn">Remove</button></div></div>',
        )
        .join(""),
  );
  by("another").onclick = () => add();
  all("[data-open]").forEach(
    (b) =>
      (b.onclick = () => {
        location.hash = installed[b.dataset.open].id;
        by("modal").close();
      }),
  );
  all("[data-save]").forEach(
    (b) =>
      (b.onclick = () =>
        download("simulator.json", installed[b.dataset.save].t)),
  );
  all("[data-refresh]").forEach(
    (b) =>
      (b.onclick = () => {
        let x = installed[b.dataset.refresh];
        add(x.d, x);
        if (!x.url) by("viaFile").click();
      }),
  );
  all("[data-remove]").forEach(
    (b) =>
      (b.onclick = async () => {
        if (b.textContent === "Remove") {
          b.textContent = "Confirm removal";
          return;
        }
        let x = installed[b.dataset.remove];
        try {
          await store("installed", "delete", x.id);
          installed = installed.filter((t) => t.id !== x.id);
          if (x.id === lastID) {
            lastID = 1;
            if (!dashboard()) location.hash = "1";
            else route();
          }
          tree();
          library();
        } catch (e) {
          b.textContent = e.message;
        }
      }),
  );
}
by("library").onclick = library;
by("import").onclick = () => add();
by("help").onclick = () =>
  openModal(
    "Using Systems Playground",
    '<a class="btn" download href="simulator.json">Download simulator template</a><p>Simulations, benchmarks and exports run on your device. Inputs and results stay in your browser. GitHub is contacted only when you import or refresh a public repository.</p><p>Choose an area and section in the explorer. Each experiment is a simplified educational model. Times and resource budgets are illustrative.</p><p>Change a parameter to recompute the full trace. The opening round-robin example starts at tick 10. Rewind to start at zero, or select a point on the chart. Lines share a numeric axis, so use the metric table for exact values.</p><p><kbd>Space</kbd> Play or pause · <kbd>←</kbd> <kbd>→</kbd> Step · <kbd>/</kbd> Search</p><p>Compare runs another configuration against the same simulator. Export includes the inputs, full trace and browser timing. Dashboard history and custom simulators stay local to this browser profile.</p>' +
      guide,
  );
by("search").oninput = tree;
by("tree").onclick = (e) => {
  let b = e.target.closest("[data-section]");
  if (b) add(+b.dataset.section);
  if (e.target.closest("a")) document.body.classList.remove("open");
};
by("menu").onclick = () => document.body.classList.toggle("open");
by("shade").onclick = () => document.body.classList.remove("open");
window.onhashchange = route;
window.onresize = () => {
  if (!dashboard()) paint();
  else by("labfilter")?.dispatchEvent(new Event("change"));
};
document.addEventListener("keydown", (e) => {
  if (by("modal").open || /INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName))
    return;
  if (e.key === "/") {
    e.preventDefault();
    document.body.classList.add("open");
    by("search").focus();
  } else if (!dashboard() && trace) {
    if (e.code === "Space") {
      e.preventDefault();
      toggle();
    }
    if (e.key === "ArrowLeft") seek(pos - 1);
    if (e.key === "ArrowRight") seek(pos + 1);
  }
});
(async () => {
  try {
    db = await database();
    [installed, historyLog] = await Promise.all([
      store("installed", "getAll"),
      store("runs", "getAll"),
    ]);
    historyLog.sort((a, b) => b.at - a.at);
  } catch {
    globalError =
      "Browser storage unavailable. Built-ins still work, but new imports cannot be saved.";
    toast(globalError);
  }
  route();
})();
// Limit SVG density without losing the high or low sample of each bucket.
function compact(values, width, point, value) {
  if (values.length <= width * 2) return values.map(point);
  let stride = C(values.length / max(1, width)),
    out = [];
  for (let i = 0; i < values.length; i += stride) {
    let low = i,
      high = i;
    for (let k = i + 1; k < min(i + stride, values.length); k++) {
      if (value(values[k]) < value(values[low])) low = k;
      if (value(values[k]) > value(values[high])) high = k;
    }
    for (let k of low === high ? [low] : [min(low, high), max(low, high)])
      out.push(point(values[k], k));
  }
  return out;
}
function pageMetrics() {
  let nav = performance.getEntriesByType("navigation")[0],
    resources = performance.getEntriesByType("resource"),
    paint = performance.getEntriesByName("first-contentful-paint")[0],
    times = resources.filter((r) => r.duration > 0);
  let ct = (t) => (typeof t === "number" && t > 0 ? mv(t) + " ms" : "—");
  return (
    '<div class="cards">' +
    panel(
      "Page load · this session",
      "time",
      table(
        ["Browser measurement", "Value"],
        [
          ["Time to first byte", ct(nav?.responseStart)],
          ["First contentful paint", ct(paint?.startTime)],
          ["DOM ready", ct(nav?.domContentLoadedEventEnd)],
          ["Load complete", ct(nav?.loadEventEnd)],
          ["Longest main-thread task", ct(telemetry.maxTask)],
        ],
      ),
    ) +
    panel(
      "Page resources · this session",
      "network",
      table(
        ["Resource timing", "Value"],
        [
          ["Page requests", resources.length],
          [
            "Network transfer",
            mv(sum(resources.map((r) => r.transferSize)) / 1024) + " KiB",
          ],
          [
            "Decoded size",
            mv(sum(resources.map((r) => r.decodedBodySize)) / 1024) + " KiB",
          ],
          ["Slowest resource", ct(max(0, ...times.map((r) => r.duration)))],
          ["Logical processors", navigator.hardwareConcurrency || "—"],
        ],
      ),
    ) +
    "</div>"
  );
}
function benchmark() {
  let a = entries();
  openModal(
    "Worker benchmark",
    '<p>Run one warm-up followed by repeated trials at the selected simulator’s defaults. These timings include the worker round trip and exclude chart drawing. Benchmark samples stay separate from history.</p><label class="field">Simulator<select id="benchLab">' +
      a
        .map(
          (c, i) =>
            '<option value="' +
            i +
            '" ' +
            (current.id === c.id ? "selected" : "") +
            ">" +
            esc(c.title) +
            "</option>",
        )
        .join("") +
      '</select></label><div class="cards"><label class="field">Trials<select id="benchN"><option>10</option><option selected>30</option><option>100</option></select></label><label class="field">Mode<select id="benchMode"><option>Fresh vs cached</option><option>Fresh only</option><option>Cached only</option></select></label></div><button id="startBench" class="solid">Start benchmark</button><div id="benchView" class="scroll"></div>',
  );
  by("startBench").onclick = async () => {
    let c = a[by("benchLab").value],
      n = +by("benchN").value,
      mode = by("benchMode").selectedIndex,
      el = by("benchView"),
      options = {
        id: c.id,
        values: getLab(c).inputs.map((o) => o.v),
        t: c.t,
        gpu: gpuEnabled,
      },
      runs = [],
      results = [];
    let controls = all("#modal select,#startBench");
    controls.forEach((x) => (x.disabled = true));
    try {
      el.textContent = "Warming up…";
      let warm = await ask(options);
      for (let fresh of mode === 0 ? [true, false] : [mode === 1]) {
        let timings = [],
          steps = [],
          label = fresh ? "Fresh" : "Cached";
        for (let i = 0; i < n; i++) {
          if (!el.isConnected || !by("modal").open) return;
          if (i % 5 === 0) el.textContent = label + " · " + (i + 1) + " / " + n;
          let t = now(),
            v = await ask({ ...options, fresh }),
            duration = now() - t;
          if (!fresh && !v.hit)
            fail("Trace exceeds cache capacity. Choose Fresh only.");
          timings.push(duration);
          steps.push(v.compute);
          runs.push({
            trial: i + 1,
            mode: label,
            elapsedMs: duration,
            computeMs: v.compute,
            backend: v.backend,
            steps: v.frames.length,
            bytes: v.bytes,
          });
        }
        timings.sort((a, b) => a - b);
        results.push([
          label,
          ...[
            avg(timings),
            timings[C(n * 0.5) - 1],
            timings[C(n * 0.95) - 1],
            timings[C(n * 0.99) - 1],
            avg(steps),
          ].map(mv),
        ]);
      }
      el.innerHTML =
        '<p class="small">' +
        esc(c.title) +
        " · " +
        esc(warm.backend) +
        " · milliseconds</p>" +
        table(["Mode", "Mean", "p50", "p95", "p99", "Compute"], results) +
        '<button id="benchSave">Export samples</button>';
      el.querySelector("button").onclick = () =>
        download("benchmark.json", {
          lab: c.title,
          values: options.values,
          runs,
        });
    } catch (e) {
      el.textContent = e.message;
    } finally {
      controls.forEach((x) => (x.disabled = false));
    }
  };
}
