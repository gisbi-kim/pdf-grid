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
  vm.runInNewContext(section('function nearbyRows()', 'const resident='),ctx);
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
