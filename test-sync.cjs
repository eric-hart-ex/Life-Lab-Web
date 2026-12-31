const assert=require('node:assert/strict');
const Sync=require('./sync-core.js');
const base={revision:4,owner:'A',marker:null,hasLocal:true,localText:'base',remoteText:'cloud',initialText:'blank',localHash:'local-hash',remoteHash:'cloud-hash'};
function test(overrides,expected){assert.equal(Sync.decide({...base,...overrides}),expected,JSON.stringify(overrides))}
// New browser: auto-read, even if a stale revision marker remains.
test({hasLocal:false,marker:{owner:'A',revision:4,hash:null}},'pull');
test({localText:'blank'},'pull');
test({localText:'cloud'},'match');
// Existing synchronized session: pending local changes may be submitted.
test({marker:{owner:'A',revision:4,hash:'cloud-hash'}},'keep');
test({marker:{owner:'A',revision:4,hash:null}},'keep');
// Clean old browser automatically advances to a newer revision.
test({marker:{owner:'A',revision:3,hash:'local-hash'}},'pull');
// Dirty old browser preserves draft and refuses silent overwrite.
test({marker:{owner:'A',revision:3,hash:'old-hash'}},'conflict');
test({marker:{owner:'A',revision:3,hash:null}},'conflict');
test({marker:{owner:'B',revision:4,hash:'local-hash'}},'conflict');
test({},'conflict');
// Empty account may initialize; do not upload another account's local draft.
test({revision:0,remoteText:null,remoteHash:null},'new');
test({revision:0,remoteText:null,remoteHash:null,marker:{owner:'B',revision:4,hash:'local-hash'}},'conflict');
test({revision:0,remoteText:null,remoteHash:null,hasLocal:false},'new');
// Out-of-band change without revision update also remains a conflict.
test({marker:{owner:'A',revision:4,hash:'old-hash'}},'conflict');
assert.deepEqual(Sync.parseMarker(null,'A:3'),{owner:'A',revision:3,hash:null});
assert.deepEqual(Sync.parseMarker('{"owner":"A","revision":4,"hash":"digest"}'),{owner:'A',revision:4,hash:'digest'});
assert.equal(Sync.parseMarker('{"owner":"A","revision":-1}'),null);
(async()=>{
 const a=await Sync.fingerprint('test');
 assert.equal(a,'9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08');
 assert.notEqual(a,await Sync.fingerprint('change'));
 console.log('PASS: automatic read, one-click draft submission eligibility, revision conflict, account isolation, empty storage and fingerprints');
 // Exercise actual UI handlers using synthetic data and a mocked RPC server.
 const fs=require('node:fs'),vm=require('node:vm'),{initial}=require('./data.js');
 const nodes=new Map(),storage=new Map(),requests=[];
 const element=key=>{
   if(!nodes.has(key))nodes.set(key,{hidden:false,disabled:false,textContent:'',inert:false,
     classList:{toggle(){}},setAttribute(){},reset(){},querySelector:s=>element(s)});
   return nodes.get(key);
 };
 element('form').elements=[{value:'mock@example.invalid'},{value:'mock-password'}];
 const panel=element('panel');panel.querySelector=element;
 let cloud={revision:1,...initial()};delete cloud.home;delete cloud.version;
 cloud.vehicles.bike.km=123;cloud.vehicles.bike.asOf='2026-12-31';
 const ctx={
   document:{createElement:()=>panel},mount:{before(){},inert:false},$:element,
   localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
   state:initial(),cache:'',key:'mock-ledger',readOnly:false,initial,validate:x=>x,
   cloudChanged(){},cloudPending(){},cloudLabel(){},CloudSync:Sync,
   render(){},notify(){},warning(){},download(){},stamp:()=> '2026-12-31',confirm:()=>true,AbortSignal,
   fetch:async(url,o)=>{
     const body=JSON.parse(o.body);requests.push({url,body});
     if(url.includes('/auth/v1/token'))return Response.json({access_token:'mock-token',user:{id:'A'}});
     if(url.endsWith('/life_read'))return Response.json(cloud);
     if(url.endsWith('/life_save')){
       assert.equal(Object.hasOwn(body.payload,'home'),false);
       if(body.expected!==cloud.revision)return Response.json({message:'revision conflict'},{status:400});
       cloud={revision:cloud.revision+1,...body.payload};return Response.json(cloud.revision);
     }
     throw Error('Unexpected RPC');
   }
 };
 ctx.persist=(copy,restore=false)=>{ctx.state=copy;ctx.cache=JSON.stringify(copy);storage.set(ctx.key,ctx.cache);ctx.cloudChanged(restore)};
 const source=fs.readFileSync(require('node:path').join(__dirname,'app.js'),'utf8');
 vm.runInNewContext(source.slice(source.lastIndexOf(';(()=>{')),ctx);
 const evt={preventDefault(){}};
 await element('form').onsubmit(evt);
 assert.equal(ctx.state.vehicles.bike.km,123);
 assert.equal(element('#cloud-submit').disabled,true);
 let next=JSON.parse(JSON.stringify(ctx.state));next.vehicles.bike.km=124;ctx.persist(next);
 assert.equal(element('#cloud-submit').disabled,false);
 await element('#cloud-submit').onclick(evt);
 assert.equal(cloud.vehicles.bike.km,124);assert.equal(cloud.revision,2);
 assert.equal(element('#cloud-submit').disabled,true);
 assert.equal(requests.filter(x=>x.url.endsWith('/life_read')).length,1);
 next=JSON.parse(JSON.stringify(ctx.state));next.vehicles.bike.km=125;ctx.persist(next);
 cloud={...cloud,revision:3,vehicles:{...cloud.vehicles,car:{...cloud.vehicles.car,km:456}}};
 await element('#cloud-submit').onclick(evt);
 assert.equal(ctx.state.vehicles.bike.km,125);
 assert.equal(cloud.vehicles.bike.km,124);
 assert.equal(cloud.vehicles.car.km,456);
 assert.equal(element('.cloud-conflict').hidden,false);
 assert.equal(element('#cloud-submit').disabled,true);
 console.log('PASS: actual handlers auto-load, submit directly, exclude mortgage, and preserve local/cloud versions on conflict');
})().catch(e=>{console.error(e);process.exitCode=1});
