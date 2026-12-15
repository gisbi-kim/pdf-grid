const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const viewer = path.resolve(__dirname,'../../viewer/index.html');
const html = fs.readFileSync(fs.existsSync(viewer) ? viewer : path.resolve(__dirname,'../../index.html'),'utf8');
function section(start,end){
  const from=html.indexOf(start);
  assert.ok(from>=0 && html.indexOf(end,from)>from);
  return html.slice(from,html.indexOf(end,from));
}
test('row window includes every sheet intersecting the preload margin',()=>{
  const ctx={items:Array.from({length:241},(_,i)=>i),cellH:800,GAP:20,PAD:32,stage:{clientHeight:871}};
  vm.runInNewContext(section('function nearbyRows(', 'const resident='),ctx);
  for(const cols of [1,2,7,10])for(const scale of [.08,.9,4]){
    Object.assign(ctx,{cols,scale});
    for(const top of [0,32,300,900,2310,26000,100000]){
      ctx.stage.scrollTop=top;
      const rows=ctx.nearbyRows();
      for(const i of ctx.items){
        const y=32+Math.floor(i/cols)*820*scale;
        if(y<top+1171 && y+800*scale>top-300)assert.ok(rows.includes(i));
      }
    }
  }
});
test('search keeps original offsets for Korean, ligatures and combining marks',()=>{
  const ctx={};
  vm.runInNewContext(section('let searchSegmenter;', 'async function searchText'),ctx);
  for(const [text,query,expected] of [
    ['PDF 한글','pdf','PDF'],['문서 한글','한글','한글'],['oﬃce','ffi','ﬃ'],
    ['e\u0301문서','é','e\u0301'],['한글','한','한'],['ab\ncd','b c','b\nc']
  ]){
    const {value,starts,ends}=ctx.foldSearch(text);
    const at=value.indexOf(query);
    assert.ok(at>=0);
    assert.equal(text.slice(starts?.[at]??at,ends?.[at+query.length-1]??(at+query.length)),expected);
  }
});
test('mounted sheets follow jumps in page order and keep overlapping nodes',()=>{
  const children=[],removed=[];
  const world={insertBefore(el,before){
    children.splice(before?children.indexOf(before):children.length,0,el);
    el.parentNode=this;
  }};
  const items=Array.from({length:1001},(_,index)=>({index,el:{index,remove(){
    removed.push(index);children.splice(children.indexOf(this),1);this.parentNode=null;
  }}}));
  const ctx={world,items,mounted:[],cellH:800,GAP:20,PAD:32,cols:2,scale:1,
    stage:{clientHeight:850},positionItem(){}};
  vm.runInNewContext(section('function mountRows()', 'let jumpQueued'),ctx);
  for(const top of [0,820,1640,820,399000,409200,0]){
    const previous=children.slice();
    removed.length=0;ctx.stage.scrollTop=top;ctx.mountRows();
    assert.ok(children.length<=10);
    assert.deepEqual(children.map(el=>el.index),ctx.mounted.map(item=>item.index));
    for(const el of children)if(previous.includes(el))assert.ok(!removed.includes(el.index));
    for(const item of items){
      const y=32+Math.floor(item.index/2)*820;
      if(y<top+1150&&y+800>top-300)assert.ok(children.includes(item.el));
    }
  }
});
test('a result spanning text runs moves its active state without rebuilding marks',()=>{
  const mark=active=>({classList:{active,add(){this.active=true},remove(){this.active=false}}});
  const a=mark(true),b=mark(true),c=mark(false);
  const item={index:0,searchLayer:{style:{}},searchDivs:[],searchPaintEpoch:3,
    unitScale:1,searchPaintActive:0,marks:new Map([[0,[a,b]],[1,[c]]])};
  const ctx={stage:{dataset:{}},doc:{},searchEpoch:3,searchActive:1,searchMatches:[{},{}],
    searchByPage:new Map([[0,[]]]),nearbyRows:()=>[item],nearby:()=>true,scale:1};
  vm.runInNewContext(section('function paintSearchLayers()', 'function queueSearch('),ctx);
  ctx.paintSearchLayers();
  assert.deepEqual([a,b,c].map(m=>m.classList.active),[false,false,true]);
  ctx.searchActive=0;ctx.paintSearchLayers();
  assert.deepEqual([a,b,c].map(m=>m.classList.active),[true,true,false]);
});

test('page turns prepare both directions before speculative work and bound the offscreen pixels',()=>{
  const items=Array.from({length:50},(_,index)=>({
    index,top:index*400,left:0,w:500,h:400,rawW:500,rawH:400
  }));
  const ctx=vm.createContext({
    stage:{scrollTop:4000,clientHeight:800,scrollLeft:0,clientWidth:500},
    setTimeout:()=>0,clearTimeout(){},document:{hidden:false},navigator:{deviceMemory:8},devicePixelRatio:1,
    scale:1,nearbyRows:()=>items,targetScale:()=>1
  });
  vm.runInContext(section('let lastTop=', 'function needsRender('),ctx);
  const queue=()=>Array.from(vm.runInContext('planScreens();renderQueue',ctx),it=>it.index);
  assert.deepEqual(queue(),[10,11,12,13,9,8,14,15]);
  ctx.stage.scrollTop=3600;
  assert.deepEqual(queue(),[9,10,8,7,11,12,6,5]);
  ctx.setTimeout=()=>1;
  ctx.stage.scrollTop=4000;
  items[9].canvas={};
  assert.deepEqual(queue(),[10,11,12,13,14,15]);
  assert.ok(vm.runInContext('wanted.has(nearbyRows()[9])&&!wanted.has(nearbyRows()[8])',ctx));
  vm.runInContext('settleTimer=0',ctx);
  ctx.stage.scrollTop=3600;ctx.setTimeout=()=>0;
  ctx.targetScale=()=>5;
  assert.deepEqual(queue(),[9,10,8,7,11]);
  ctx.devicePixelRatio=2;
  assert.deepEqual(queue(),[9,10,8,7,11,12]);
  ctx.navigator.deviceMemory=4;
  assert.deepEqual(queue(),[9,10,8,7,11]);
  ctx.document.hidden=true;
  assert.deepEqual(queue(),[9,10]);
});
