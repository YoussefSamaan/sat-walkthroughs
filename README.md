# SAT walkthroughs

Can a single clause turn a puzzle with two solutions into one with a unique answer? What if you add one more?

[Explore the interactive examples](https://youssefsamaan.netlify.app/projects#two-sat-solver) · [Inspect the formulas and solver](walkthrough.ts)

## 2-SAT · Follow the arrows

![Eight variables in an implication cycle, with the two candidate assignments and the clauses that eliminate them](cycle.svg)

Each clause **¬x₁ ∨ x₂** gives two arrows. If x₁ is true, x₂ must be true. If x₂ is false, x₁ must be false. Repeat that pattern around a cycle of eight variables.

1. **Eight clauses.** Any true variable forces all the others true. All false works too.
2. **Add x₁ ∨ x₈.** All false fails. All true survives.
3. **Add ¬x₇ ∨ ¬x₈.** All true fails too. No assignment survives.

The solver groups mutually reachable literals into strongly connected components. A formula fails when a variable and its negation belong to the same component.

## 3-SAT · Combine two conditions

![Two clauses sharing a pair of conditions force opposite values of x8](resolution.svg)

The first seven clauses exclude seven of the eight settings of x₁, x₂ and x₃. Only true, true, true survives. Substitute those values and follow the next four clauses.

| Clause | What it forces |
| --- | --- |
| ¬x₁ ∨ ¬x₂ ∨ ¬x₄ | x₄ is false |
| ¬x₃ ∨ x₄ ∨ x₅ | x₅ is true |
| x₄ ∨ ¬x₅ ∨ x₆ | x₆ is true |
| ¬x₅ ∨ ¬x₆ ∨ ¬x₇ | x₇ is false |

Only x₈ remains free. Clause 12 forces it true. Clause 13 forces it false. Resolving the last two clauses on x₈ gives **¬x₆ ∨ x₇**, which the previous assignments already contradict.

## Check the reasoning

Run `node walkthrough.ts` with Node.js 22.18 or newer. Each row lists x₁ through x₈ in order, with 1 for true. The script enumerates all 256 assignments for each stage and independently checks the 2-SAT answers with the graph solver. Enumeration is for these small teaching examples.
