// Signed integers represent literals. A line is a disjunction, lines are conjoined.
function parseFormula(source) {
  const clauses = [], variables = new Set();
  for (const [i, line] of source.split('\n').entries()) {
    if (!line.trim()) continue;
    const parts = line.trim().replace(/\s*(?:∨|\||,|\bor\b)\s*/gi,' ').trim().split(/\s+/);
    const row = parts.map(word => {
      const match = /^([-!¬~]?)x?([1-9]\d?)$/i.exec(word);
      if (!match) throw Error('Check line '+(i+1)+'. Use x1, ¬x2 or signed integers.');
      const id = Number(match[2]);
      variables.add(id);
      return match[1] ? -id : id;
    });
    if (/^(?:∨|\||,|or\b)|(?:∨|\||,|\bor)$/i.test(line.trim()) ||
        /(?:∨|\||,|\bor\b)\s*(?:∨|\||,|\bor\b)/i.test(line))
      throw Error('Missing literal on line '+(i+1)+'.');
    if (row.length > 3) throw Error('Use at most three literals on line '+(i+1)+'.');
    clauses.push([...new Set(row)]);
  }
  if (!clauses.length) throw Error('Enter a clause first.');
  if (variables.size>10 || clauses.length>32) throw Error('Use up to 10 variables and 32 clauses for this walkthrough.');
  return clauses;
}

function solve(clauses) {
  const steps = [];
  const ids = [...new Set(clauses.flat().map(Math.abs))].sort((a,b)=>a-b);
  const say = (text, values, focus=-1) => steps.push({text, values:{...values}, focus});
  function search(values) {
    const pending = [];
    for (const [i,row] of clauses.entries()) {
      if (row.some(l => values[Math.abs(l)] === (l>0)) || row.some(l=>row.includes(-l))) continue;
      const open = row.filter(l => !(Math.abs(l) in values));
      if (!open.length) {
        say('Conflict in C'+(i+1)+'. Every literal is false, so this branch ends here.',values,i);
        return null;
      }
      pending.push({i,open});
    }
    if (!pending.length) {
      const answer = {...values};
      const free = ids.filter(id => !(id in values));
      for (const id of free) answer[id]=false;
      say('Every clause is satisfied.'+(free.length?' Unassigned variables can take either value. Shown here as false.':''),answer);
      return answer;
    }
    pending.sort((a,b)=>a.open.length-b.open.length);
    const {i,open}=pending[0], id=Math.abs(open[0]);
    if (open.length===1) {
      const next = {...values,[id]:open[0]>0};
      say('C'+(i+1)+' has one remaining literal. It forces x'+id+' = '+next[id]+'.',next,i);
      return search(next);
    }
    say('No clause forces a value. Try x'+id+' = true.',{...values,[id]:true},i);
    const left=search({...values,[id]:true});
    if (left) return left;
    say('Backtrack. Undo that choice and everything it forced. Try x'+id+' = false.',{...values,[id]:false},i);
    const right=search({...values,[id]:false});
    if (!right) say('Both choices for x'+id+' failed under the current assignments.',values);
    return right;
  }
  say('All clauses must be true. Start with any clause that has just one possible literal.',{});
  const answer=search({});
  if (!answer) say('No assignment can satisfy all the clauses.',{});
  return {answer,steps,ids};
}
if (typeof module !== 'undefined') module.exports={parseFormula,solve};
