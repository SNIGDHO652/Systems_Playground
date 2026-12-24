for (let id of [121, 122, 125])
  lab(
    id,
    "Expression:@a + b * (c - 2)",
    "Tokens|Operations|Stack depth",
    (e, s) => {
      let a = s.match(/[a-zA-Z]+|\d+|[^\s]/g) || [],
        q = [],
        op = [],
        out = [],
        n = 0,
        i = 0,
        prec = (x) =>
          ["+", "-"].includes(x) ? 1 : ["*", "/"].includes(x) ? 2 : 0;
      function pop() {
        let x = op.pop(),
          b = q.pop(),
          a = q.pop();
        if (!a || !b || !prec(x))
          throw Error("Expected two operands. Check parentheses.");
        let t = "t" + ++n;
        out.push(t + " = " + a + " " + x + " " + b);
        q.push(id === 125 ? t : "(" + a + x + b + ")");
        e("Reduce " + x, [i, n, q.length], id === 125 ? out : q);
      }
      for (let x of a) {
        i++;
        if (id === 121) {
          q.push(x);
          e(
            (prec(x)
              ? "Operator "
              : /[a-zA-Z]/.test(x)
                ? "Name "
                : /\d/.test(x)
                  ? "Integer "
                  : "Symbol ") + x,
            [i, (n += +!!prec(x)), 0],
            q,
          );
          continue;
        }
        if (prec(x)) {
          while (prec(op.at(-1)) >= prec(x)) pop();
          op.push(x);
        } else if (x === "(") op.push(x);
        else if (x === ")") {
          while (op.length && op.at(-1) !== "(") pop();
          if (!op.pop()) throw Error("Missing opening parenthesis");
        } else if (/^\w+$/.test(x)) q.push(x);
        else throw Error("Unsupported symbol " + x);
        e("Read " + x, [i, n, q.length], q);
      }
      if (id !== 121) {
        while (op.length) pop();
        if (q.length !== 1) throw Error("Enter a binary expression");
      }
    },
    "Use names, positive integers, parentheses and binary + − * / operators.",
  );
lab(
  123,
  "Nesting:5:1:10|Shadow every:2:1:6",
  "Depth|Binding depth|Lookup steps",
  (e, n, d) =>
    R(n * 2, (i) => {
      let x = min(i, 2 * n - 1 - i);
      e(
        "Find variable x",
        [x, x - (x % d), (x % d) + 1],
        ["x from scope " + (x - (x % d))],
      );
    }),
);
lab(124, "Iterations:8:1:24|Break at:6:1:24", "Tests|Bodies|Sum", (e, n, k) => {
  let s = 0;
  for (let i = 0; i <= n; i++) {
    let stop = i === n || i === k;
    if (!stop) s += i;
    e(
      stop ? "Exit loop" : "Execute body",
      [i + 1, i, s],
      ["Check", stop ? "Exit" : "Body"],
    );
    if (stop) break;
  }
});
lab(
  126,
  "Condition:True/False|Then value:8:1:100|Else value:3:1:100",
  "Definitions|Value",
  (e, p, x, y) => {
    e("Define x1", [1, x]);
    e("Define x2", [2, y]);
    e("x3 = φ(x1, x2)", [3, p ? y : x], ["Select x" + (p + 1)]);
  },
);
lab(
  127,
  "Repeated expressions:6:1:16|Dead expressions:3:0:8",
  "Instructions|Removed",
  (e, n, d) => {
    let k = 2 * n + d;
    [k, n + d + 1, n + 1, 2].forEach((x, i) =>
      e(
        [
          "Original",
          "Fold repeated constants",
          "Drop unused results",
          "Share a common sum",
        ][i],
        [x, k - x],
      ),
    );
  },
  "Straight-line toy block of repeated additions and constant expressions.",
);
lab(
  128,
  "Registers:3:1:10|Live lengths:@4 6 2 3 5 1 2",
  "In registers|Spills",
  (e, n, s) => {
    let q = [],
      b = 0;
    seq(s).forEach((v, i) => {
      q = q.filter((x) => x > i);
      q.push(i + v);
      if (q.length > n) {
        q.splice(q.indexOf(max(...q)), 1);
        b++;
      }
      e(
        "Allocate value " + i,
        [q.length, b],
        q.map((x) => "Live until " + x),
      );
    });
  },
);
lab(
  129,
  "Units:2:1:8|Latencies:@4 2 8 1 4 2|Order:Original/Longest first",
  "Finish|Issued",
  (e, n, s, p) => {
    let q = R(n, () => 0),
      a = seq(s);
    if (p) a.sort((a, b) => b - a);
    a.forEach((x, i) => {
      let j = q.indexOf(min(...q));
      q[j] += x;
      e("Issue on unit " + j, [max(...q), i + 1], q);
    });
  },
  "Independent operations.",
);
lab(
  130,
  "Base:4096:0:65535|Symbol offsets:@0 8 32 64 128",
  "Address|Patches",
  (e, b, s) =>
    seq(s).forEach((v, i) =>
      e("Patch symbol S" + i, [b + v, i + 1], ["0x" + (b + v).toString(16)]),
    ),
);
