'use strict';
const L=require('../../lib/core'), D=require('../../lib/data'), C=require('../../lib/cloud-sync');
const tabs=[{id:'all',name:'总览'},{id:'bike',name:'摩托车'},{id:'car',name:'汽车'},{id:'home',name:'房贷'},{id:'settings',name:'设置'}];
const key='life-lab-native-v1', groups=['保养','保险','年检','维修','其他'], levels=['已逾期','今天到期','需关注','已安排','已安排','待补录','已完成'];
const money=n=>Number(n||0).toFixed(2), uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const number=v=>v===''||v===null||v===undefined?null:Number(v);
function validState(s){
 if(!s||s.version!==1||!s.vehicles||!s.home||!Array.isArray(s.tasks)||!Array.isArray(s.records)||!Number.isInteger(s.lead)||s.lead<1||s.lead>180)throw Error('备份格式错误');
 const num=(v,max)=>v===null||(Number.isFinite(v)&&v>=0&&v<=max);
 const date=v=>v===''||L.dateOK(v);
 for(const v of ['bike','car']){const x=s.vehicles[v];if(!x||!num(x.km,9999999)||!date(x.asOf)||!Number.isInteger(x.leadKm)||x.leadKm<1||x.leadKm>10000)throw Error('车辆数据错误');}
 const ids=new Set();
 for(const t of s.tasks.concat(s.records)){
  if(!t||typeof t.id!=='string'||ids.has(t.id)||!['bike','car'].includes(t.v)||!groups.includes(t.group)||typeof t.title!=='string'||!t.title.trim()||t.title.length>100||typeof t.note!=='string'||!date(t.date)||!num(t.km,9999999))throw Error('事项数据错误');
  ids.add(t.id);
 }
 for(const t of s.tasks)if(!num(t.step,999999)||!num(t.months,240)||![t.closed,t.review,t.grid].every(v=>typeof v==='boolean'))throw Error('计划数据错误');
 for(const r of s.records)if(!L.dateOK(r.date)||!num(r.cost,1e9))throw Error('费用数据错误');
 const h=s.home;
 if(!date(h.date)||!date(h.asOf)||!num(h.principal,1e9)||!num(h.apr,100)||!num(h.months,600)||!num(h.prepay,1e9)||!num(h.fee,1e9)||!num(h.wait,600)||!['annuity','principal'].includes(h.method))throw Error('贷款数据错误');
 if(h.principal!==null)L.loan(h);
 return s;
}
const field=(key,label,type,value,options)=>({key,label,type,value:value==null?'':String(value),options:options||[],index:0});
const select=(key,label,options,index)=>({key,label,type:'select',options,index,value:String(index)});
function lifePayload(s){
 const {vehicles,tasks,records,lead}=s;
 if(s.version!==1||!vehicles?.car||!vehicles.bike||!Array.isArray(tasks)||!Array.isArray(records)||!Number.isInteger(lead)||lead<1||lead>180)throw Error('请选择完整的车房手账 v1 备份');
 const ids=new Set(),pick=(o,fields)=>pairs(fields.split(' ').filter(k=>Object.prototype.hasOwnProperty.call(o,k)).map(k=>[k,o[k]]));
 for(const x of [...tasks,...records]){
 if(!/^[a-zA-Z0-9_-]{1,80}$/.test(x.id)||ids.has(x.id)||!['car','bike'].includes(x.v)||!['保养','保险','年检','维修','其他'].includes(x.group)||!(x.title&&x.title.trim())||x.title.length>60||typeof x.note!=='string'||x.note.length>500||typeof x.date!=='string'||!(x.km===null||Number.isInteger(x.km)))throw Error('记录不兼容或编号重复，请检查标题、分类和里程');
 ids.add(x.id)
 }
 for(const x of records)if(x.cost!==null&&(!Number.isFinite(x.cost)||x.cost<0||Math.round(x.cost*100)/100!==x.cost))throw Error('费用须非负且最多两位小数');
 const common='id v group title note km date';
 return {lead,vehicles:pairs(['bike','car'].map(v=>[v,pick(vehicles[v],'km asOf leadKm')])),tasks:tasks.map(x=>pick(x,common+' step months closed review grid')),records:records.map(x=>pick(x,common+' cost taskId'))}
}
const base='https://crrmkcnmridrffwqweix.supabase.co',apikey='sb_publishable_WAAxNgr34HLk-qBsJogJ8w_ux6jq1S4';

