// A clause is an array of signed variable IDs. Preserve the original IDs for display.
const CNF = (() => {
  function parse(source) {
    const lines = source
      .replaceAll("−", "-")
      .trim()
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s && !/^c(?:\s|$)/.test(s));
    const clauses = [];
    if (/^p\b/.test(lines[0] || "")) {
      const header = /^p\s+cnf\s+(\d+)\s+(\d+)$/.exec(lines.shift());
      if (!header) throw Error("Expected p cnf VARIABLES CLAUSES");
      const n = Number(header[1]);
      if (!Number.isSafeInteger(n)) throw Error("Invalid variable count");
      let row = [];
      for (const line of lines)
        for (const word of line.split(/\s+/)) {
          const x = Number(word);
          if (
            !/^-?\d+$/.test(word) ||
            !Number.isSafeInteger(x) ||
            Math.abs(x) > n
          )
            throw Error("Invalid DIMACS literal " + word);
          if (x) row.push(x);
          else {
            clauses.push([...new Set(row)]);
            row = [];
          }
        }
      if (row.length || clauses.length !== Number(header[2]))
        throw Error("Check DIMACS clause count and terminating zeros");
    } else {
      for (const part of lines
        .join("\n")
        .replace(/\s*(?:∧|&&?|\band\b)\s*/gi, ";")
        .split(/[;\n]/)) {
        let s = part.trim();
        if (/^\([^()]*\)$/.test(s)) s = s.slice(1, -1).trim() || "0";
        if (s === "0" || s === "□") {
          clauses.push([]);
          continue;
        }
        if (
          /(?:∨|\||,|\bor\b)\s*(?:∨|\||,|\bor\b)/i.test(s.replaceAll("||", "|"))
        )
          throw Error("Missing literal");
        const words = s
          .replace(/\s*(?:∨|\|\|?|,|\bor\b)\s*/gi, " ")
          .split(/\s+/);
        const row = words.map((w) => {
          const m = /^([-!¬~]?)x?([1-9]\d*)$/i.exec(w);
          if (!m || !Number.isSafeInteger(+m[2]))
            throw Error(
              "Check clause " +
                (clauses.length + 1) +
                ". Use x1, -x2 or signed integers.",
            );
          return m[1] ? -m[2] : +m[2];
        });
        clauses.push([...new Set(row)]);
      }
      if (!clauses.length) throw Error("Enter at least one clause.");
    }
    return {
      clauses,
      vars: [...new Set(clauses.flat().map(Math.abs))].sort((a, b) => a - b),
    };
  }
  const subset = (a, b) => a.every((x) => b.includes(x));
  const tautology = (a) => a.some((x) => a.includes(-x));
  function reduce(rows, x) {
    return rows
      .filter((c) => !c.l.includes(x))
      .map((c) =>
        c.l.includes(-x) ? { id: c.id, l: c.l.filter((v) => v !== -x) } : c,
      );
  }
  // Resolve exactly one complementary pair. Reject tautologies and redundant resolvents.
  function fold(rows) {
    let best;
    for (let i = 0; i < rows.length; i++) {
      const a = rows[i];
      for (let j = i + 1; j < rows.length; j++) {
        const b = rows[j],
          common = a.l.filter((x) => b.l.includes(-x));
        if (common.length !== 1) continue;
        const pivot = common[0],
          l = [...new Set([...a.l, ...b.l])].filter(
            (x) => Math.abs(x) !== Math.abs(pivot),
          );
        if (best && best.l.length <= l.length) continue;
        if (rows.some((c) => subset(c.l, l))) continue;
        best = { type: "fold", a, b, pivot, l };
        if (l.length === 1) return best;
      }
    }
    return best;
  }
  function start({ clauses }) {
    return {
      rows: clauses.map((l, i) => ({ id: i + 1, l })),
      next: clauses.length + 1,
      trail: [],
      stack: [],
    };
  }
  function action(s) {
    const { rows, stack } = s;
    if (!rows.length) return { type: "done" };
    const empty = rows.find((c) => !c.l.length);
    if (empty)
      return {
        type: stack.length ? "back" : "conflict",
        c: empty,
        x: stack.at(-1)?.x,
      };
    const skip = rows.find(
      (c, i) =>
        tautology(c.l) ||
        rows.some(
          (d, j) =>
            i !== j &&
            (d.l.length < c.l.length || (j < i && d.l.length === c.l.length)) &&
            subset(d.l, c.l),
        ),
    );
    if (skip) return { type: "skip", c: skip };
    const unit = rows.find((c) => c.l.length === 1);
    if (unit) return { type: "force", x: unit.l[0], c: unit };
    const merge = fold(rows);
    if (merge) return merge;
    const all = new Set(rows.flatMap((c) => c.l)),
      pure = [...all].find((x) => !all.has(-x));
    return pure
      ? { type: "pure", x: pure }
      : { type: "choose", x: rows[0].l[0] };
  }
  function advance(s, m) {
    const { rows, trail, stack, next } = s;
    switch (m.type) {
      case "skip":
        return { ...s, rows: rows.filter((c) => c !== m.c) };
      case "fold": {
        // Only clauses subsumed by the resolvent may disappear.
        const keep = rows.filter(
          (c) => !(c === m.a || c === m.b) || !subset(m.l, c.l),
        );
        return {
          ...s,
          derived: m,
          next: next + 1,
          rows: [...keep, { id: next, l: m.l }],
        };
      }
      case "back": {
        const prev = stack.at(-1);
        return {
          ...prev.state,
          evidence: prev.state.rows,
          next,
          rows: reduce(prev.state.rows, -prev.x),
          trail: [...prev.state.trail, -prev.x],
        };
      }
      case "choose":
      case "force":
      case "pure":
        return {
          ...s,
          evidence: rows,
          rows: reduce(rows, m.x),
          trail: [...trail, m.x],
          stack: m.type === "choose" ? [...stack, { state: s, x: m.x }] : stack,
        };
      default:
        throw Error("Already finished");
    }
  }
  // Each target is forced when all other literals in its clause are false.
  function edges(c) {
    return c.l.map((to) => ({
      id: c.id,
      to,
      inputs: c.l
        .filter((x) => x !== to)
        .map((x) => -x)
        .sort((a, b) => a - b),
    }));
  }
  function firstFailure(f, mask, count = f.clauses.length) {
    const values = new Map(
      f.vars.map((v, i) => [
        v,
        Boolean(mask & (1n << BigInt(f.vars.length - i - 1))),
      ]),
    );
    for (let i = 0; i < count; i++)
      if (!f.clauses[i].some((x) => values.get(Math.abs(x)) === x > 0))
        return i;
    return -1;
  }
  return { parse, start, action, advance, edges, firstFailure, subset };
})();
if (typeof module !== "undefined") module.exports = CNF;
