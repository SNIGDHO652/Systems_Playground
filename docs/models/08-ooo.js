for (let id of [71, 72])
  lab(
    id,
    (id === 71
      ? "Predictor:One bit/Two bit/Always taken"
      : "History bits:3:1:8") + "|Outcomes (T or N):@TTTNTTTNTTTNTTTN",
    "Misses|Accuracy %|Counter",
    (e, p, s) => {
      let a = s.toUpperCase().replace(/[^TN]/g, "") || "T",
        g = id === 72,
        k = g || p ? 3 : 1,
        t = R(g ? 2 ** p : 1, () => k),
        m = 0,
        h = 0;
      [...a].forEach((c, i) => {
        let v = c === "T",
          j = g ? (h ^ i % 4) % t.length : 0,
          b = t[j] > k / 2;
        if (v !== b) m++;
        if (g || p !== 2) t[j] = clamp(t[j] + (v ? 1 : -1), 0, k);
        h = (2 * h + +v) % t.length;
        e(
          "Predicted " + (b ? "T" : "N") + " · observed " + c,
          [m, pct(i + 1 - m, i + 1), t[j]],
          ["Index " + j, "History " + h, "State " + t[j]],
        );
      });
    },
    "Counters start strongly taken. The history variant uses four repeating branch sites.",
  );
lab(
  73,
  "Entries:4:1:16|Branch PCs:@1 2 3 5 1 2 6 3 5 2",
  "Hits|Conflicts|Hit rate %",
  (e, n, s) => {
    let a = {},
      h = 0,
      c = 0;
    seq(s).forEach((v, i) => {
      let j = v % n;
      if (a[j] === v) h++;
      else if (j in a) c++;
      a[j] = v;
      e(
        "Branch " + v + " maps to " + j,
        [h, c, pct(h, i + 1)],
        Object.entries(a).map(([k, v]) => k + " → " + v),
      );
    });
  },
);
lab(
  74,
  "Destinations:@1 2 1 3 2 1|Initial registers:4:1:16",
  "Mappings|Rewrites|Physical ID",
  (e, s, n) => {
    let a = {},
      r = 0;
    seq(s).forEach((v, i) => {
      v %= n;
      if (v in a) r++;
      a[v] = n + i;
      e(
        "Rename R" + v,
        [i + 1, r, n + i],
        Object.entries(a).map(([k, x]) => "R" + k + " → P" + x),
      );
    });
  },
);
for (let id of [75, 76, 77, 80])
  lab(
    id,
    "Latencies:@5 2 3 2 1 4 1 2|" +
      {
        75: "Functional units:2:1:6",
        76: "Reservation stations:4:1:10",
        77: "ROB entries:4:1:12",
        80: "Issue width:2:1:6",
      }[id] +
      "|Dependency gap:2:1:8|Result buses:1:1:4",
    "Retired|IPC|Issue stalls",
    (e, s, n, g, b) => {
      let a = seq(s)
          .slice(0, 20)
          .map((v, i) => ({ left: clamp(v, 1, 12), dep: i - g, state: "new" })),
        next = 0,
        ret = 0,
        stall = 0;
      for (let t = 1; ret < a.length && t < 500; t++) {
        let logs = [],
          w = id === 80 ? n : 1,
          bus = b;
        for (let [i, v] of a.entries())
          if (v.state === "run" || v.state === "wait") {
            if (v.left) v.left--;
            if (!v.left) {
              if (bus) {
                bus--;
                v.state = "done";
                logs.push("broadcast T" + i);
              } else v.state = "wait";
            }
          }
        while (a[ret]?.state === "done") {
          a[ret++].state = "retired";
          if (id === 77) break;
        }
        let before = next;
        while (w-- && next < a.length) {
          let active = a.filter((v) =>
            ["run", "wait", "queued"].includes(v.state),
          ).length;
          if (id === 77 ? next - ret >= n : id !== 80 && active >= n) break;
          if (
            id === 75 &&
            a
              .slice(0, next)
              .some(
                (r, j) =>
                  j % 4 === next % 4 && !["done", "retired"].includes(r.state),
              )
          )
            break;
          a[next].state = "queued";
          logs.push("issue T" + next++);
        }
        if (before === next && next < a.length) stall++;
        for (let [i, v] of a.entries())
          if (
            v.state === "queued" &&
            (v.dep < 0 || ["done", "retired"].includes(a[v.dep].state))
          )
            v.state = "run";
        e(
          "Cycle " + t + " · " + (logs.join(", ") || "execute"),
          [ret, ret / t, stall],
          a.map(
            (v, i) =>
              "T" +
              i +
              " " +
              (v.state === "queued"
                ? "needs T" + v.dep
                : v.state === "run"
                  ? v.left + " left"
                  : v.state),
          ),
        );
      }
    },
    "Teaching model. Instruction i reads tag i − gap. Issue is in order, execution can overlap, broadcasts wake dependents, retirement is ordered. Latencies are capped at 12. No memory speculation. The scoreboard blocks overlapping writes to the same destination in a four-register rotation. Tomasulo uses fresh tags.",
  );
lab(
  78,
  "Unresolved cycles:6:1:18|Width:3:1:6|Prediction:Wrong/Correct",
  "In flight|Squashed|Committed",
  (e, n, w, p) => {
    R(n, (i) => e("Issue speculative bundle " + i, [(i + 1) * w, 0, 0]));
    e(p ? "Commit speculative path" : "Restore rename checkpoint", [
      0,
      p ? 0 : n * w,
      p ? n * w : 0,
    ]);
  },
);
lab(
  79,
  "Store resolves at:6:1:12|Load address:8:0:16|Store address:8:0:16",
  "Issued loads|Replays|Forwarded",
  (e, n, a, b) => {
    R(n, (i) => e("Speculative load " + i, [i + 1, 0, 0]));
    e("Store address becomes known", [n, a === b ? n : 0, a === b ? n : 0]);
  },
);
