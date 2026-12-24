lab(
  51,
  "Gate:AND/OR/XOR/NAND/NOR/XNOR|Delay (ns):3:1:10",
  "A|B|Output",
  (e, g, d) =>
    R(4, (i) => {
      let a = i >> 1,
        b = i % 2,
        o = [a & b, a | b, a ^ b][g % 3] ^ +(g > 2);
      e("Stable after " + d + " ns", [a, b, o], [a, b, "Out " + o]);
    }),
);
const ab = "A:23:0:255|B:13:0:255";
lab(
  52,
  ab + "|Design:Ripple/Lookahead",
  "Sum bits|Carry|Gate depth",
  (e, a, b, p) => {
    let c = 0,
      s = 0;
    R(8, (i) => {
      let x = ((a >> i) & 1) + ((b >> i) & 1) + c;
      c = x >> 1;
      s |= (x & 1) << i;
      e(
        "Bit " + i,
        [s, c, p ? 2 * C(L(i + 1)) + 2 : 2 * (i + 1)],
        [bin(s), "Carry " + c],
      );
    });
  },
  "Illustrative prefix-tree and ripple depth estimates.",
);
lab(
  53,
  ab + "|Operation:Add/Subtract/AND/OR/XOR",
  "Result|Carry or borrow|Signed overflow",
  (e, a, b, p) => {
    let v = [a + b, a - b, a & b, a | b, a ^ b][p],
      x = (a << 24) >> 24,
      y = (b << 24) >> 24,
      z = [x + y, x - y, 0, 0, 0][p];
    e("Load operands", [0, 0, 0], [bin(a), bin(b)]);
    e(
      "Commit 8-bit result",
      [v & 255, +(v > 255 || v < 0), +(z < -128 || z > 127)],
      [bin(v)],
    );
  },
);
for (let id of [54, 55])
  lab(
    id,
    ab,
    "Product|Shifted operand|Adds or subs",
    (e, a, b) => {
      let s = 0,
        n = 0;
      if (id === 55) a = (a << 24) >> 24;
      R(8, (i) => {
        let f =
          id === 54 ? (b >> i) & 1 : (((b << 1) >> i) & 1) - ((b >> i) & 1);
        if (f) n++;
        s += f * (a << i);
        e(
          ["Subtract", "Skip", "Add"][1 + f] + " at bit " + i,
          [s, a << i, n],
          [bin(s, 16)],
        );
      });
    },
    id === 55
      ? "Inputs are 8-bit patterns interpreted as signed two’s complement."
      : "Unsigned operands.",
  );
lab(
  56,
  "Dividend:137:0:255|Divisor:9:1:32|Method:Restoring/Non-restoring",
  "Quotient|Remainder|Operations",
  (e, a, b, p) => {
    let q = 0,
      r = 0,
      n = 0;
    R(8, (i) => {
      r = 2 * r + ((a >> (7 - i)) & 1) + (r < 0 ? b : -b);
      n++;
      q = q * 2 + +(r >= 0);
      if (r < 0 && (!p || i === 7)) {
        r += b;
        n++;
      }
      e("Process bit " + (7 - i), [q, r, n], [bin(q), r]);
    });
  },
);
sweep(
  57,
  "Fraction bits:10:1:18|Value:3.14159:0.001:99:0.00001|Rounding:Nearest/Down/Up",
  "Rounded value|Error ppm|Fraction bits",
  (i, x, p) => {
    let u = 2 ** (F(L(x)) - i),
      r = [round, F, C][p](x / u) * u;
    return [[r, (1e6 * abs(x - r)) / x, i], [r.toPrecision(8)]];
  },
);
lab(
  58,
  "Input bits:@1010101101|Pattern:@101",
  "Matched prefix|Detections",
  (e, s, p) => {
    let a = s.replace(/[^01]/g, "") || "0",
      b = p.replace(/[^01]/g, "") || "0",
      n = 0;
    R(a.length, (i) => {
      let k = min(i + 1, b.length);
      while (k && !a.slice(0, i + 1).endsWith(b.slice(0, k))) k--;
      if (k === b.length) n++;
      e("Read " + a[i], [k, n], [a.slice(0, i + 1), b.slice(0, k)]);
    });
  },
);
sweep(
  59,
  "Transition tick:16:1:30|Clock edge:10:1:24|Setup:3:1:8|Hold:2:1:8",
  "Edge distance|Margin|Violation",
  (i, t, s, h) => {
    let m = i < t ? t - i - s : i - t - h;
    return [[abs(t - i), m, +(m < 0)], [m < 0 ? "Unsafe" : "Stable"]];
  },
);
lab(
  60,
  "Logic delays (ns):@4 2 8 5 3|Register cost (ns):1:0:6",
  "Stages|Period ns|MHz",
  (e, s, d) => {
    let a = seq(s);
    R(a.length, (i) => {
      let q = [...a.slice(0, i), sum(a.slice(i))],
        t = max(...q) + d;
      e("Partition after " + i + " gates", [i + 1, t, 1000 / max(0.01, t)], q);
    });
  },
);
