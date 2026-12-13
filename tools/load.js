const fs=require('fs'),vm=require('vm'),path=require('path');
module.exports=function(dir){
  const ctx={console,Math,Date,module:undefined};
  vm.createContext(ctx);
  for(const f of ['life_config.js','tile.js','grid.js','game_manager.js'])
    vm.runInContext(fs.readFileSync(path.join(dir,'js',f),'utf8')+'\n;this.__x=1;',ctx,{filename:f});
  vm.runInContext(`
    function In(){ this.events={} } In.prototype.on=function(e,c){this.events[e]=c};
    function Act(){ this.calls=0 } Act.prototype.actuate=function(g,m){this.calls++;this.meta=m};
    function St(){ this.b=0 } St.prototype.getBestScore=function(){return this.b}; St.prototype.setBestScore=function(s){this.b=s};
    GameManager.prototype.startTimer=function(){ this.startTime=this.now(); this.nextTransformAt=this.startTime+5000; };
    this.In=In;this.Act=Act;this.St=St;this.make=function(){ var gm=new GameManager(LIFE_CONFIG.boardSize,In,Act,St); gm.begin('테스터'); return gm; };
  `,ctx);
  return ctx;
};
