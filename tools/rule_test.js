// 요람에서 무덤까지 규칙 테스트 (4x4, '나'는 판 밖, 단계별 상한 + R키 먹기)
// 실행: node tools/rule_test.js game
const L=require('./load.js'); const C=L(process.argv[2]);
let pass=0,fail=0; function ok(c,m){ if(c){pass++}else{fail++;console.log('FAIL',m)} }
function board(gm,list){ // list of [x,y,v]
  gm.grid.eachTile((x,y)=>gm.grid.cells[x][y]=null);
  list.forEach(([x,y,v])=>gm.grid.insertTile(new C.Tile({x,y},v)));
}
function stage(gm,i){ gm.stageIndex=i; gm.growth=C.LIFE_CONFIG.stages[i].threshold; }
const S=C.LIFE_CONFIG.stages;

// 1. 시작: 4x4, 타일 2개, 판 안에 '나' 없음
let gm=C.make(); ok(gm.size===4,'4x4'); ok(gm.grid.tiles().length===2,'start 2 tiles');
{ let p=false; gm.grid.eachCell((x,y,t)=>{ if(t&&t.isPlayer) p=true; }); ok(!p,'no player on board'); }

// 2. 상한 값: 아기 8, 어린이 32, 청소년 128, 청년 512, 어른 2048, 노인 4096
ok(S.map(s=>s.maxEdible).join()==='8,32,128,512,2048,4096','caps');

// 3. 합치기 상한: 아기는 등교(8)끼리 합칠 수 없음, 등원(4)끼리는 합쳐 8을 만듦
gm=C.make(); board(gm,[[0,0,8],[1,0,8]]); gm.move(3); ok(gm.grid.tiles().filter(t=>t.value===8).length===2,'cap no merge (baby 8)');
gm=C.make(); board(gm,[[0,0,4],[1,0,4]]); gm.move(3); ok(gm.grid.tiles().some(t=>t.value===8),'merge up to cap');
// 단계가 오르면 상한도 오름: 어린이는 8끼리 합쳐짐
gm=C.make(); stage(gm,1); board(gm,[[0,0,8],[1,0,8]]); gm.move(3); ok(gm.grid.tiles().some(t=>t.value===16),'child merges 8');

// 4. 방향키로는 먹지 않음
gm=C.make(); board(gm,[[0,0,8],[3,3,2]]); gm.move(1); ok(gm.growth===0,'move never eats');

// 5. R: 상한 사건을 전부 먹음, 상한이 아닌 건 남음
gm=C.make(); board(gm,[[0,0,8],[3,3,8],[1,1,4],[2,2,2]]); gm.eatCap();
ok(gm.growth===16,'eat all caps'); ok(gm.score===32,'score x2');
ok(!gm.grid.tiles().some(t=>t.value===8&&!t.isNew),'cap tiles removed');
ok(gm.grid.tiles().some(t=>t.value===4)&&gm.grid.tiles().some(t=>t.value===2&&!t.isNew),'non-cap stay');
ok(gm.grid.tiles().length===3,'one spawn after eat'); ok(gm.moves===1,'eat counts as move');
ok(gm.fedLog[8]===2,'fed log');

// 6. R인데 상한 사건이 없으면 아무 일 없음 (턴 아님)
gm=C.make(); board(gm,[[0,0,4],[1,1,2]]); gm.eatCap(); ok(gm.growth===0&&gm.moves===0&&gm.grid.tiles().length===2,'no cap no turn');

// 7. 먹고 성장, 여러 단계 동시 성장
gm=C.make(); gm.growth=120; board(gm,[[0,0,8]]); gm.eatCap(); ok(gm.stageIndex===1,'grow to child'); ok(gm.score===16+500,'bonus');
gm=C.make(); stage(gm,1); gm.growth=480; board(gm,[[0,0,32],[1,0,32],[2,0,32],[3,0,32],[0,1,32],[1,1,32],[2,1,32],[3,1,32],[0,2,32],[1,2,32],[2,2,32],[3,2,32],[0,3,32],[1,3,32],[2,3,32],[3,3,32]]);
gm.eatCap(); ok(gm.growth===480+512&&gm.stageIndex===2,'eat 16 at once');

