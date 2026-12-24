lab(
  11,
  "Virtual address:13241:0:65535|Page bits:10:6:14|Frame:7:0:63",
  "Virtual page|Offset|Physical address",
  (e, a, b, f) => {
    let v = a >> b,
      o = a % 2 ** b;
    e("Split virtual address", [v, o, 0], [bin(v, 16 - b), bin(o, b)]);
    e("Look up page " + v, [v, o, 0], ["Frame " + f]);
    e(
      "Append the unchanged offset",
      [v, o, f * 2 ** b + o],
      [bin(f, 6), bin(o, b)],
    );
  },
);
lab(
  12,
  "Pages:16:1:64|Page stride:32:1:128",
  "Mapped pages|Leaf tables|Table bytes",
  (e, n, s) => {
    let a = new Set();
    R(n, (i) => {
      a.add(F((i * s) / 128));
      e("Map page " + i * s, [i + 1, a.size, 1024 * (1 + a.size)], [...a]);
    });
  },
  "Two levels, 128 entries per table and 8 bytes per entry.",
);
for (let id of [13, 14, 15, 16, 17, 19]) {
  let s = {
    13: "TLB entries:4:1:16|Stride in words:192:1:2048",
    14: "Frames:3:1:12" + policy + refs,
    15: "Smaller frame count:3:1:10" + refs,
    16: "Frames:4:1:12|Fault cost (µs):80:1:1000" + refs,
    17: "Frames:6:1:24|Processes:3:1:8|Pages per task:3:1:8",
    19: "Page size (KiB):4:1:2048|Allocation (KiB):813:1:8192|TLB entries:16:1:128",
  }[id];
  lab(
    id,
    s,
    id === 15
      ? "FIFO faults|Extra-frame faults|Difference"
      : id === 19
        ? "Pages|Wasted KiB|TLB reach KiB"
        : "Misses|Hit rate %|" +
          (id === 16 ? "Mean µs" : id === 17 ? "Faults per 1k" : "Hits"),
    (e, k, b, c) => {
      if (id === 19) {
        for (let i = 1; i <= 16; i++) {
          let a = C((i * b) / 16);
          e(
            "Allocate " + a + " KiB",
            [C(a / k), C(a / k) * k - a, k * c],
            ["Page size " + k, "Tail " + (a % k)],
          );
        }
        return;
      }
      let a =
          id === 13
            ? R(48, (i) => F(((i * b) % 8192) / 256))
            : id === 17
              ? R(80, (i) => i % (b * c))
              : seq(id === 15 ? b : c),
        other = [];
      if (id === 15)
        pages(a, k + 1, 0, (v, i, h, f, q) => other.push([f, q.slice()]));
      pages(a, k, id === 14 ? b : id === 15 ? 0 : 1, (v, i, h, f, q, old) =>
        e(
          (id === 13 ? "VPN " : "Page ") +
            v +
            (h ? " hit" : " miss") +
            (old != null ? " · evict " + old : ""),
          id === 15
            ? [f, other[i][0], other[i][0] - f]
            : [
                f,
                pct(i + 1 - f, i + 1),
                id === 16
                  ? 0.1 + (b * f) / (i + 1)
                  : id === 17
                    ? (1000 * f) / (i + 1)
                    : i + 1 - f,
              ],
          id === 15 ? ["A " + q.join(" "), "B " + other[i][1].join(" ")] : q,
        ),
      );
    },
    id === 13
      ? "256 words per page in a circular 8192-word region."
      : id === 16
        ? "Each access costs 0.1 µs plus the fault penalty on a miss."
        : "",
  );
}
lab(
  18,
  "Children:3:1:8|Writes per child:3:1:8",
  "Copies|Frames|Shared originals",
  (e, n, w) => {
    let a = R(8, () => n + 1);
    R(n * w, (i) => {
      let j = i % w;
      a[j]--;
      e(
        "Child " + (1 + F(i / w)) + " writes page " + j,
        [i + 1, 9 + i, a.filter((v) => v > 1).length],
        a.map((x, j) => "P" + j + " × " + x),
      );
    });
  },
);
lab(
  20,
  "Cores:6:2:32|IPI latency:4:1:20|Dispatch:Parallel/Serial",
  "Pending|Acknowledged|Elapsed ticks",
  (e, n, d, p) =>
    R(n - 1, (i) =>
      e(
        "Core " + (i + 1) + " invalidates translation",
        [n - 2 - i, i + 1, d * (p ? i + 1 : 1)],
        R(n, (j) => (j <= i + 1 ? "Invalid" : "Cached")),
      ),
    ),
);
