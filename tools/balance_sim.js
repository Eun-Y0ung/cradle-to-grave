const L=require('./load.js'); const C=L(process.argv[2]);
const PACE=+process.argv[3]||1, GAMES=+process.argv[4]||200;
const per=Math.round(5*PACE); // 5초당 둘 수 있는 수
function snapshot(g){ return g.grid.tiles().map(t=>[t.x,t.y,t.value]); }
function clone(g){ const h=C.make(); h.grid.eachTile((x,y)=>h.grid.cells[x][y]=null);
  snapshot(g).forEach(([x,y,v])=>h.grid.insertTile(new C.Tile({x,y},v)));
  h.growth=g.growth; h.stageIndex=g.stageIndex; h.startTime=0; h.nextTransformAt=1e18; h.addRandomTile=function(){}; return h; }
function evalMove(g,d){ const h=clone(g); const before=JSON.stringify(snapshot(h)); const s0=h.score,g0=h.growth;
  (d==='eat'?h.eatCap():h.move(d)); const moved=JSON.stringify(snapshot(h))!==before || h.growth!==g0; if(!moved) return -1e9;
  const empty=h.grid.availableCells().length; const blocked=0;
  return (h.growth-g0)*4 + (h.score-s0)*0.3 + empty*12 - blocked*6 + Math.random(); }
const res=[];
for(let n=0;n<GAMES;n++){
  const g=C.make(); g.startTime=0; let moves=0; const stageMove={};
  while(!g.over && moves<30000){
    let best=-1e9,bd=0; for(const d of [0,1,2,3,'eat']){ const v=evalMove(g,d); if(v>best){best=v;bd=d;} }
    if(best===-1e9){ g.finish('fail'); break; }
    const st=g.stageIndex; (bd==='eat'?g.eatCap():g.move(bd)); moves++;
    if(g.stageIndex!==st) stageMove[g.stageIndex]=stageMove[g.stageIndex]??moves;
    if(!g.over && moves%per===0){ g.transform(); }
  }
  res.push({result:g.result,moves,stage:g.stageIndex,growth:g.growth,stageMove});
}
const succ=res.filter(r=>r.result==='success');
const names=['아기','어린이','청소년','청년','어른','노인'];
const reach=names.map((n,i)=>res.filter(r=>r.stage>=i).length);
const avg=a=>a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length):'-';
console.log(`pace ${PACE}수/초, ${GAMES}판`);
console.log('성공률', (succ.length/GAMES*100).toFixed(1)+'%', '평균 수', avg(res.map(r=>r.moves)), '성공 판 평균 수', avg(succ.map(r=>r.moves)));
console.log('단계 도달률', names.map((n,i)=>n+' '+Math.round(reach[i]/GAMES*100)+'%').join(', '));
console.log('단계 도달 평균 수', names.slice(1).map((n,i)=>n+' '+avg(res.map(r=>r.stageMove[i+1]).filter(x=>x!==undefined))).join(', '));
console.log('실패 시 단계 분포', JSON.stringify(res.filter(r=>r.result!=='success').reduce((m,r)=>(m[names[r.stage]]=(m[names[r.stage]]||0)+1,m),{})));
