lab(
  101,
  "CPU ticks:4:1:10|I/O ticks:3:1:10",
  "Ready|Running|Blocked",
  (e, n, d) => {
    let a = [0, 0, 0];
    for (let k of [0, 1, 2, 0, 1]) {
      a[k] += [1, n, d][k];
      e(["Ready", "Running", "Blocked"][k], a.slice());
    }
    e("Exit", a);
  },
);
lab(
  102,
  "Children:4:1:10|Wait:After all/Immediately",
  "Alive|Zombies|Reaped",
  (e, n, p) => {
    let z = 0,
      w = 0;
    e("Fork and exec", [n, z, w]);
    R(n, (i) => {
      z++;
      e("Child " + i + " exits", [n - i - 1, z, w]);
      if (p) e("Parent waits", [n - i - 1, --z, ++w]);
    });
    while (z) e("Reap another child", [0, --z, ++w]);
  },
);
lab(
  103,
  "Copies:3:1:12|Read bytes:8:1:64",
  "References|Shared offset",
  (e, n, b) => {
    R(n, (i) => e("Duplicate descriptor", [i + 2, 0]));
    R(n + 1, (i) => e("Read then close descriptor " + i, [n - i, (i + 1) * b]));
  },
);
lab(
  104,
  "Pipe bytes:32:1:128|Written per tick:10:1:24|Read per tick:5:1:16",
  "Buffered|Blocked ticks|Delivered",
  (e, k, p, c) => {
    let a = 0,
      b = 0,
      d = 0;
    R(24, (i) => {
      if (a + p > k) b++;
      a = min(a + p, k);
      let r = min(c, a);
      a -= r;
      d += r;
      e("Read " + r + " bytes", [a, b, d]);
    });
  },
);
sweep(
  105,
  "Batch size:16:1:64|Records:64:1:512|Call cost:4:1:30",
  "Mode switches|Total ticks",
  (i, n, c) => [[2 * C(n / i), n + C(n / i) * c]],
);
sweep(
  106,
  "Time slice:16:1:50|Save and restore:2:1:8|Warmup:3:0:8",
  "Useful %|Total ticks",
  (i, s, w) => [[pct(i, i + s + w), i + s + w]],
);
sweep(
  107,
  "Polling interval:16:1:40|Events per 100 ticks:8:1:50|IRQ cost:2:1:8",
  "Poll cost|IRQ cost|Mean poll delay",
  (i, n, c) => [[C(100 / i), n * c, i / 2]],
);
sweep(
  108,
  "Ready descriptors:16:1:64|Total descriptors:256:64:2048",
  "Scanned|Ready list visits",
  (i, n) => [[n, i]],
);
sweep(
  109,
  "Workers:12:1:32|I/O slots:16:1:64|I/O ticks:10:1:40",
  "Blocking ticks|Async ticks",
  (i, n, d) => [[C(64 / min(i, n)) * d, C(64 / n) * d]],
  "64 independent requests. Async submission overhead ignored.",
);
sweep(
  110,
  "Transfer words:32:1:128|Setup cost:6:1:40",
  "CPU copy ticks|DMA CPU ticks|CPU saved",
  (i, c) => [[i, c, i - c]],
);
