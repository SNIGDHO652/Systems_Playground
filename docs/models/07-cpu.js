lab(61, "Initial R0:3:0:99|Immediate:5:1:25", "PC|R0|R1", (e, x, k) => {
  let y = 0;
  ["ADD R0, " + k, "MOV R1, R0", "MUL R1, " + k, "SUB R0, 1"].forEach(
    (op, i) => {
      for (let stage of ["Fetch", "Decode", "Execute"]) {
        if (stage === "Execute") {
          if (!i) x += k;
          if (i === 1) y = x;
          if (i === 2) y *= k;
          if (i === 3) x--;
        }
        e(stage + " · " + op, [i * 4, x, y], [op, stage]);
      }
    },
  );
});
lab(
  62,
  "Opcode:3:0:15|Register:4:0:15|Immediate:27:0:255",
  "Instruction|Bits",
  (e, o, r, x) =>
    [o << 12, (o << 12) | (r << 8), (o << 12) | (r << 8) | x].forEach((v, i) =>
      e(
        "Encode " + ["opcode", "register", "immediate"][i],
        [v, [4, 8, 16][i]],
        [bin(v, 16)],
      ),
    ),
);
lab(
  63,
  "Base:4096:0:65535|Index:6:0:64|Scale:4:1:8|Offset:8:0:255",
  "Address|Added bytes",
  (e, b, i, s, d) =>
    [b, i * s, d].reduce((v, x, j) => {
      e(["Base", "Scaled index", "Displacement"][j], [v + x, x]);
      return v + x;
    }, 0),
);
sweep(
  64,
  "Instruction count:18:1:80|Load every N:3:1:8|Stage ns:2:1:10",
  "Single-cycle ns|Multicycle ns|Loads",
  (i, n, d) => [[5 * i * d, (3 * i + 2 * F(i / n)) * d, F(i / n)]],
  "Loads require five stages, arithmetic requires three. Equal stage delays.",
);
for (let id = 65; id <= 69; id++)
  lab(
    id,
    "Instructions:10:3:24|" +
      [
        "Pipeline depth:5:3:8",
        "Forwarding:Enabled/Disabled",
        "Independent gap:0:0:4",
        "Memory ports:Shared/Split",
        "Resolution stage:3:1:5",
      ][id - 65],
    "Cycles|Bubbles|CPI",
    (e, n, p) => {
      let depth = id === 65 ? p : 5,
        stalls = 0,
        t = 0;
      R(n, (i) => {
        let b = [
          0,
          i % 2 ? p * 2 : 0,
          i % (2 + p) === p + 1 ? max(0, 1 - p) : 0,
          i >= 3 && i % 3 === 0 ? 1 - p : 0,
          i && i % 4 === 0 ? p - 1 : 0,
        ][id - 65];
        t += b + 1;
        stalls += b;
        e(
          "I" + i + " retires after " + b + " bubbles",
          [t + depth - 1, stalls, (t + depth - 1) / (i + 1)],
          R(depth, (j) => "S" + (j + 1) + " @ " + (t + j)),
        );
      });
    },
    [
      "Independent instructions.",
      "Every second instruction consumes the previous ALU result.",
      "A load followed by independent work and a consumer.",
      "A load every three instructions conflicts with fetch.",
      "Every fourth instruction is a mispredicted branch.",
    ][id - 65],
  );
sweep(
  70,
  "Unroll factor:8:1:16|Registers:8:2:32|Elements:64:8:256",
  "Cycles per element|Spills|Branches",
  (i, r, n) => {
    let a = C(n / i),
      b = max(0, 2 * i - r) * a;
    return [[(n + 2 * a + 2 * b) / n, b, a]];
  },
  "Two registers per copy, two ticks for a branch or spill.",
);
