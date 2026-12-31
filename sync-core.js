'use strict';
// Sync decisions depend on an authenticated owner, the server's revision and
// a fingerprint of the last successfully read/written vehicle payload.
const CloudSync=(()=>{
 function parseMarker(raw,legacy=''){
   try{
     const m=JSON.parse(raw||'null');
     if(m&&typeof m.owner==='string'&&m.owner&&Number.isSafeInteger(m.revision)&&m.revision>=0)
       return {owner:m.owner,revision:m.revision,hash:typeof m.hash==='string'?m.hash:null};
   }catch{}
   const at=legacy.lastIndexOf(':');
   if(at>0&&/^\d+$/.test(legacy.slice(at+1))){
     const revision=Number(legacy.slice(at+1));
     if(Number.isSafeInteger(revision))return {owner:legacy.slice(0,at),revision,hash:null};
   }
   return null;
 }
 async function fingerprint(value){
   if(!globalThis.crypto?.subtle)return null;
   const hash=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
   return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
 }
 function decide({revision,owner,marker,hasLocal,localText,remoteText,initialText,localHash,remoteHash}){
   const sameOwner=marker?.owner===owner;
   if(revision>0&&localText===remoteText)return 'match';
   // If the local ledger itself was removed, a leftover revision marker
   // must never permit a blank template to overwrite the cloud.
   if(!hasLocal)return revision>0?'pull':'new';
   if(sameOwner&&marker.revision===revision&&(!marker.hash||marker.hash===remoteHash))return 'keep';
   // A different account's local draft is never sent to this account.
   if(!marker&&localText===initialText)return revision>0?'pull':'new';
   if(sameOwner&&marker.hash&&marker.hash===localHash)return revision>0?'pull':'new';
   if(revision===0&&(!marker||sameOwner))return 'new';
   return 'conflict';
 }
 return {parseMarker,fingerprint,decide};
})();
if(typeof module!=='undefined')module.exports=CloudSync;
