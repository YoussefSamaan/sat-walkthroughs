type Formula = { clauses: [number, number][]; variables: number };

function literalLabel(literal: number) {
  return literal < 0 ? `¬x${Math.abs(literal)}` : `x${literal}`;
}

function solveTwoSatLocal({ clauses, variables }: Formula) {
  const size = variables * 2;
  const graph = Array.from({ length: size }, () => [] as number[]);
  const reverse = Array.from({ length: size }, () => [] as number[]);
  const edges: Array<{ from:number; to:number; clauseIndex:number }> = [];
  const literal = (index: number) => (index % 2 ? -1 : 1) * (Math.floor(index / 2) + 1);
  const node = (literal: number) => (Math.abs(literal) - 1) * 2 + (literal < 0 ? 1 : 0);
  const neg = (idx: number) => idx ^ 1;
  const addEdge = (from: number, to: number, clauseIndex: number) => {
    graph[from].push(to);
    reverse[to].push(from);
    edges.push({ from: literal(from), to: literal(to), clauseIndex });
  };

  clauses.forEach(([a, b], clauseIndex) => {
    const ai = node(a);
    const bi = node(b);
    addEdge(neg(ai), bi, clauseIndex);
    if (ai !== bi) addEdge(neg(bi), ai, clauseIndex);
  });

  const order: number[] = [];
  const seen = Array(size).fill(false);
  const visit = (idx: number) => {
    if (seen[idx]) return;
    seen[idx] = true;
    graph[idx].forEach(visit);
    order.push(idx);
  };
  for (let i = 0; i < size; i++) visit(i);

  const component = Array(size).fill(-1);
  let componentCount = 0;
  const assignComponent = (idx: number, id: number) => {
    if (component[idx] !== -1) return;
    component[idx] = id;
    reverse[idx].forEach(next => assignComponent(next, id));
  };
  [...order].reverse().forEach(idx => {
    if (component[idx] === -1) {
      assignComponent(idx, componentCount++);
    }
  });

  const satisfiable = Array.from({ length: variables }, (_, i) => component[i * 2] !== component[i * 2 + 1]).every(Boolean);

  // Kosaraju numbers the components in topological order here.
  const group = (value:number) => component[node(value)];
  return { satisfiable, edges, group, componentCount };
}


const math = (literal: number) => literalLabel(literal).replace(/\d/g, n => "₀₁₂₃₄₅₆₇₈₉"[Number(n)]);

// Each preset reaches a unique model one clause before the contradiction.
const chain: Formula["clauses"] = [[-1,2],[-2,3],[-3,4],[-4,5],[-5,6],[-6,7],[-7,8],[-8,1],[1,8],[-7,-8]];
const triples = [
  [1,2,3],[-1,2,3],[1,-2,3],[-1,-2,3],[1,2,-3],[-1,2,-3],[1,-2,-3],
  [-1,-2,-4],[-3,4,5],[4,-5,6],[-5,-6,-7],[-6,7,8],[-6,7,-8],
];
function holds(mask:number, x:number) {
  return Boolean(mask & (1 << (Math.abs(x) - 1))) === (x > 0);
}

// Independently check small formulas by enumerating their truth table.
function verify({ variables, clauses }: {variables:number; clauses:number[][]}) {
  const solutions = [];
  for (let mask = 0; mask < 2 ** variables; mask++) {
    if (clauses.every(row => row.some(x => holds(mask,x)))) solutions.push(mask);
  }
  return solutions;
}


for (const [label, rows] of [["2-SAT", chain], ["3-SAT", triples]] as const) {
  for (const n of [rows.length-2, rows.length-1, rows.length]) {
    const clauses = rows.slice(0,n);
    const solutions = verify({variables:8, clauses});
    if (label === "2-SAT") {
      const result = solveTwoSatLocal({variables:8, clauses:chain.slice(0,n)});
      if (result.satisfiable !== Boolean(solutions.length)) throw new Error("SCC mismatch");
    }
    console.log("Last clause:", clauses[n-1].map(math).join(" ∨ "));
    console.log(label, n, "clauses:", solutions.length, "solutions");
    for (const mask of solutions) {
      console.log("  ", Array.from({length:8}, (_,i)=>Number(holds(mask,i+1))).join(" "));
    }
  }
}
