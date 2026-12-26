const assert = require("node:assert/strict");
const {
  parse,
  action,
  start,
  advance,
  edges,
  firstFailure,
} = require("../engine/cnf");
const example = parse("(x1 ∨ x2 ∨ x3) ∧ (-x1 | x4 | x5)");
const init = start(example),
  merged = advance(init, action(init));
assert.equal(merged.rows.length, 3);
assert.deepEqual(merged.rows[2].l, [2, 3, 4, 5]);
assert.equal(edges(merged.rows[2]).length, 4);
assert.deepEqual(edges(merged.rows[2])[0].inputs, [-5, -4, -3]);
const pair = start(parse("1 2 3\n-1 2 3"));
assert.deepEqual(advance(pair, action(pair)).rows, [{ id: 3, l: [2, 3] }]);
assert.equal(parse("p cnf 100 1\n1 -2 3 4 5 100 0").vars.length, 6);
assert.equal(action(start(parse("p cnf 0 1\n0"))).type, "conflict");
for (const s of [
  "",
  "1 |",
  "1||",
  "1 | | 2",
  "p cnf 1 1\n1",
  "x1 &",
  "x1 0",
  "(x1 & x2)",
])
  assert.throws(() => parse(s));
let seed = 187;
const rnd = (n) =>
  Math.floor(
    ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296) * n,
  );
function solve(f, choose) {
  let state = start(f);
  for (let i = 0; i < 3000; i++) {
    let m = action(state);
    if (m.type === "done") return state.trail;
    if (m.type === "conflict") return null;
    if (choose && ["fold", "pure", "choose"].includes(m.type))
      m = { type: "choose", x: -state.rows[0].l[0] };
    state = advance(state, m);
  }
  throw Error("Did not finish");
}
for (let i = 0; i < 1500; i++) {
  const raw = Array.from({ length: 1 + rnd(12) }, () =>
    Array.from({ length: 1 + rnd(6) }, () => (rnd(2) ? 1 : -1) * (1 + rnd(5))),
  );
  const f = parse(raw.map((l) => l.join(" ")).join("\n"));
  let possible = false;
  for (let n = 0; n < 2 ** f.vars.length; n++) {
    const bad = raw.findIndex(
      (l) =>
        !l.some(
          (x) =>
            Boolean(
              n & (1 << (f.vars.length - 1 - f.vars.indexOf(Math.abs(x)))),
            ) ===
            x > 0,
        ),
    );
    assert.equal(firstFailure(f, BigInt(n)), bad);
    possible ||= bad === -1;
  }
  for (const manual of [false, true]) {
    const answer = solve(f, manual);
    assert.equal(!!answer, possible);
    if (answer)
      assert(
        raw.every((l) => l.some((x) => answer.includes(x) || l.includes(-x))),
      );
  }
}
console.log(
  "1,500 formulas checked against all assignments, automatic and manual choices",
);

// Every subset of the eight distinct sign patterns on three variables.
// Each included clause rules out exactly one of the eight assignments.
function checkTriples(rows, variables, expected) {
  const f = parse(rows.map((row) => row.join(" ")).join("\n"));
  assert.equal(f.vars.length, variables);
  let count = 0;
  for (let i = 0; i < 2 ** variables; i++) {
    const ok = rows.every((row) =>
      row.some((x) => Boolean(i & (1 << (variables - Math.abs(x)))) === x > 0),
    );
    assert.equal(firstFailure(f, BigInt(i)) === -1, ok);
    if (ok) count++;
  }
  if (expected !== undefined) assert.equal(count, expected);
  for (const manual of [false, true]) {
    const model = solve(f, manual);
    assert.equal(Boolean(model), count > 0);
    if (model) assert(rows.every((row) => row.some((x) => model.includes(x))));
  }
  return count;
}
const patterns = Array.from({ length: 8 }, (_, i) =>
  [1, 2, 3].map((x) => (i & (1 << (x - 1)) ? -x : x)),
);
for (let mask = 1; mask < 256; mask++) {
  const rows = patterns.filter((_, i) => mask & (1 << i));
  checkTriples(rows, 3, 8 - rows.length);
}
const core = patterns.slice(0, 7);
const single = [
  ...core,
  [-1, -2, -4],
  [-3, 4, 5],
  [4, -5, 6],
  [-5, -6, -7],
  [-6, 7, 8],
];
const multiple = [
  ...core,
  [-3, -4, 5],
  [-5, 6, 7],
  [-7, 8, -5],
  [-2, -7, 3],
  [-6, -5, 1],
  [1, 4, 3],
  [1, 5, 3],
  [1, -8, 3],
  [1, 7, 3],
  [-1, -5, 6],
  [-1, -6, 4],
  [-1, -7, 8],
  [-1, -8, 7],
];
console.log(
  "255 three-variable cases passed. Portfolio 3-SAT solution counts",
  checkTriples(multiple, 8, 4),
  checkTriples(single, 8, 1),
  checkTriples([...single, [-6, 7, -8]], 8, 0),
);
