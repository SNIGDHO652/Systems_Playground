lab(
  141,
  "Ports:5:2:12|Source and target pairs:@0 1 2 0 1 0 2 1 0 2",
  "Learned|Copies|Floods",
  (e, n, s) => {
    let a = seq(s),
      q = new Set(),
      f = 0,
      c = 0;
    for (let i = 0; i < a.length; i += 2) {
      let x = a[i] % n,
        y = (a[i + 1] || 0) % n;
      q.add(x);
      let h = q.has(y);
      f += +!h;
      c += h ? +(x !== y) : n - 1;
      e(x + " → " + y + (h ? " known" : " flood"), [q.size, c, f], [...q]);
    }
  },
);
for (let id of [142, 150])
  lab(
    id,
    "TTL (ticks):4:1:24|Lookup keys:@1 2 1 1 2 1 3 2 3 1",
    "Requests|Cache hits|Upstream lookups",
    (e, n, s) => {
      let a = {},
        h = 0;
      seq(s).forEach((v, i) => {
        let hit = a[v] > i;
        if (hit) h++;
        else a[v] = i + n;
        e(
          (id === 142 ? "ARP " : "DNS ") + v + (hit ? " cached" : " resolve"),
          [i + 1, h, i + 1 - h],
          Object.entries(a)
            .filter((x) => x[1] > i)
            .map(([k, t]) => k + " expires " + t),
        );
      });
    },
  );
lab(
  143,
  "Destination last octet:177:0:255|Route base octet:160:0:255|Prefix length:27:24:32",
  "Prefix|Matches|Best prefix",
  (e, d, b, p) => {
    let best = 24;
    for (let i of [24, 25, p]) {
      let h = d >> (32 - i) === b >> (32 - i);
      if (h) best = max(best, i);
      e("Check /" + i, [i, +h, best], [bin(d), bin(b)]);
    }
  },
  "All routes share their first 24 bits.",
);
for (let id of [144, 146, 147])
  lab(
    id,
    "A–B:2:1:16|B–C:3:1:16|A–C:8:1:16|A–C link:Online/Failed",
    "To B|To C|Total distance",
    (e, x, y, z, p) => {
      if (p) z = 999;
      let b = x,
        c = z;
      e(
        "A advertises direct links",
        [x, p ? 0 : z, x + (p ? 0 : z)],
        ["A–B", p ? "Down" : "A–C"],
      );
      b = min(x, z + y);
      c = min(z, x + y);
      e(
        id === 144
          ? "Root A · block redundant path"
          : id === 146
            ? "Exchange neighbor distances"
            : "Relax links from nearest neighbor",
        [b, c, b + c],
        [b < x ? "A–C–B" : "A–B", c < z ? "A–B–C" : "A–C"],
      );
    },
    "Three-node triangle, A is root. Positive costs, steady-state paths. Zero initial cost marks an unreachable node.",
  );
lab(145, "TTL:5:1:32|Routers:7:1:24", "TTL left|Hops|Delivered", (e, n, h) =>
  R(min(n, h), (i) =>
    e(i + 1 === n ? "Expired" : i + 1 === h ? "Delivered" : "Forward", [
      n - i - 1,
      i + 1,
      +(i + 1 === h && n > h),
    ]),
  ),
);
lab(
  148,
  "Paths:4:1:16|Flow sizes:@10 80 4 20 30 99 65 1",
  "Peak load|Mean load",
  (e, n, s, r) => {
    let a = R(n, () => 0);
    seq(s).forEach((x, i) => {
      let j = F(r() * n);
      a[j] += x;
      e("Flow " + i + " uses path " + j, [max(...a), avg(a)], a);
    });
  },
);
lab(
  149,
  "Idle timeout:6:1:20|Clients:@1 2 1 3 4 2 5 1",
  "Mappings|Ports issued",
  (e, n, s) => {
    let q = {},
      j = 0;
    seq(s).forEach((v, i) => {
      for (let k in q) if (q[k].t + n <= i) delete q[k];
      q[v] = { t: i, p: q[v]?.p || 4000 + ++j };
      e(
        "Client " + v,
        [Object.keys(q).length, j],
        Object.entries(q).map(([k, x]) => k + " → " + x.p),
      );
    });
  },
);