// 8. 죽음 성공 엔딩
gm=C.make(); stage(gm,5); gm.growth=8192-4096; board(gm,[[0,0,4096]]); gm.eatCap(); ok(gm.over&&gm.result==='success','death success');

// 9. 변형: 상한을 넘지 않음 (상한 사건은 항상 아래로), 요람은 위로
gm=C.make(); board(gm,[[0,0,8]]); ok(gm.transform()[0].to===4,'cap goes down');
gm=C.make(); board(gm,[[0,0,2]]); ok(gm.transform()[0].to===4,'cradle up');
{ let okc=true; for(let i=0;i<200;i++){ gm=C.make(); board(gm,[[0,0,4]]); const t=gm.transform()[0].to; if(t!==2&&t!==8) okc=false; } ok(okc,'±1 within cap'); }
{ let okc=true; for(let i=0;i<200;i++){ gm=C.make(); stage(gm,2); board(gm,[[0,0,64]]); const t=gm.transform()[0].to; if(t!==32&&t!==128) okc=false; } ok(okc,'teen 64 ±1'); }

// 10. 변형 개수: 16칸 기준 25% 반올림, 최소 1
function cnt(n){ gm=C.make(); const cells=[];for(let x=0;x<4;x++)for(let y=0;y<4;y++)cells.push([x,y,4]); board(gm,cells.slice(0,n)); return gm.transform().length; }
ok(cnt(1)===1,'t1');ok(cnt(5)===1,'t5');ok(cnt(6)===2,'t6');ok(cnt(10)===3,'t10');ok(cnt(14)===4,'t14');ok(cnt(16)===4,'t16');

// 11. 실패 판정: 빈칸·합칠 짝·상한 사건 모두 없음
gm=C.make(); stage(gm,1); // 어린이: 상한 32
{ const vals=[2,4]; const cells=[]; for(let x=0;x<4;x++)for(let y=0;y<4;y++) cells.push([x,y,vals[(x+y)%2]]); board(gm,cells); }
ok(!gm.movesAvailable(),'stuck detect');
gm.grid.cells[0][0].value=32; ok(gm.movesAvailable(),'cap tile keeps alive');
// 상한 사건끼리 붙어 있어도 합칠 수 없으니 '합칠 짝'이 아님
gm=C.make(); { const cells=[]; for(let x=0;x<4;x++)for(let y=0;y<4;y++) cells.push([x,y,(x+y)%2?2:8]); board(gm,cells); }
gm.grid.cells[1][0].value=8; // 8,8 이웃
ok(gm.tileMatchesAvailable()===false,'cap pair is not a match');

// 12. 입력 전엔 움직이지 않음
gm=new C.GameManager(4,C.In,C.Act,C.St);
{ const before=JSON.stringify(gm.grid.tiles().map(t=>[t.x,t.y])); gm.move(1); gm.eatCap(); ok(JSON.stringify(gm.grid.tiles().map(t=>[t.x,t.y]))===before,'no move before start'); }

// 13. 위기: 청년(1536~3072) 절반 2304 넘으면 위치 재배치, 숫자 보존, 한 번만
gm=C.make(); gm.activeCrises=C.LIFE_CONFIG.crises.slice(); stage(gm,3); gm.growth=1536;
board(gm,[[0,0,512],[1,1,8],[2,2,16]]); gm.eatCap(); ok(gm.crisisLog.length===0,'no crisis before mid');
board(gm,[[0,0,512],[1,1,8],[2,2,16]]); gm.eatCap(); ok(gm.crisisLog.length===1&&gm.crisisLog[0]==='취업난','crisis fired');
board(gm,[[0,0,512]]); gm.eatCap(); ok(gm.crisisLog.length===1,'crisis once');
gm=C.make(); stage(gm,3); board(gm,[[0,0,8],[3,3,16],[3,0,32],[0,3,2]]);
{ const bv=gm.grid.tiles().map(t=>t.value).sort((a,b)=>a-b).join(); gm.runCrisis({name:'x'});
  ok(gm.grid.tiles().map(t=>t.value).sort((a,b)=>a-b).join()===bv,'values preserved'); ok(gm.grid.tiles().length===4,'count preserved'); }