function pairs(items){const o={};items.forEach(([k,v])=>o[k]=v);return o}
const revKey=key+':cloud', syncKey=key+':sync';
const payloadText=s=>C.canonical(lifePayload(s));
const initialText=payloadText(D.initial());
function revisionMarker(){return C.readMarker(wx.getStorageSync(syncKey),wx.getStorageSync(revKey))}
function request(path,data,token){
 return new Promise((resolve,reject)=>{
 const header={apikey,'Content-Type':'application/json'};
 if(token)header.Authorization='Bearer '+token;
 wx.request({url:base+path,method:'POST',timeout:18000,data,header,
 success:r=>{
 if(r.statusCode>=200&&r.statusCode<300)return resolve(r.data);
 reject(Error(r.data&&r.data.message==='revision conflict'?'云端版本已变化，本机修改已保留':r.statusCode===401?'登录已过期，请退出重登':path.includes('token?')?'登录失败，请检查邮箱和密码':'同步失败，请检查记录格式和网络后重试'));
 },fail:()=>reject(Error('请求未确认，请检查网络及 request 合法域名'))});
 });
}
function agree(title,content){return new Promise(resolve=>wx.showModal({title,content,success:r=>resolve(r.confirm),fail:()=>resolve(false)}))}

Page({
 onUnload(){this.auth=null;this.remote=null;this.gone=true},
 localText(){try{return payloadText(this.state)}catch(e){return null}},
 markBaseline(revision,baseline){
  this.baseline=baseline;this.ready=true;this.conflict=false;
  // Save the exact canonical baseline, not credentials. A storage failure must
  // not turn a confirmed cloud write into an apparent failure.
  try{
   wx.setStorageSync(syncKey,{owner:this.auth.id,revision,baseline});
   wx.setStorageSync(revKey,this.auth.id+':'+revision);
   this.stampWarning='';
  }catch(e){this.stampWarning='云端已确认；本机同步标记未保存，下次登录可能需核对。'}
 },
 cloudStatus(message){
  const logged=!!this.auth,dirty=logged&&this.ready&&(this.remote.revision===0||this.localText()!==this.baseline);
  let status=message||(!logged?'登录后自动读取云端车辆账本':this.conflict?'检测到其他设备更新，本机修改已保留':!this.ready?'尚未读取云端，请重试':dirty?'有修改待提交':'已与云端同步');
  if(this.stampWarning&&logged)status+=' · '+this.stampWarning;
  this.setData({cloudStatus:status,canPush:!!dirty&&!this.readOnly&&!this.conflict,conflict:!!this.conflict,canPull:!!this.conflict&&!!this.remote&&this.remote.revision>0&&!this.readOnly,cloudRevision:this.remote?this.remote.revision:null});
 },
 useRemote(latest){
  if(!latest.revision)throw Error('云端尚无账本');
  const next=validState({...this.state,...lifePayload({...latest,version:1})});
  // Always leave the pre-pull ledger locally recoverable.
  if(this.hasLocal)wx.setStorageSync(key+':beforePull',this.state);
  this.pulling=true;
  try{this.persist(next)}finally{this.pulling=false}
  this.remote=latest;
  this.markBaseline(latest.revision,payloadText(next));
 },
 async loadCloud(){
  if(this.readOnly)throw Error('本机账本读取失败，请先恢复备份');
  const latest=await request('/rest/v1/rpc/life_read',{},this.auth.token);
  if(this.gone)return;
  if(!latest||!Number.isSafeInteger(latest.revision)||latest.revision<0)throw Error('读取版本失败');
  if(latest.revision)validState({...this.state,...lifePayload({...latest,version:1})});
  const remote=latest.revision?payloadText({...latest,version:1}):null;
  const local=this.localText(),marker=revisionMarker();
  const decision=C.decide({owner:this.auth.id,revision:latest.revision,marker,hasLocal:this.hasLocal,local,remote,initial:initialText});
  this.remote=latest;
  if(decision==='pull'){this.useRemote(latest);this.cloudStatus('已自动读取云端最新账本');}
  else if(decision==='conflict'){
   this.ready=false;this.conflict=true;this.baseline=null;
   this.cloudStatus(latest.revision?'云端与本机存在版本差异。本机未提交的修改已保留，请先备份再处理。':'当前账户云端为空，但本机账本属于另一账户或来自恢复备份。请核对登录账户。');
  }else{this.markBaseline(latest.revision,remote);this.cloudStatus();}
 },
 async cloud(e){
  if(this.data.busy)return;
  const action=e.detail&&e.detail.value&&e.detail.value.email!==undefined?'login':e.currentTarget.dataset.action;
  this.setData({busy:true,cloudError:''});
  try{
   if(action==='exit'){
    const auth=this.auth;this.auth=null;this.remote=null;this.ready=false;this.conflict=false;this.stampWarning='';
    this.setData({account:''});this.cloudStatus();
    if(auth)await request('/auth/v1/logout?scope=local',{},auth.token);
    return;
   }
   if(action==='login'){
    const {email,password}=e.detail.value;
    if(!email.trim()||!password)throw Error('请输入邮箱和应用密码');
    const a=await request('/auth/v1/token?grant_type=password',{email:email.trim(),password});
    if(this.gone)return;
    if(!a.user||!a.user.id||!a.access_token)throw Error('登录响应异常');
    this.auth={id:a.user.id,token:a.access_token};this.ready=false;this.conflict=false;this.remote=null;this.stampWarning='';
    this.setData({account:a.user.email||email.trim()});
   }
   if(!this.auth)throw Error('请先登录云端账本');
   if(action==='pull'){
    if(!this.conflict||!this.remote?.revision)throw Error('没有需要手动处理的云端版本');
    if(!await agree('使用云端最新账本','本机车辆账本将被替换，未提交的修改可能丢失。请先复制备份。房贷保留。'))return;
    // Re-read after confirmation; never replace with a stale conflict snapshot.
    const latest=await request('/rest/v1/rpc/life_read',{},this.auth.token);
    if(this.gone)return;
    if(!latest||!Number.isSafeInteger(latest.revision)||latest.revision<=0)throw Error('云端账本已变化，请刷新核对');
    this.useRemote(latest);this.cloudStatus('已读取云端账本');return;
   }
   if(action==='push'){
    if(this.readOnly||!this.ready||this.conflict||!this.remote)throw Error('请先读取云端账本');
    const expected=this.remote.revision,payload=lifePayload(validState(this.state)),sent=C.canonical(payload);
    if(expected>0&&sent===this.baseline){this.cloudStatus('已与云端同步');return;}
    try{
     const v=await request('/rest/v1/rpc/life_save',{expected,payload},this.auth.token);
     if(this.gone)return;
     if(v!==expected+1)throw Error('云端保存结果未确认');
     this.remote={...payload,revision:v};
     this.markBaseline(v,sent);this.cloudStatus('已提交到云端');
     wx.showToast({title:'提交成功'});return;
    }catch(err){
     // A rejected or timed-out write may have actually succeeded. Reconcile
     // using the old baseline instead of blindly retrying the write.
     this.ready=false;
     try{await this.loadCloud()}catch(readErr){this.cloudStatus('提交结果未确认，请刷新或重新登录；本机修改已保留');throw err}
     if(this.gone)return;
     if(this.ready&&this.remote.revision>0&&this.localText()===this.baseline){this.cloudStatus('已确认云端账本');wx.showToast({title:'已同步'});return;}
     throw err;
    }
   }
   await this.loadCloud();
  }catch(err){
   if(!this.gone){this.setData({cloudError:err.message||'同步失败，请重试'});this.cloudStatus();}
  }finally{if(!this.gone)this.setData({busy:false})}
 },
 goCloud(){if(this.data.busy)return;this.setData({tab:'settings'});this.refresh();},

 data:{tabs,tab:'all',modal:null,formError:'',showPending:false,loanResult:null,account:'',busy:false,cloudStatus:'登录后自动读取云端车辆账本',canPush:false,conflict:false,canPull:false,cloudRevision:null,cloudError:''},
 onLoad(){
  this.state=D.initial();this.hasLocal=false;this.ready=false;this.conflict=false;
  try{const saved=wx.getStorageSync(key);if(saved){this.state=validState(saved);this.hasLocal=true;}}catch(e){this.readOnly=true;wx.showModal({title:'读取失败',content:'原数据暂未覆盖。请先检查备份，再从设置恢复。',showCancel:false});}
  this.refresh();
 },
 persist(next,restore=false){
  validState(next);
  if(this.readOnly&&!restore)throw Error('原数据读取失败，请先恢复备份');
  if(this.data.busy&&!this.pulling)throw Error('同步中，请稍后再保存');
  if(restore){
   // Imported backups are not automatically authorized to overwrite cloud.
   wx.setStorageSync(syncKey,{owner:'restored',revision:0,baseline:null});
   wx.removeStorageSync(revKey);
   this.ready=false;this.conflict=!!this.auth;this.baseline=null;
  }
  wx.setStorageSync(key,next);this.state=next;this.hasLocal=true;this.readOnly=false;this.refresh();
  if(this.auth&&!this.pulling){this.setData({cloudError:''});this.cloudStatus();}
 },
 refresh(){
  const s=this.state, today=L.today(), t=this.data.tab;
  const decorate=x=>{
   const st=L.status(x,s.vehicles[x.v],today,s.lead);
   const detail=[x.date?'到期 '+x.date:'',x.km!=null?'目标 '+x.km.toLocaleString('zh-CN')+' km':'',st.left!=null?'剩余 '+st.left+' km':''].filter(Boolean).join(' · ')||'待补充日期或里程';
   return {...x,level:st.level<=1?'urgent':st.level===5?'missing':'normal',status:levels[st.level],detail,weight:st.weight,rank:st.level};
  };
  const tasks=s.tasks.map(decorate).sort((a,b)=>a.rank-b.rank||a.weight-b.weight);
  const reminders=tasks.filter(x=>x.rank<3||(this.data.showPending&&x.rank===5));
  const assets=['bike','car','home'].map(v=>{
   const next=tasks.find(x=>x.v===v&&!x.closed&&(x.km!=null||x.date));
   const nextValue=v==='home'?(s.home.date||'提前还款试算'):next?(next.km!=null&&s.vehicles[v].km!=null?'剩余 '+Math.max(0,next.km-s.vehicles[v].km).toLocaleString('zh-CN')+' km':next.date||'待补录'):'待设置';
   return {id:v,name:D.names[v],image:'/assets/'+v+'.jpg',value:v==='home'?(s.home.principal==null?'待补录':'¥'+money(s.home.principal)):(s.vehicles[v].km==null?'待补录':s.vehicles[v].km.toLocaleString('zh-CN')+' km'),caption:v==='home'?'剩余本金':'当前里程',nextLabel:v==='home'?'还款计划':'最近节点',nextValue};
  });
  let loanResult=null,h=s.home;
  if(h.principal!=null){try{const q=L.loan(h);loanResult=[['降月供',q.lower],['缩期限',q.shorter]].map(([name,p])=>({name,net:'净节息 ¥'+money(p.net),detail:'首期月供 ¥'+money(p.first)+' · 总期数 '+p.count+' 期'}));}catch(e){loanResult=null;}}
  const vehicle=s.vehicles[t];
  const due=L.dateOK(h.date)&&L.days(h.date,today)<=s.lead?'下次扣款 '+h.date+'，请核对银行实际扣款情况。':'';
  this.setData({homeReminder:due});
  this.setData({today,assets,reminders,detailImage:'/assets/'+(t==='car'?'car':'bike')+'.jpg',lead:s.lead,annual:money(s.records.filter(r=>r.date.startsWith(today.slice(0,4))).reduce((a,r)=>a+(r.cost||0),0)),assetName:D.names[t]||'',mileage:vehicle?.km==null?'待补录':vehicle.km.toLocaleString('zh-CN')+' km',asOf:vehicle?.asOf||'读数日期待补录',vehicleTasks:tasks.filter(x=>x.v===t),vehicleRecords:s.records.filter(x=>x.v===t).sort((a,b)=>b.date.localeCompare(a.date)).map(x=>({...x,costText:x.cost==null?'未记金额':'¥'+money(x.cost)})),principal:h.principal==null?'待补录':'¥'+money(h.principal),loanInfo:h.principal==null?'请按银行账单填写':'年利率 '+h.apr+'% · 剩余 '+h.months+' 期',loanResult});
 },
 switchTab(e){if(this.data.busy)return;this.setData({tab:e.currentTarget.dataset.id});this.refresh();},
 togglePending(){this.setData({showPending:!this.data.showPending});this.refresh();},
 noop(){},
 openForm(e){
  if(this.data.busy)return;
  const kind=e.currentTarget.dataset.kind,t=this.data.tab,s=this.state,h=s.home;
  let fields=[],title='',id='';
  const vehicle=select('v','车辆',[D.names.bike,D.names.car],t==='car'?1:0);
  if(kind==='km'){title='更新里程';fields=[field('km','仪表里程 km','number',s.vehicles[t].km),field('asOf','读数日期','date',L.today())];}
  if(kind==='record'){title='记一笔';fields=[vehicle,field('title','项目','text',''),select('group','类别',groups,0),field('date','发生日期','date',L.today()),field('km','里程 km（选填）','number',null),field('cost','实付金额 元','number',null),field('note','备注','textlong','')];}
  if(kind==='task'){title='添加事项';fields=[vehicle,field('title','事项名称','text',''),select('group','类别',groups,0),field('date','到期日期（可不填）','date',''),field('km','目标里程（可不填）','number',null),field('step','循环间隔 km（可不填）','number',null),field('months','循环间隔月（可不填）','number',null),field('note','备注','textlong','')];}
  if(kind==='loan'){title='贷款与试算参数';fields=[field('principal','剩余本金 元','number',h.principal),field('apr','执行年利率 %','number',h.apr),field('months','剩余期数（月）','number',h.months),select('method','还款方式',['等额本息','等额本金'],h.method==='principal'?1:0),field('prepay','计划提前还本金 元','number',h.prepay),field('wait','提前还款前正常还款期数','number',h.wait||0),field('fee','一次性费用 元','number',h.fee||0),field('date','下次扣款日（选填）','date',h.date)];}
  if(kind==='settings'){title='提醒设置';fields=[field('lead','提前提醒天数','number',s.lead)];}
  if(kind==='restore'){title='恢复备份';fields=[field('json','粘贴完整 JSON，将覆盖本机账本','textlong','')];}
  this.setData({modal:{kind,title,fields,id},formError:''});
 },
 editTask(e){
  if(this.data.busy)return;
  const id=e.currentTarget.dataset.id,x=this.state.tasks.find(t=>t.id===id);if(!x)return;
  const fields=[field('title','事项名称','text',x.title),field('date','到期日期','date',x.date),field('km','目标里程 km','number',x.km),field('step','循环间隔 km','number',x.step),field('months','循环间隔月','number',x.months),field('note','备注','textlong',x.note)];
  this.setData({modal:{kind:'edit',title:x.title,fields,id},formError:''});
 },
 changeField(e){
  const m=this.data.modal,k=e.currentTarget.dataset.key,fs=m.fields.map(f=>({...f}));
  const f=fs.find(a=>a.key===k);if(!f)return;
  if(f.type==='select'){f.index=Number(e.detail.value);f.value=String(f.index);}else f.value=e.detail.value;
  this.setData({modal:{...m,fields:fs},formError:''});
 },
 clearDate(e){const m=this.data.modal,k=e.currentTarget.dataset.key;this.setData({modal:{...m,fields:m.fields.map(f=>f.key===k?{...f,value:''}:f)}});},
 closeForm(){this.setData({modal:null,formError:''});},
 saveForm(){
  const m=this.data.modal;if(!m)return;
  const f=Object.fromEntries(m.fields.map(x=>[x.key,x.value])),s=JSON.parse(JSON.stringify(this.state)),t=this.data.tab;
  const n=k=>number(f[k]),v=Number(f.v)===1?'car':'bike',str=k=>(f[k]||'').trim();
  try{
   if(m.kind==='km'){if(n('km')==null||!Number.isInteger(n('km'))||!L.dateOK(f.asOf))throw Error('请填写整数里程和日期');s.vehicles[t].km=n('km');s.vehicles[t].asOf=f.asOf;}
   if(m.kind==='record'||m.kind==='task'){
    if(!str('title')||!groups[Number(f.group)])throw Error('请填写事项名称和类别');
    const common={id:uid(),v,title:str('title'),group:groups[Number(f.group)],date:f.date||'',km:n('km'),note:str('note')};
    if(m.kind==='record'){if(!L.dateOK(f.date)||n('cost')==null)throw Error('请填写日期和实付金额');s.records.push({...common,cost:n('cost')});}
    else {if(!f.date&&n('km')==null)throw Error('请填写日期或目标里程');s.tasks.push({...common,step:n('step'),months:n('months'),closed:false,review:false,grid:false});}
   }
   if(m.kind==='edit'){
    const x=s.tasks.find(a=>a.id===m.id);if(!x||!str('title'))throw Error('事项名称不能为空');
    Object.assign(x,{title:str('title'),date:f.date||'',km:n('km'),step:n('step'),months:n('months'),note:str('note'),closed:false,review:false});
   }
   if(m.kind==='loan'){
    const h={...s.home,principal:n('principal'),apr:n('apr'),months:n('months'),method:Number(f.method)===1?'principal':'annuity',prepay:n('prepay')||0,wait:n('wait')||0,fee:n('fee')||0,date:f.date||'',asOf:L.today()};
    L.loan(h);s.home=h;
   }
   if(m.kind==='settings')s.lead=n('lead');
   if(m.kind==='restore'){
    const restored=validState(JSON.parse(f.json));
    wx.showModal({title:'确认恢复',content:'恢复会覆盖本机现有账本。请先保留当前备份。',success:r=>{if(r.confirm){try{this.persist(restored,true);this.closeForm();wx.showToast({title:'已恢复'});}catch(e){this.setData({formError:e.message});}}}});return;
   }
   this.persist(s);this.closeForm();wx.showToast({title:this.data.canPush?'已保存，待提交':'已保存'});
  }catch(e){this.setData({formError:e.message||'请检查输入'});}
 },
 completeTask(){
  const m=this.data.modal,s=JSON.parse(JSON.stringify(this.state)),x=s.tasks.find(t=>t.id===m.id);if(!x)return;
  const v=s.vehicles[x.v],date=L.today();
  if(x.step&&v.km==null){this.setData({formError:'请先关闭窗口并更新车辆里程。'});return;}
  wx.showModal({title:'确认完成',content:'按今天和当前车辆里程登记完成。保险或年检请随后核对新有效期。',success:r=>{
   if(!r.confirm)return;
   try{
    const next=L.next(x,date,v.km);
    if(x.step||x.months){x.km=next.km;x.date=next.date;x.closed=false;}else{x.closed=true;}
    x.review=false;
    s.records.push({id:uid(),v:x.v,title:x.title,group:x.group,date,km:v.km,cost:null,note:'已登记完成，费用待单独记账。'});
    this.persist(s);this.closeForm();wx.showToast({title:this.data.canPush?'已登记，待提交':'已登记'});
   }catch(e){this.setData({formError:e.message});}
  }});
 },
 exportData(){
  const json=JSON.stringify(this.state);
  wx.showModal({title:'复制个人备份',content:'备份包含车辆和房贷数据，将复制到系统剪贴板。请只粘贴到可信的私密位置。',success:r=>{if(r.confirm)wx.setClipboardData({data:json});}});
 }
});

