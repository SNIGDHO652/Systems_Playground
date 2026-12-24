const template = {
  format: "systems-playground/1",
  title: "Packet buffer",
  description: "Observe queue growth when arrivals exceed service capacity.",
  steps: 32,
  inputs: [
    { key: "arrivals", label: "Arrivals", min: 0, max: 16, value: 6 },
    { key: "service", label: "Service", min: 0, max: 16, value: 5 },
  ],
  state: { queue: 0, drops: 0 },
  next: {
    queue: [
      "min",
      20,
      ["max", 0, ["-", ["+", "queue", "arrivals"], "service"]],
    ],
    drops: [
      "+",
      "drops",
      ["max", 0, ["-", ["-", ["+", "queue", "arrivals"], "service"], 20]],
    ],
  },
  metrics: [
    { label: "Buffered", value: "queue" },
    { label: "Dropped", value: "drops" },
  ],
};
const ops = [
  "+",
  "-",
  "*",
  "/",
  "%",
  "min",
  "max",
  "<",
  ">",
  "=",
  "floor",
  "ceil",
  "abs",
  "if",
];
function fail(msg) {
  throw Error(msg);
}
function validate(t) {
  function obj(o, p, keys) {
    if (!o || typeof o !== "object" || Array.isArray(o))
      fail(p + " must be an object");
    if (keys) {
      for (let k of keys)
        if (!Object.hasOwn(o, k)) fail(p + "." + k + " is required");
      for (let k in o)
        if (!keys.includes(k)) fail(p + "." + k + " is not supported");
    }
  }
  function str(s, p, n) {
    if (
      typeof s !== "string" ||
      !s.trim() ||
      s.length > n ||
      /[\x00-\x1f]/.test(s)
    )
      fail(p + " needs 1–" + n + " printable characters");
  }
  function arr(a, p, n) {
    if (!Array.isArray(a) || !a.length || a.length > n)
      fail(p + " needs 1–" + n + " entries");
  }
  let names = new Set(["tick"]),
    nodes = 0;
  function key(k, p) {
    if (
      !/^[a-z][a-z0-9_]{0,23}$/.test(k) ||
      names.has(k) ||
      k in Object.prototype
    )
      fail(p + " must be a unique lowercase identifier");
    names.add(k);
  }
  obj(t, "simulator", Object.keys(template));
  if (t.format !== template.format) fail("format must be " + template.format);
  str(t.title, "title", 60);
  str(t.description, "description", 250);
  if (!Number.isInteger(t.steps) || t.steps < 2 || t.steps > 500)
    fail("steps must be an integer from 2 to 500");
  arr(t.inputs, "inputs", 8);
  arr(t.metrics, "metrics", 5);
  t.inputs.forEach((o, i) => {
    let p = "inputs[" + i + "]";
    obj(o, p, ["key", "label", "min", "max", "value"]);
    str(o.key, p + ".key", 24);
    key(o.key, p + ".key");
    str(o.label, p + ".label", 32);
    if (
      ![o.value, o.min, o.max].every(
        (v) => Number.isInteger(v) && Math.abs(v) <= 1000000,
      ) ||
      o.min >= o.max ||
      o.value < o.min ||
      o.value > o.max
    )
      fail(p + " needs integer min < max and value in range (±1,000,000)");
  });
  obj(t.state, "state");
  let keys = Object.keys(t.state);
  arr(keys, "state", 12);
  obj(t.next, "next", keys);
  function expr(v, p, d = 0) {
    if (++nodes > 600 || d > 14) fail(p + " exceeds expression limits");
    if (typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 1e9)
      return;
    if (typeof v === "string" && names.has(v)) return;
    if (!Array.isArray(v) || !ops.includes(v[0]))
      fail(p + " has an unknown variable or operation");
    let i = ops.indexOf(v[0]);
    if (v.length !== (i === 13 ? 4 : i > 9 ? 2 : 3))
      fail(p + " has the wrong operand count for " + v[0]);
    v.slice(1).forEach((a, j) => expr(a, p + "[" + (j + 1) + "]", d + 1));
  }
  for (let k of keys) {
    key(k, "state." + k);
    if (!Number.isFinite(t.state[k]) || Math.abs(t.state[k]) > 1e9)
      fail("state." + k + " must be a finite number within ±1 billion");
  }
  for (let k of keys) expr(t.next[k], "next." + k);
  t.metrics.forEach((m, i) => {
    let p = "metrics[" + i + "]";
    obj(m, p, ["label", "value"]);
    str(m.label, p + ".label", 32);
    expr(m.value, p + ".value");
  });
  return t;
}
// Older manifests may have reused a display name. Keep them playable even
// when the original label is already present in a dashboard record.
function displayLabels(items, field, strict = false) {
  const used = new Set();
  const reserved = new Set(items.map(({ label }) => label.trim()));
  return items.map(({ label }, index) => {
    const base = label.trim();
    let name = base, suffix = 2;
    if (used.has(base)) {
      if (strict) fail(field + "[" + index + "].label repeats “" + base + "”. Give each " +
        (field === "inputs" ? "input" : "metric") + " a different label.");
      do {
        name = base + " (" + suffix++ + ")";
      } while (used.has(name) || reserved.has(name));
    }
    used.add(name);
    return name;
  });
}
function validateImport(t) {
  validate(t);
  displayLabels(t.inputs, "inputs", true);
  displayLabels(t.metrics, "metrics", true);
  return t;
}
function custom(t, values) {
  validate(t);
  let state = { ...t.state },
    env = {},
    out = [];
  t.inputs.forEach((o, i) => (env[o.key] = values[i] ?? o.value));
  function calc(v) {
    if (typeof v === "number") return v;
    if (typeof v === "string") return env[v];
    let i = ops.indexOf(v[0]),
      a = calc(v[1]);
    if (i === 13) return calc(a ? v[2] : v[3]);
    let b = i < 10 ? calc(v[2]) : 0;
    if ((i === 3 || i === 4) && b === 0)
      fail("Division or modulo by zero at tick " + env.tick);
    let n = W.op
      ? W.op(i, a, b)
      : [
          a + b,
          a - b,
          a * b,
          a / b,
          a % b,
          Math.min(a, b),
          Math.max(a, b),
          +(a < b),
          +(a > b),
          +(a === b),
          Math.floor(a),
          Math.ceil(a),
          Math.abs(a),
        ][i];
    if (!Number.isFinite(n) || Math.abs(n) > 1e15)
      fail("Numeric limit at tick " + env.tick);
    return n;
  }
  for (let i = 1; i <= t.steps; i++) {
    Object.assign(env, state, { tick: i });
    for (let k of Object.keys(state)) state[k] = calc(t.next[k]);
    Object.assign(env, state);
    out.push({
      text: "Tick " + i,
      m: t.metrics.map((m) => fmt(calc(m.value))),
      state: Object.keys(state).map((k) => k + " = " + fmt(state[k])),
    });
  }
  return out;
}
