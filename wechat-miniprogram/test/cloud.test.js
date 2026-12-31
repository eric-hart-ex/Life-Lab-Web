'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../miniprogram/lib/data'),C=require('../miniprogram/lib/cloud-sync');
const K='life-lab-native-v1',R=K+':cloud',M=K+':sync';
const clone=v=>JSON.parse(JSON.stringify(v));
const ledger=s=>({lead:s.lead,vehicles:Object.fromEntries(['bike','car'].map(v=>[v,Object.fromEntries(['km','asOf','leadKm'].map(k=>[k,s.vehicles[v][k]]))])),tasks:clone(s.tasks),records:clone(s.records)});
let def;
global.Page=x=>def=x;
require('../miniprogram/pages/home/index.js');
function harness({state=null,marker=null,legacy=null,revision=3,remote,owner='u1'}={}){
 const storage=new Map(), calls=[];
 if(state)storage.set(K,clone(state));if(marker)storage.set(M,marker);if(legacy)storage.set(R,legacy);
 let cloud=revision?{revision,...ledger(remote||D.initial())}:{revision:0},timeout=false,offline=false;
 global.wx={
  getStorageSync:k=>storage.get(k),setStorageSync:(k,v)=>storage.set(k,clone(v)),removeStorageSync:k=>storage.delete(k),
  showToast(){},showModal:o=>o.success({confirm:true}),setClipboardData(){},
  request(o){
   calls.push({url:o.url.split('/').pop(),data:clone(o.data)});
   if(o.url.includes('token?'))return o.success({statusCode:200,data:{user:{id:owner,email:'test@example.invalid'},access_token:'test-token'}});
   if(o.url.includes('logout'))return o.success({statusCode:200,data:{}});
   if(offline)return o.fail({});
   if(o.url.endsWith('/life_read'))return o.success({statusCode:200,data:clone(cloud)});
   if(o.url.endsWith('/life_save')){
    if(o.data.expected!==cloud.revision)return o.success({statusCode:400,data:{message:'revision conflict'}});
    cloud={...clone(o.data.payload),revision:cloud.revision+1};
    if(timeout){timeout=false;return o.fail({})}
    return o.success({statusCode:200,data:cloud.revision});
   }
   throw Error('unexpected request');
  }
 };
 const p={...def,data:clone(def.data),setData(x){Object.assign(this.data,x)}};p.onLoad();
 const action=a=>p.cloud({currentTarget:{dataset:{action:a}},detail:{}});
 const login=()=>p.cloud({currentTarget:{dataset:{}},detail:{value:{email:'test@example.invalid',password:'test-password'}}});
 function edit(km){const next=clone(p.state);next.vehicles.bike.km=km;p.persist(next)}
 return {p,storage,calls,action,login,edit,cloud:()=>cloud,external:s=>{cloud={...ledger(s),revision:cloud.revision+1}},timeout:()=>{timeout=true},offline:v=>{offline=v}};
}
test('登录自动读取，保留本地房贷，保存后直接提交（无额外读取）',async()=>{
 const state=D.initial(),remote=D.initial();remote.vehicles.bike.km=5100;
 state.home={...state.home,principal:500000,apr:3.2,months:240,prepay:0,wait:0,fee:0};
 const h=harness({state,remote});await h.login();
 assert.equal(h.p.state.vehicles.bike.km,5100);assert.equal(h.p.state.home.principal,500000);
 assert.equal(h.p.data.canPush,false);h.edit(5200);assert.equal(h.p.data.canPush,true);
 const before=h.calls.length;await h.action('push');assert.equal(h.calls.length,before+1);
 assert.equal(h.cloud().vehicles.bike.km,5200);assert.equal(h.cloud().revision,4);assert.equal(h.p.data.canPush,false);
 assert.ok(!Object.hasOwn(h.cloud(),'home'));assert.equal(h.storage.get(M).revision,4);
});
test('旧版 owner:revision 标记兼容本机未提交编辑',async()=>{
 const state=D.initial();state.vehicles.bike.km=6100;
 const h=harness({state,legacy:'u1:3'});await h.login();
 assert.equal(h.p.data.canPush,true);assert.equal(h.p.state.vehicles.bike.km,6100);
 await h.action('push');assert.equal(h.cloud().vehicles.bike.km,6100);
});
test('新设备无本地数据，忽略遗留标记并自动读取',async()=>{
 const remote=D.initial();remote.vehicles.bike.km=7000;
 const h=harness({legacy:'u1:3',remote});await h.login();
 assert.equal(h.p.state.vehicles.bike.km,7000);assert.equal(h.p.data.canPush,false);
});
test('本机干净时刷新自动读取其他设备版本',async()=>{
 const h=harness();await h.login();
 const remote=clone(h.p.state);remote.vehicles.bike.km=7400;h.external(remote);
 await h.action('read');assert.equal(h.p.state.vehicles.bike.km,7400);assert.equal(h.p.data.conflict,false);
});
test('并发版本冲突保留草稿，不覆盖云端，确认后才取回',async()=>{
 const h=harness();await h.login();h.edit(7500);
 const remote=D.initial();remote.vehicles.bike.km=7600;h.external(remote);
 await h.action('push');assert.equal(h.p.data.conflict,true);assert.equal(h.p.data.canPush,false);
 assert.equal(h.p.state.vehicles.bike.km,7500);assert.equal(h.cloud().vehicles.bike.km,7600);
 await h.action('pull');assert.equal(h.p.state.vehicles.bike.km,7600);assert.equal(h.storage.get(K+':beforePull').vehicles.bike.km,7500);
});
test('不同账户本机草稿不得隐式提交',async()=>{
 const state=D.initial();state.vehicles.bike.km=8200;
 const h=harness({state,legacy:'another-owner:3'});await h.login();
 assert.equal(h.p.data.conflict,true);assert.equal(h.p.data.canPush,false);
 await h.action('push');assert.equal(h.cloud().revision,3);
});
test('空云端可显式提交初始账本',async()=>{
 const h=harness({revision:0});await h.login();assert.equal(h.p.data.canPush,true);
 await h.action('push');assert.equal(h.cloud().revision,1);assert.equal(h.p.data.canPush,false);
});
test('保存成功但响应超时，读取后确认，避免重复提交',async()=>{
 const h=harness();await h.login();h.edit(8400);h.timeout();await h.action('push');
 assert.equal(h.cloud().revision,4);assert.equal(h.p.data.canPush,false);assert.equal(h.p.data.conflict,false);
 assert.equal(h.calls.filter(r=>r.url==='life_save').length,1);
});
test('断网不丢数据，重读后继续提交',async()=>{
 const h=harness();await h.login();h.edit(9100);h.offline(true);await h.action('push');
 assert.equal(h.p.state.vehicles.bike.km,9100);assert.equal(h.p.data.canPush,false);
 h.offline(false);await h.action('read');assert.equal(h.p.data.canPush,true);
 await h.action('push');assert.equal(h.cloud().vehicles.bike.km,9100);
});
test('恢复备份后解除上传资格',async()=>{
 const h=harness();await h.login();const s=clone(h.p.state);s.vehicles.bike.km=9200;h.p.persist(s,true);
 assert.equal(h.p.data.canPush,false);await h.action('read');assert.equal(h.p.data.conflict,true);assert.equal(h.p.state.vehicles.bike.km,9200);
});
test('规范化忽略 JSON 键顺序和记录顺序',()=>{
 const p=ledger(D.initial()),q=clone(p);q.tasks.reverse();q.records.reverse();q.vehicles={car:q.vehicles.car,bike:q.vehicles.bike};
 assert.equal(C.canonical(p),C.canonical(q));
});
