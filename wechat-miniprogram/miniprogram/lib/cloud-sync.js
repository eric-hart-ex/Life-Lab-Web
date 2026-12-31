'use strict';
// Canonical comparison ignores server-side object ordering and row ordering.
function canonical(payload){
 if(!payload)return null;
 const order=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
 const sorted=v=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.keys(v).sort().reduce((o,k)=>(o[k]=sorted(v[k]),o),{}):v;
 return JSON.stringify(sorted({...payload,tasks:payload.tasks.slice().sort(order),records:payload.records.slice().sort(order)}));
}
function readMarker(raw,legacy){
 if(raw&&typeof raw.owner==='string'&&Number.isSafeInteger(raw.revision)&&raw.revision>=0)
  return {owner:raw.owner,revision:raw.revision,baseline:typeof raw.baseline==='string'?raw.baseline:null};
 if(typeof legacy==='string'){
  const i=legacy.lastIndexOf(':');
  if(i>0&&/^\d+$/.test(legacy.slice(i+1))){
   const revision=Number(legacy.slice(i+1));
   if(Number.isSafeInteger(revision))return {owner:legacy.slice(0,i),revision,baseline:null};
  }
 }
 return null;
}
function decide({owner,revision,marker,hasLocal,local,remote,initial}){
 if(revision>0&&local!==null&&local===remote)return 'match';
 if(!hasLocal)return revision>0?'pull':'new';
 const same=marker&&marker.owner===owner;
 // Migrate the prior version's owner:revision stamp without discarding edits.
 if(same&&marker.revision===revision&&(!marker.baseline||marker.baseline===remote))return 'keep';
 if(!marker&&local!==null&&local===initial)return revision>0?'pull':'new';
 if(same&&marker.baseline!==null&&marker.baseline===local)return revision>0?'pull':'new';
 if(revision===0&&(!marker||same))return 'new';
 return 'conflict';
}
module.exports={canonical,readMarker,decide};
