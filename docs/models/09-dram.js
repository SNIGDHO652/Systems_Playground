lab(
  81,
  "Channels:2:1:8|Banks:4:1:16|Stride:3:1:128",
  "Channel|Bank|Row",
  (e, c, b, s) =>
    R(24, (i) => {
      let x = i * s;
      e(
        "Block " + x,
        [x % c, F(x / c) % b, F(x / (b * c * 8))],
        ["Column " + (F(x / (c * b)) % 8)],
      );
    }),
);
for (let id of [82, 83])
  lab(
    id,
    (id === 82 ? "Row policy:Open/Closed" : "Schedule:FCFS/Ready row first") +
      "|Rows:@2 2 1 3 2 1 4 4 1 3",
    "Hits|Total ticks|Mean completion",
    (e, p, s) => {
      let a = seq(s),
        r = -1,
        h = 0,
        t = 0,
        w = 0,
        i = 0;
      while (a.length) {
        let j = id === 83 && p ? max(0, a.indexOf(r)) : 0,
          v = a.splice(j, 1)[0];
        t += v === r ? 1 : 5;
        w += t;
        if (v === r) h++;
        e("Row " + v + (v === r ? " hit" : " activate"), [h, t, w / ++i], a);
        r = id === 82 && p ? -1 : v;
      }
    },
    "All requests arrive at zero. Hits take one tick and activations five.",
  );
lab(
  84,
  "Banks:8:1:24|Stride:2:1:16",
  "Busy banks|Finish tick|Requests per tick",
  (e, n, s) => {
    let a = R(n, () => 0);
    R(32, (i) => {
      a[(i * s) % n] += 4;
      e(
        "Request " + i + " enters bank " + ((i * s) % n),
        [a.filter(Boolean).length, max(...a), (i + 1) / max(...a)],
        a,
      );
    });
  },
);
lab(
  85,
  "Refresh interval:12:2:30|Refresh ticks:3:1:10",
  "Blocked|Available|Lost %",
  (e, n, d) => {
    let b = 0;
    R(60, (i) => {
      let r = i % n < d;
      b += +r;
      e(r ? "Refreshing" : "Accept requests", [b, i + 1 - b, pct(b, i + 1)]);
    });
  },
);
lab(
  86,
  "Batch limit:3:1:8|Switch cost:2:0:8",
  "Switches|Elapsed|Last read",
  (e, n, c) => {
    let t = 0,
      s = 0,
      r = 0;
    R(24, (i) => {
      let w = F(i / n) % 2;
      if (i && i % n === 0) {
        s++;
        t += c;
      }
      t++;
      if (!w) r = t;
      e(w ? "Write burst" : "Read burst", [s, t, r]);
    });
  },
);
sweep(
  87,
  "Outstanding limit:12:1:32|Latency:16:1:80",
  "Finish tick|Requests per 100 ticks",
  (i, d) => {
    let t = C(64 / i) * d + (63 % i);
    return [[t, 6400 / t]];
  },
  "64 requests, one issue per tick, fixed-latency slots recycled in waves.",
);
sweep(
  88,
  "Burst words:24:1:64|Setup cycles:5:1:20",
  "Total cycles|Utilization %|Bytes per cycle",
  (i, d) => [[i + d, pct(i, i + d), (4 * i) / (i + d)]],
);
lab(
  89,
  "Mesh side:5:2:10|Routing:XY/YX|Packets:15:2:50",
  "Hops|Peak link load|Mean hops",
  (e, n, p, k, r) => {
    let a = {},
      h = 0;
    R(k, (i) => {
      let x = F(r() * n),
        y = F(r() * n),
        path = [x + "," + y];
      for (let j of p ? [1, 0] : [0, 1])
        while (j ? y : x) {
          let src = x + "," + y;
          if (j) y--;
          else x--;
          let dst = x + "," + y;
          path.push(dst);
          h++;
          let s = src + ">" + dst;
          a[s] = (a[s] || 0) + 1;
        }
      e(
        "Packet " + i + " to (0,0)",
        [path.length - 1, max(0, ...Object.values(a)), h / (i + 1)],
        path,
      );
    });
  },
);
lab(
  90,
  "Placement:First touch/Interleaved/Socket 0|Remote cost:3:1:8",
  "Remote|Remote %|Time",
  (e, p, c) => {
    let r = 0;
    R(32, (i) => {
      let cpu = F(i / 4) % 2,
        mem = [cpu, i % 2, 0][p];
      r += +(cpu !== mem);
      e("Socket " + cpu + " reads node " + mem, [
        r,
        pct(r, i + 1),
        i + 1 + r * (c - 1),
      ]);
    });
  },
);
