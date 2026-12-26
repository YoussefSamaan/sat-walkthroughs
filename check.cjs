const {solve,parseFormula}=require('./web/solver.js')
let seed=123
const random=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)%n)
for(let i=0;i<1500;i++){
 const clauses=Array.from({length:1+random(20)},()=>Array.from({length:1+random(3)},()=> (random(101)<50?-1:1)*(1+random(6))))
 const {answer}=solve(parseFormula(clauses.map(c=>c.join(' ')).join('\n')))
 const ok=f=>clauses.every(c=>c.some(x=>f(Math.abs(x))===(x>0)))
 if(answer?!ok(id=>answer[id]):Array.from({length:64},(_,j)=>j).some(mask=>ok(id=>Boolean(mask&(1<<(id-1))))))throw Error('bad')
}
console.log("1500 formulas verified")
