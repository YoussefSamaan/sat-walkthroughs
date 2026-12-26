# SAT visualizer

Enter a CNF formula and follow it through **Graph**, **Truth table** and **Folding**. The solver derives the next step from your clauses. You can choose a literal, undo a step or let the walkthrough run.

This is a teaching visualizer for exploring small formulas. Large CNF inputs can take a long time or make the browser unresponsive as the number of clauses, graph edges and possible assignments grows.

**Start here** — Clone the repository and open [web/index.html](web/index.html) in your browser. Everything runs locally. No dependencies or build step.

![Graph showing the two parent gates and the purple four-literal result](docs/graph.png)

## Try a four-literal merge

Click **Edit formula**. The starting example uses one clause per line. Spaces mean OR, a minus sign negates a variable, and all lines must hold together.

```text
x1 x2 x3
-x1 x4 x5
-x2 x6 x7
-x3 x6 x7
-x4 x6 x7
-x5 x6 x7
```

1. **Graph** highlights the two implications that disagree on x₁. If x₂ and x₃ are false, C1 requires x₁. If x₄ and x₅ are false, C2 requires ¬x₁. Those four variables cannot all be false.
2. **Combine** adds C7 = x₂ ∨ x₃ ∨ x₄ ∨ x₅. Both parents stay because C7 alone loses their constraints on x₁. Purple arrows preview the result. Each of its four outputs requires three inputs.
3. **Pick** a literal by clicking its node or using the selector. Satisfied clauses disappear. False literals drop out of the others. A single remaining literal forces the next pick. An empty clause triggers backtracking if there is an alternative.

A two-literal clause gives two direct implications. Wider clauses use AND gates labeled by input count. Identical sets of inputs share a gate. Hover over a gate to inspect its inputs and targets. Use **Expand** and the zoom controls to explore a dense graph.

## Folding

![Resolution on x1 reduces two three-literal clauses to a two-literal clause](docs/folding.png)

Graph and Folding share a history. Switch between them without losing your place. In the example, C9 and C11 differ only in the sign of x₁. Their result, C12 = x₆ ∨ x₇, implies both parents and can replace them. Earlier derivations stay in the scrollable history.

The solver favors short new clauses, skips tautologies and removes redundant clauses. **Solve** alternates resolution with choices after eight consecutive folds to avoid waiting for full resolution closure. **Combine** lets you keep folding manually. A choice can fail. A literal appearing in only one polarity can safely be selected when looking for one solution.

## Truth table

![Assignment grid with the seven newly eliminated squares for C4](docs/truth.png)

**Check clause** eliminates assignments one clause at a time. Blue squares remain possible, pink squares just failed, gray squares failed earlier, and green squares satisfy every clause. Select a square to see its values and first failing clause. **Find solution** scans from the beginning and opens the page containing the first surviving assignment.

The table has 2ⁿ rows for n distinct variables, displayed in pages of up to 256 squares. Only this view enumerates assignments. Resolution can also grow exponentially, and a wide clause produces many edges. Large inputs can take substantial time and memory.

## Input and checks

The editor also accepts `(x1 ∨ ¬x2) ∧ (x2 ∨ x3)`, signed integers, or DIMACS with a `p cnf` header and zero-terminated clauses. Use positive, safe integer IDs. Only variables occurring in clauses are displayed. Use `0` on its own line for an empty clause.

Run `node tests/check.cjs` to compare automatic and manual decision paths against exhaustive evaluation on 1,500 deterministic formulas. The checks also cover all 255 nonempty subsets of the eight sign patterns on three variables and the three eight-variable 3-SAT examples from the portfolio (4, 1 and 0 solutions).

| Directory | Contents |
|---|---|
| [engine](engine/) | CNF parser, resolution, decisions, backtracking and assignment evaluation |
| [web](web/) | Browser interface, graph rendering and truth table |
| [tests](tests/) | Generated and targeted correctness checks |
| [examples](examples/) | Original fixed examples, independent of the interactive solver |
| [docs](docs/) | Screenshots and diagrams |