gm=C.make(); stage(gm,1); gm.growth=400; board(gm,[[0,0,32]]); gm.eatCap(); ok(gm.crisisLog.length===0,'no crisis early');

// 14. 한 판에 위기 2개, 무작위
{ let okc=true; const seen={}; for(let i=0;i<300;i++){ const g=C.make(); if(g.activeCrises.length!==2) okc=false; seen[g.activeCrises.map(c=>c.name).sort().join('+')]=1; }
  ok(okc,'2 crises per game'); ok(Object.keys(seen).length===3,'all 3 combos appear'); }
gm=C.make(); gm.activeCrises=C.LIFE_CONFIG.crises.filter(c=>c.stage!==3); stage(gm,3); gm.growth=2300; board(gm,[[0,0,512]]); gm.eatCap(); ok(gm.crisisLog.length===0,'unpicked crisis skipped');

// 15. 타이머는 실제로 움직인 밀기나 실제로 일어난 경험부터 시작
gm=C.make(); board(gm,[[0,0,2]]); gm.move(3); gm.move(0); ok(gm.startTime===null,'no-op move does not start timer');
gm.eatCap(); ok(gm.startTime===null,'empty R does not start timer');
gm.move(1); ok(gm.startTime!==null,'real move starts timer');
gm=C.make(); board(gm,[[0,0,8]]); gm.eatCap(); ok(gm.startTime!==null,'real eat starts timer');

// 16. 이스터에그: 첫사랑 (노인이 되는 순간 판에 연애 128이 있으면)
gm=C.make(); stage(gm,4); gm.growth=5120-2048; board(gm,[[0,0,2048],[3,3,128]]); gm.eatCap();
ok(gm.stageIndex===5&&gm.firstLove===true,'first love kept');
gm=C.make(); stage(gm,4); gm.growth=5120-2048; board(gm,[[0,0,2048],[3,3,256]]); gm.eatCap(); ok(gm.firstLove===false,'no first love without 128');
gm=C.make(); stage(gm,3); gm.growth=3072-512; board(gm,[[0,0,512],[3,3,128]]); gm.eatCap(); ok(gm.stageIndex===4&&gm.firstLove===false,'first love only at elder');
// 17. 이스터에그: 원작 모드 (이름 2048)
gm=new C.GameManager(4,C.In,C.Act,C.St); gm.begin('2048'); ok(gm.classic===true,'classic by name');
ok(gm.actuator.meta.life.classic===true,'classic passed to screen');
gm.begin('은영'); ok(gm.classic===false,'normal name not classic');
// 18. 이스터에그: 멍때리기 30초 (일시정지 시간 제외, 입력하면 깸)
gm=C.make(); { let T=1000; gm.now=()=>T; gm.lastInputAt=T;
  T+=29000; gm.checkIdle(); ok(!gm.dozing,'not dozing at 29s');
  T+=1000; gm.checkIdle(); ok(gm.dozing,'dozing at 30s');
  board(gm,[[0,0,2]]); gm.move(1); ok(!gm.dozing,'input wakes');
  gm.pause(); T+=60000; gm.checkIdle(); ok(!gm.dozing,'no doze while paused'); gm.resume();
  T+=29000; gm.checkIdle(); ok(!gm.dozing,'pause time not counted');
  T+=1000; gm.checkIdle(); ok(gm.dozing,'doze after 30s of play'); gm.togglePause(); ok(!gm.dozing,'ESC wakes'); }

console.log(`pass ${pass} fail ${fail}`);
