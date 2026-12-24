lab(
  91,
  "Spacing (bytes):8:1:128|Line bytes:64:8:128",
  "Writes|Invalidations",
  (e, s, b) =>
    R(16, (i) =>
      e("Core " + (i % 2) + " writes block " + F(((i % 2) * s) / b), [
        i + 1,
        s < b ? i : 0,
      ]),
    ),
);
for (let id of [92, 93, 94])
  lab(
    id,
    "Cores:4:2:12|Operations:@R0 R0 W0 R1 R2 W1 W1 R0",
    "Transactions|Invalidations|Messages",
    (e, n, s) => {
      let a = R(n, () => "I"),
        b = 0,
        c = 0,
        m = 0;
      for (let op of s.toUpperCase().match(/[RW]\d+/g) || ["R0"]) {
        let j = +op.slice(1) % n,
          r = op[0] === "R",
          peers = R(n).filter((i) => i !== j && a[i] !== "I");
        if (a[j] === "I" || (!r && a[j] === "S")) {
          b++;
          m += id === 94 ? 1 + peers.length : n - 1;
          for (let i of peers) {
            a[i] = r ? "S" : "I";
            if (!r) c++;
          }
          a[j] = r ? (id !== 92 && !peers.length ? "E" : "S") : "M";
        }
        if (!r) a[j] = "M";
        e(
          op + " · core " + j,
          [b, c, m],
          a.map((s, i) => "C" + i + " " + s),
        );
      }
    },
    "One shared line. Enter R0 for core 0 read or W1 for core 1 write. Message counts cover request fan-out.",
  );
for (let id of [95, 96, 97])
  lab(
    id,
    id === 97
      ? "Ordering:Relaxed/Release and acquire"
      : id === 95
        ? "Model:Sequential/Buffered"
        : "Fence:None/Both threads",
    "Allowed pairs|Forbidden pairs",
    (e, p) => {
      let n = 0;
      R(4, (i) => {
        let ok =
          id === 97 ? !(p && i === 2) : i !== 0 || !!(id === 95 ? p : !p);
        n += +ok;
        e(
          "(" +
            F(i / 2) +
            ", " +
            (i % 2) +
            ") " +
            (ok ? "allowed" : "excluded"),
          [n, i + 1 - n],
        );
      });
    },
    id === 97
      ? "Enumerate flag and payload reads. A release flag observed by an acquiring reader publishes the earlier payload."
      : "Two threads each store 1 then read the other variable. Enumerates possible read pairs.",
  );
sweep(
  98,
  "Threads:16:1:32|Updates:50:1:100|Counter:Global/Sharded",
  "Ticks|Updates per tick",
  (i, n, p) => {
    let t = p ? n + i : i * n;
    return [[t, (i * n) / t]];
  },
);
lab(
  99,
  "Contenders:8:1:32|Retry:All at once/Serialized",
  "Successes|Retries|Attempts",
  (e, n, p) => {
    let r = 0;
    R(n, (i) => {
      r += p && i ? 0 : n - i - 1;
      e("Thread " + i + " wins", [i + 1, r, r + i + 1]);
    });
  },
);
lab(
  100,
  "Version tag:Off/On|Reuses:2:1:8",
  "Version|Stale CAS accepted",
  (e, p, n) => {
    e("Observe address A", [0, 0]);
    R(n, (i) => {
      e("Remove A", [i * 2 + 1, 0], ["B"]);
      e("Reuse address A", [i * 2 + 2, 0], ["A"]);
    });
    e(p ? "Version mismatch" : "Address still matches", [2 * n, 1 - p]);
  },
);
