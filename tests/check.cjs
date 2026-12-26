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
