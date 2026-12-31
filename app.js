
'use strict';
const $=s=>document.querySelector(s), mount=$('#app'), dialog=$('#dialog');
const key='life-lab-web:ledger-v1.0';
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const num=(n,d=0)=>Number(n).toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const money=n=>n==null?'未填':(n<0?'−':'')+'¥'+num(Math.abs(n),2);
const km=n=>num(n)+' km', blank=n=>n===null||n===undefined||n==='', uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const stamp=()=>Life.today(), nowDate=()=>{const d=new Date(stamp());return `${d.getUTCFullYear()}年${d.getUTCMonth()+1}月${d.getUTCDate()}日  周${'日一二三四五六'[d.getUTCDay()]}`};
const groupIcon={保养:'care',保险:'protect',维修:'care',年检:'file',其他:'note'};
const label={all:'总览',bike:'摩托车',car:'汽车',home:'房贷'};
const action=(kind,text,cls='btn',glyph='',extra='')=>`<button type="button" class="${cls}" data-act="${kind}" ${extra}>${glyph?icon(glyph):''}${text}</button>`;
const badge=(v,k)=>`<span class="badge ${v}">${icon(k,20)}</span>`;
const msg=s=>`<p class="sub">${esc(s)}</p>`;
const heading=(name,extra='')=>`<div class="sectionTitle"><h2>${name}</h2>${extra}</div>`;
const tabs=(list,current,name,cls='')=>`<div class="tabs ${cls}">${Object.entries(list).map(([v,t])=>action(name+':'+v,t,current===v?'on':'','',`aria-pressed="${current===v}"`)).join('')}</div>`;
const link=(url,name)=>`<a class="link" href="${url}" target="_blank" rel="noopener noreferrer">${name}</a>`;
let state,cache='',readOnly=false,tab='all',filter='next',pane='care',showAll=false,toastHandle,simulation=false;
let cloudChanged=()=>{}, cloudPending=()=>false, cloudLabel=()=> '仅本机保存';
function warning(t){$('#warn').textContent=t}
function notify(s){const e=$('#toast');e.hidden=false;e.textContent=s;clearTimeout(toastHandle);toastHandle=setTimeout(()=>e.hidden=true,3000)}
const isId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(x);
function validate(s) {
 const str=(x,length)=>typeof x==='string'&&x.length<=length;
 const date=x=>x===''||Life.dateOK(x);
 const valid=(n,max=9999999,min=0)=>n===null||(Number.isInteger(n)&&n>=min&&n<=max);
 const amount=n=>n===null||(Life.filled(n)&&n>=0&&n<=1e9);
 const ok=x=>{if(!x)throw Error('数据格式有误，请使用本项目导出的完整 JSON 备份。')};
 ok(s&&s.version===1&&Number.isInteger(s.lead)&&s.lead>=1&&s.lead<=180&&Array.isArray(s.tasks)&&Array.isArray(s.records)&&s.vehicles&&s.home);
 for(const v of ['car','bike']){
   const a=s.vehicles[v];ok(a&&valid(a.km)&&date(a.asOf)&&Number.isInteger(a.leadKm)&&a.leadKm>=1&&a.leadKm<=10000);
 }
 const ids=new Set();
 for(const t of s.tasks.concat(s.records)){
   ok(t&&isId(t.id)&&!ids.has(t.id)&&['car','bike'].includes(t.v)&&groups.includes(t.group)&&str(t.title,60)&&t.title.trim()&&str(t.note,500)&&valid(t.km)&&date(t.date));ids.add(t.id);
 }
 for(const t of s.tasks) ok(valid(t.step,999999,1)&&valid(t.months,240,1)&&[t.closed,t.review,t.grid].every(b=>typeof b==='boolean'));
 for(const t of s.records)ok(Life.dateOK(t.date)&&amount(t.cost));
 const h=s.home;
 ok(date(h.date)&&date(h.asOf)&&valid(h.anchor,31,1)&&str(h.note,500)&&amount(h.principal)&&amount(h.prepay)&&amount(h.fee)&&valid(h.months,600,1)&&amount(h.apr)&&valid(h.wait,600)&&['principal','annuity'].includes(h.method));
 if(h.principal!==null) Life.loan(h);
 return s;
}
try{
  cache=localStorage.getItem(key)||'';
  state=cache?validate(JSON.parse(cache)):initial();
}catch{state=initial();readOnly=true;warning('无法读取原数据，当前只显示初始页。请查看浏览器权限或从“设置”恢复备份。')}
function persist(copy,restore=false){
 validate(copy);if(restore){localStorage.removeItem(key+":rev");localStorage.removeItem(key+":sync");}
 if(readOnly&&!restore)throw Error('读取受限，请先检查存储权限或导入备份。');
 if(!restore&&(localStorage.getItem(key)||'')!==cache)throw Error('其他窗口已更新数据，请刷新后再操作。');
 const data=JSON.stringify(copy);localStorage.setItem(key,data);cache=data;state=copy;readOnly=false;warning('');cloudChanged(restore);
}
function update(fn,text='已保存在此浏览器'){
 const s=JSON.parse(JSON.stringify(state));fn(s);persist(s);dialog.close();render();notify(text+(cloudPending()?' · 待提交云端':''));
}
window.addEventListener('storage',e=>{if(e.key===key||e.key===null)warning('另一窗口修改了手账，请刷新后再继续。')});
function tasks(v){
  return state.tasks.filter(t=>!v||t.v===v).map(t=>({...t,...Life.status(t,state.vehicles[t.v],stamp(),state.lead)}));
}
function sorted(list){return list.sort((a,b)=>a.level-b.level||a.weight-b.weight||a.title.localeCompare(b.title,'zh-CN'))}
function dueLabel(t){
 if(t.closed)return '已停用';
 if(t.delta<0||t.left<0)return '已过节点';
 if(t.delta===0||t.left===0)return '已到期';
 if(t.review)return '优先核对';
 return ({2:'即将到期',3:'已安排',5:'待补录'})[t.level];
}
function remaining(t){
 const lines=[];
 if(t.review)lines.push('请核对车辆登记日期及检验有效期');
 if(t.km!==null)lines.push(km(t.km)+(t.left===null?' · 缺里程':t.left>0?' · 还差 '+km(t.left):t.left<0?' · 已超 '+km(-t.left):' · 已到里程'));
 if(t.date)lines.push(t.date+(t.delta===0?' · 今天':t.delta>0?' · 还有 '+t.delta+' 天':' · 已过 '+(-t.delta)+' 天'));
 else if(t.months)lines.push('每 '+t.months+' 个月 · 日期待补');
 if(!lines.length)lines.push(t.group==='保险'?'填入保单实际终止日':t.group==='年检'?'核对交管 12123 有效期':t.note||'尚未填写提醒条件');
 return lines.join('<br>');
}
function taskRow(t,all=false){
 const home=t.v==='home';
 return `<button class="item ${t.v}" data-act="${home?'payment':'task:'+t.id}">
  ${badge(t.v,home?'home':groupIcon[t.group])}
  <span class="txt"><strong>${all&&!home?(t.v==='car'?'汽车':'摩托车')+' · ':''}${esc(t.title)}</strong><p>${remaining({...t,note:esc(t.note)})}</p></span>
  <span class="pill lv${t.level}">${dueLabel(t)}</span></button>`;
}
function records(v){return state.records.filter(x=>!v||v===x.v).sort((a,b)=>b.date.localeCompare(a.date))}
function historyRow(r,all=false){
 return `<button class="item ${r.v}" data-act="editRecord:${r.id}">${badge(r.v,groupIcon[r.group])}<span class="txt"><strong>${all?short[r.v]+' · ':''}${esc(r.title)}</strong><p>${r.date} · ${r.group}${r.km===null?'':' · '+km(r.km)}</p>${!all&&r.note?`<p class="memo">${esc(r.note)}</p>`:''}</span><span class="bill">${money(r.cost)}</span></button>`;
}
function expenses(v){
 const year=stamp().slice(0,4),paid=records(v).filter(r=>r.date.startsWith(year)&&r.cost!==null);
 const sum=list=>money(list.reduce((a,r)=>a+r.cost,0));
 return `<section class="box accent">${heading(year+' 年'+(v?'本车':'用车')+'支出',icon('note',21))}
 <div class="pad"><p class="big">${paid.length?sum(paid):'待记录'}</p><p class="sub">已记 ${paid.length} 笔实付 · 不含房贷和报价</p>
 <div class="breakdown">${[['保养'],['维修'],['保险'],['年检','其他']].map(a=>`<div><small>${a.at(-1)}</small><strong>${sum(paid.filter(r=>a.includes(r.group))).replace('.00','')}</strong></div>`).join('')}</div></div></section>`;
}
function historyBox(v){
 const log=records(v);
 return `<section class="box">${heading(v?'全部记录':'最近记录',action('record:'+(v||'bike'),'记一笔','textbtn','add'))}
 <div class="list">${log.slice(0,v?log.length:3).map(r=>historyRow(r,!v)).join('')||'<div class="empty">补记一笔保养、维修或保险实付。</div>'}</div>
 ${v?'':`<div class="lower">${action('history','查看全部记录','textbtn')}<small>${log.length} 笔</small></div>`}</section>`;
}
function card(v){
 const house=v==='home',a=house?state.home:state.vehicles[v],has=house?!!a.principal:a.km!==null;
 let label1=house?'剩余本金':'当前里程',val1=has?(house?'¥'+num(a.principal,2):num(a.km)+'<small>km</small>'):'待补录';
 let label2=house?'还款计划':'最近节点',val2=house?(a.date||'提前还款试算'):'设置保养',cls='action';
 if(!house){
    const next=sorted(tasks(v).filter(t=>!t.closed&&t.level<=3))[0];
    if(next?.review){label2='年检';val2='优先核对';cls='val urgent'}
    else if(next) {
     const byKm=next.left!==null&&(next.delta===null||next.delta>state.lead||next.left/a.leadKm<=next.delta/state.lead);
     label2=byKm?'距下次'+next.group:next.group+'提醒';val2=byKm?(next.left>0?km(next.left):'已到节点'):next.date;cls=next.level<=2?'val urgent':'val';
    }
 }
 return `<a class="asset ${v}" href="#${v}"><div class="picture"><h2>${names[v]}<span class="card-arrow" aria-hidden="true">›</span></h2>${draw(v)}</div><div class="metric"><div class="stat"><span class="meta">${label1}</span><strong ${has?'':'class="unknown"'}>${val1}</strong></div><div class="right"><span class="meta">${label2}</span><span class="${cls}">${val2}</span></div></div></a>`;
}
function allRows(){
 const list=tasks().filter(t=>!t.closed);
 const h={v:'home',id:'loan',title:'房贷 · 确认扣款',note:'填入下一扣款日',date:state.home.date,km:null};
 list.push({...h,...Life.status(h,null,stamp(),state.lead)});
 return sorted(list);
}
function overview(){
 const rows=allRows(),live=rows.filter(t=>t.level<=3),urgent=rows.filter(t=>t.level<=2),pending=rows.filter(t=>t.level===5);
 const sample=filter==='next'?live:filter==='urgent'?urgent:pending;
 const set=showAll?sample:sample.slice(0,5);
 return `<div class="title"><div><h1>车房总览</h1><p class="date">${nowDate()}</p></div><div class="right">${action('mileage:bike','更新里程','btn','gauge')}${action('record:bike','记一笔','primary','add')}</div></div>
 <div class="cards">${card('bike')}${card('car')}${card('home')}</div>
 <div class="columns"><section class="box">${heading('提醒清单',action('calendar','导出日历','textbtn','date'))}
 ${tabs({next:'提醒 '+live.length,urgent:'需关注 '+urgent.length,todo:'待补录 '+pending.length},filter,'filter','under')}
 <div class="list">${set.map(t=>taskRow(t,true)).join('')||'<div class="empty">这一栏暂无事项。</div>'}</div>
 <div class="lower">${sample.length>5?action('more',showAll?'收起':'展开全部 '+sample.length+' 项','textbtn'):'<span></span>'}<small>日期、里程先到先提示</small></div>
 </section><aside class="stack">${expenses()}${historyBox()}</aside></div>`;
}
function notes(v){
 return `<section class="box">${heading('用车备忘',icon('info'))}<div class="pad note">${v==='bike'?
 `<p><b>出行前</b>　检查轮胎、制动、灯光、油液和车辆状态。具体参数请查随车手册或铭牌。</p>
 <p><b>保养依据</b>　根据车型、使用条件及厂家手册设置里程与日期，不使用固定的通用保养间隔。</p>
 <p><b>检修</b>　记录实际检查或更换项目，涉及制动、传动等关键部件时交由合格技师处理。</p>`:
 `<p><b>车检</b>　以车辆登记日期及交管 12123 显示的实际检验有效期为准。</p>
 <p><b>保养</b>　先填仪表里程、上次保养日期和工单上标注的下次节点。不同车型请按随车手册执行。</p>
 <p><b>维修</b>　分别记录故障现象、诊断结果、配件规格、实付费用和复查日期。</p>
 <p><b>保险</b>　核对交强险和商业险的实际起止日期，报价不计入实付。</p>`}
 <div class="links">${link(anchors.check,'车检规则参考')}</div></div></section>`;
}
function vehicle(v){
 const a=state.vehicles[v],array=tasks(v);
 const sub=({care:'保养',docs:'证照',fix:'维修'})[pane];
 const list=sorted(array.filter(t=>pane==='care'?t.group==='保养':pane==='docs'?['保险','年检'].includes(t.group):['维修','其他'].includes(t.group)));
 const active=list.filter(x=>!x.closed),closed=list.filter(x=>x.closed);
 return `<div class="title"><div><h1>${names[v]}</h1><div class="date">${a.km===null?'还没有仪表里程':km(a.km)+' · '+a.asOf+' 更新'}</div></div><div class="right">${action('mileage:'+v,'更新里程','btn','gauge')}${action('record:'+v,'记一笔','primary','add')}</div></div>
 <div class="columns vehicle"><div class="stack"><section class="box">${heading('车辆档案',action('new:'+v,'新提醒','textbtn','add'))}
 ${tabs({care:'保养计划',docs:'保险年检',fix:'维修跟进',log:'记录'},pane,'pane','under')}
 ${pane==='log'?`<div class="list">${records(v).map(r=>historyRow(r)).join('')||'<div class="empty">暂无记录，点击「记一笔」添加。</div>'}</div>`:
 `<div class="list"><p class="hint">${pane==='docs'?'按电子保单和交管 12123 分别填日期。投保时可同时记下保费。':pane==='care'?(v==='bike'?'请按实际车型、原厂手册和上次工单设置保养节点。':'按车载提示或上次工单设置，未确认的周期保留空白。'):'历史问题先核实，已处理可记下结论和费用。'}</p>
 ${active.map(t=>taskRow(t)).join('')||'<div class="empty">没有进行中的'+sub+'提醒。</div>'}
 ${closed.length?`<details class="chosen"><summary>已完成或停用 · ${closed.length}</summary>${closed.map(t=>taskRow(t)).join('')}</details>`:''}</div>`}</section>
 ${pane==='log'?'':historyBox(v)}</div><aside class="stack">${expenses(v)}${notes(v)}</aside></div>`;
}


function field(name,title,value='',type='text',o={}){
  const props=`name="${name}" ${o.required?'required':''} ${o.hint?'placeholder="'+esc(o.hint)+'"':''}`;
  const attr=type==='number'?`min="${o.min??0}" max="${o.max??9999999}" step="${o.step??1}" inputmode="${o.step&&o.step!==1?'decimal':'numeric'}"`:
       type==='date'?`min="1900-01-01" max="${o.max||'2199-12-31'}"`:`maxlength="${o.max||60}"`;
  let el;
  if(type==='select')el=`<select ${props}>${Object.entries(o.options).map(([k,x])=>`<option value="${esc(k)}" ${value===k?'selected':''}>${esc(x)}</option>`).join('')}</select>`;
  else if(type==='area')el=`<textarea rows="3" maxlength="500" ${props}>${esc(value)}</textarea>`;
  else el=`<input type="${type}" ${props} value="${esc(value)}" ${attr}>`;
  return `<label class="${o.wide?'wide':''}">${title}${el}</label>`;
}
const pick=(name,title,value,options,wide=false)=>field(name,title,value,'select',{options,wide});
const dayField=(name,title,x,o={})=>field(name,title,x,'date',o);
const numberField=(name,title,x,o={})=>field(name,title,x,'number',o);
const description=x=>field('note','备注',x,'area',{wide:true,hint:'不填证件号、卡号或保单号'});
const vehiclePick=v=>pick('v','车辆',v,{bike:short.bike,car:short.car});
const groupPick=v=>pick('group','分类',v,Object.fromEntries(groups.map(x=>[x,x])));
const dateOfService=x=>dayField('date','实际发生日期',x,{max:stamp(),required:true});
const expense=x=>numberField('cost','实付总额（元）',x,{step:0.01,max:1e9,hint:'可留空'});
const inputNum=x=>blank(x)?null:Number(x);
const submit=(s)=>`<button class="primary" type="submit">${s}</button>`;
const modalError='<p class="formerror" role="alert"></p>';
function openBox(title,inside,onSave,confirmText='保存',leading=''){
 if(dialog.open)dialog.close();
 dialog.innerHTML=heading(`<span id="dialogTitle">${esc(title)}</span>`,action('close','','round','close','aria-label="关闭"'))+
 `<div class="content">${onSave?`<form id="form">${inside}${modalError}<div class="actions">${leading}${action('close','取消')}${submit(confirmText)}</div></form>`:inside}</div>`;
 dialog.showModal();dialog.scrollTop=0;
 if(onSave)$('#form').onsubmit=e=>{
  e.preventDefault();const f=e.currentTarget;
  try{onSave(Object.fromEntries(new FormData(f)),f)}
  catch(err){f.querySelector('.formerror').textContent=err.message}
 };
}
function mileage(v){
 function block(k){const a=state.vehicles[k];
 return `<div class="fields" id="reading">${numberField('km','当前里程（km）',a.km,{required:true})}${dayField('asOf','读表日期',stamp(),{max:stamp(),required:true})}
 <p class="wide sub">上次读数　${a.km===null?'暂无':km(a.km)+' · '+a.asOf}</p></div>`}
 openBox('更新里程',`<div class="fields">${vehiclePick(v)}<div class="wide" id="readingGroup">${block(v)}</div>
 <label class="wide check"><input type="checkbox" name="correct">本次为纠错，允许调低读数或改早日期</label></div>`,
 d=>update(s=>{
   const a=s.vehicles[d.v];
   if(!d.correct&&(Number(d.km)<a.km||d.asOf<a.asOf))throw Error('新里程或日期早于上次记录，如需纠错请勾选确认。');
   Object.assign(a,{km:Number(d.km),asOf:d.asOf});
 },'已重新计算里程提醒'));
 $('#form').elements.v.onchange=e=>$('#readingGroup').innerHTML=block(e.target.value);
}
function createTask(v,group='保养'){
 return {id:uid(),v,title:'',group,note:'',km:null,date:'',months:null,step:null,closed:false,grid:false,review:false};
}
function editTask(id,v){
 const orig=state.tasks.find(t=>t.id===id);
 const a=orig||createTask(v,pane==='docs'?'保险':pane==='fix'?'维修':'保养');
 openBox(orig?'编辑提醒':'新建提醒',`<div class="fields">
 ${orig?`<p class="sub">${short[a.v]}</p>`:vehiclePick(a.v)}${groupPick(a.group)}
 ${field('title','项目名称',a.title,'text',{wide:true,required:true})}
 ${dayField('date','下次到期日',a.date)}${numberField('km','下次里程（km）',a.km)}
 ${numberField('months','每隔几个月',a.months,{min:1,max:240})}${numberField('step','每隔多少 km',a.step,{min:1,max:999999})}
 <label class="wide check"><input name="grid" type="checkbox" ${a.grid?'checked':''}>按固定里程节点推算下次，避免因晚保顺延</label>
 <p class="sub wide">日期与里程填任一项就会跟踪。两项都空时列为待补录。间隔仅用于完成后推算下次，保险和年检请按新凭证录入。</p>
 ${description(a.note)}
 </div>`,d=>update(s=>{
   const t={...a,v:orig?a.v:d.v,title:d.title.trim(),group:d.group,note:d.note.trim(),date:d.date,km:inputNum(d.km),months:inputNum(d.months),step:inputNum(d.step),grid:!!d.grid,review:a.review&&!d.date,closed:false};
   if(!t.title)throw Error('请填写项目名称。');
   if(orig)s.tasks[s.tasks.findIndex(x=>x.id===id)]=t;else s.tasks.push(t);
   if(tab===t.v)pane=({保险:'docs',年检:'docs',保养:'care'})[t.group]||'fix';
 }),orig?.closed?'重新启用':'保存提醒');
}
function taskDetail(id){
 const t=tasks().find(a=>a.id===id), exp=['保险','年检'].includes(t.group);
 openBox(t.title,`<div class="line"><b>${short[t.v]} · ${t.group}</b><span class="pill lv${t.level}">${dueLabel(t)}</span></div>
 <div class="shade split">${remaining({...t,note:''})}</div>
 <div class="note split">${esc(t.note)}${t.step?`<p>里程间隔 ${km(t.step)}${t.grid?'，按固定节点推算':''}。</p>`:''}${t.date&&t.months?`<p>间隔 ${t.months} 个月。</p>`:''}</div>

 <div class="actions">${t.closed?'':action('off:'+id,'停用','textbtn push')}
 ${action('editTask:'+id,t.closed?'编辑并启用':exp?'填有效期':'编辑提醒',t.closed?'primary':'btn','edit')}
 ${t.closed?'':action('done:'+id,t.group==='保险'?'登记投保':t.group==='年检'?'已办理':'登记完成','primary','check')}</div>`);
}
function advanceReading(s,r){
 const car=s.vehicles[r.v];
 if(r.km!==null&&(!car.asOf||car.asOf<=r.date)&&r.km>=car.km){car.km=r.km;car.asOf=r.date}
}
function done(id){
 const t=state.tasks.find(a=>a.id===id), veh=state.vehicles[t.v];
 const renew=['保险','年检'].includes(t.group);
 const preKm=renew?null:veh.km, up=Life.next(t,stamp(),preKm);
 openBox(t.group==='保险'?'登记投保':'登记完成',`<div class="fields">
 <p class="wide"><strong>${short[t.v]} · ${esc(t.title)}</strong></p>
 ${dateOfService(stamp())}${numberField('km','本次里程（km）',preKm,{required:!!t.step})}
 ${expense(null)}<p class="sub">同一工单有多个项目时，总额只记一次，其他项目金额留空。</p>
 ${dayField('nextDate',renew?'新凭证有效期至':'下次到期日',up.date,{required:renew})}
 ${numberField('nextKm','下次里程（km）',up.km,{required:!!t.step})}
 <p class="wide sub">${renew?'按本次保单或检验标志填写，避免直接顺延一年。':'下次节点可修改。两项都空则归档这条提醒。'}</p>
 ${description('')}</div>`,d=>update(s=>{
  const nextKm=inputNum(d.nextKm),current=inputNum(d.km);
  if(renew&&t.date&&d.nextDate<=t.date)throw Error("请填写较新的有效期。补记历史费用请使用「记一笔」。");
  if(nextKm!==null&&current!==null&&nextKm<=current)throw Error('下次里程需高于本次读数。');
  if(d.nextDate&&d.nextDate<=d.date)throw Error('新到期日需晚于实际发生日期。');
  const item=s.tasks.find(x=>x.id===id);
  const r={id:uid(),taskId:t.id,v:t.v,group:t.group,title:t.title,date:d.date,km:current,cost:inputNum(d.cost),note:d.note.trim()};
  advanceReading(s,r);s.records.unshift(r);
  Object.assign(item,{km:nextKm,date:d.nextDate,review:false,closed:!d.nextDate&&nextKm===null});
  if(t.id==='bike-oil')item.note='到达里程节点或时间节点时保养，按原厂手册复核。';
  if(t.id==='car-check')item.note='查看交管 12123 检验有效期，核对下次办理方式。';
 },'已记入档案并更新提醒'),'保存记录');
 const f=$('#form').elements;
 f.date.onchange=()=>{if(t.months)f.nextDate.value=Life.next(t,f.date.value,inputNum(f.km.value)).date};
 f.km.oninput=()=>{if(t.step)f.nextKm.value=Life.next(t,f.date.value,inputNum(f.km.value)).km??''};
}
function record(v,id){
 const prev=state.records.find(r=>r.id===id);
 const r=prev||{id:uid(),v,group:'保养',title:'',note:'',date:stamp(),km:null,cost:null};
 openBox(prev?'修改记录':'记一笔',`<div class="fields">
 ${vehiclePick(r.v)}${groupPick(r.group)}
 ${field('title','项目名称',r.title,'text',{hint:'例如 更换电瓶、交强险续保',wide:true,required:true})}
 ${dateOfService(r.date)}${numberField('km','本次里程（km）',r.km)}
 ${expense(r.cost)}${prev?'':dayField('follow','到期或复查日（选填）','')}
 ${description(r.note)}
 <p class="sub wide">${prev?'这里只修订账目。已设的提醒和仪表里程请单独修改。':'记录实际发生的费用。填写保险或年检到期日会更新相应提醒；其他项目会新增一条复查提醒。周期保养请优先从清单中点「登记完成」。'}</p>
 <div id="policyType" class="wide"></div></div>`,d=>update(s=>{
  const item={id:r.id,...(r.taskId&&r.v===d.v?{taskId:r.taskId}:{}),title:d.title.trim(),v:d.v,group:d.group,date:d.date,km:inputNum(d.km),cost:inputNum(d.cost),note:d.note.trim()};
  if(!item.title)throw Error('请填写项目名称。');
  if(prev){s.records[s.records.findIndex(x=>x.id===id)]=item;return}
  if(d.follow){
    if(d.follow<=d.date)throw Error('复查日或到期日应晚于发生日期。');
    const type=d.group==='保险'?d.policy:d.group==='年检'?'check':'';
    const due=type?s.tasks.find(t=>t.id===d.v+'-'+type):null;
    if(due){if(due.date&&due.date>d.follow)throw Error("档案已有更晚的有效期。补记旧账请留空复查日。");Object.assign(due,{date:d.follow,review:false,closed:false})}
    else s.tasks.push({...createTask(d.v,d.group),title:('复查 · '+item.title).slice(0,60),date:d.follow});
  }
  s.records.unshift(item);advanceReading(s,item);
 },'已记入用车档案'),'保存记录',prev?action('deleteRecord:'+id,'删除记录','textbtn danger push'):'');
 if(!prev){
   const f=$('#form').elements;
   f.group.onchange=()=>{$('#policyType').innerHTML=f.group.value==='保险'?pick('policy','若填写到期日，更新哪一项？','insurance',{insurance:'交强险',cover:'商业险',other:'其他保险（新增提醒）'}):''};
 }
}


function mortgage(){
 const h=state.home;
 return `<div class="title"><div><h1>房贷</h1><p class="date">${h.date?'下次扣款 '+h.date:'按银行账单补录扣款日'}</p></div>
 ${action('payment','扣款提醒','btn','date')}</div>
 <div class="columns loan"><section class="box">${heading('提前还款试算',action('sample','试用示例','textbtn'))}
 <div class="pad"><div id="example" hidden class="example">正在使用虚构示例，未写入个人资料。${action('exitSample','退出示例','textbtn')}</div>
 <form id="loanForm"><div class="fields">
 ${pick('method','还款方式',h.method,{annuity:'等额本息',principal:'等额本金'},true)}
 ${numberField('principal','剩余本金（元）',h.principal,{min:.01,step:.01,max:1e9,required:true,hint:'银行显示的待还本金'})}
 ${numberField('apr','当前年利率（%）',h.apr,{step:'any',max:100,required:true,hint:'按实际执行利率'})}
 ${numberField('months','剩余期数（月）',h.months,{min:1,max:600,required:true,hint:'剩余还款月数'})}
 ${numberField('wait','先正常还几期',h.wait,{min:0,max:599,required:true})}
 ${numberField('prepay','计划提前还本（元）',h.prepay,{step:.01,max:1e9,required:true,hint:'可填 0 作比较'})}
 ${numberField('fee','手续费或违约金（元）',h.fee,{step:.01,max:1e9})}
 ${field('note','银行约定（选填）',h.note,'area',{wide:true,hint:'预约期限、最低金额、次数限制、重定价日等'})}
 </div>${modalError}
 <div class="actions"><span class="sub push" id="saveStatus">${h.asOf?'上次保存 '+h.asOf:'只在本机试算'}</span>${submit('保存参数')}</div></form></div></section>
 <div class="stack"><section class="box">${heading('方案对比',icon('home',20))}<div id="comparison" class="pad" aria-live="polite"></div></section>
 <section class="box">${heading('计算口径',icon('info'))}<div class="pad note">
 <p>假定按月计息，月利率为年利率除以 12。以最近一期还款后的本金为起点，先正常还 N 期，再立即提前还本。月供列展示提前还款后第一期，最后一期按余额结清。</p>
 <p>降月供保持剩余期限。缩期时，等额本息维持原月供，等额本金维持原每期本金。净节省为原计划剩余利息减去新计划利息和一次性费用，包含办理前的正常还款期间。</p>
 <p>利率按当前数值不变，不含跨日计息、未来重定价或资金收益。中途不舍入，展示精确至分。办理条件、费用和还款表以合同及银行试算为准。</p>
 <div class="links">${link(anchors.loan,'还款方式说明')}</div>
 </div></section></div></div>`;
}
function parseLoan(){
 const d=Object.fromEntries(new FormData($('#loanForm')));
 return {principal:inputNum(d.principal),apr:inputNum(d.apr),months:inputNum(d.months),wait:inputNum(d.wait),method:d.method,prepay:inputNum(d.prepay),fee:inputNum(d.fee)??0,note:d.note.trim()};
}
function planView(){
 const f=$('#loanForm'),area=$('#comparison'),v=parseLoan();
 $('#loanForm .formerror').textContent='';
 if([v.principal,v.apr,v.months,v.prepay,v.wait].some(blank)){
   area.innerHTML=`<div class="shade"><b>用同一笔钱，比较两种还法</b><p class="note split">填入剩余本金、年利率、剩余期数和计划提前还本金额。结果会显示下一期少还多少、能提前几个月结清，以及扣除费用后能省多少利息。</p></div>
   <div class="chosen"><strong>降低月供</strong>${msg('看每个月能释放多少现金。')}</div>
   <div class="chosen"><strong>缩短期限</strong>${msg('看剩余期数和累计利息如何变化。')}</div>
   ${action('sample','用示例看结果','light split')}`;return;
 }
 try{
   if(!f.checkValidity())throw Error('请按输入框允许的范围和金额精度填写。');
   const plan=Life.loan(v),{base,lower,shorter,remaining,rest}=plan;
   const full=rest===0,flat=v.method==='principal';
   const alt=full?[base,lower]:[base,lower,shorter],cols=full?['不提前还','全部结清']:['不提前还','降月供','缩期限'];
   const row=(title,fn,cls='')=>`<tr><td>${title}</td>${alt.map((a,i)=>`<td class="${i>0?cls:''}">${fn(a,i)}</td>`).join('')}</tr>`;
   const amt=x=>num(Math.abs(x)<.005?0:x,2);
   area.innerHTML=`${simulation?'<div class="example">以下是示例结果，不代表你的账单。</div>':''}
    <div class="shade"><div class="line"><div><span class="sub">办理前本金</span><div class="amt">${money(remaining)}</div></div>
    <div><span class="sub">办理后本金</span><div class="amt">${money(rest)}</div></div></div>
    <p class="note split">本次需准备 ${money(v.prepay+v.fee)}，含一次性费用 ${money(v.fee)}。</p></div>
    <p class="hint">金额单位为元，期数从现在起算。</p><table><thead><tr><th>方案</th>${cols.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>
    ${row(flat?'下期金额':'月供',a=>amt(a.first))}${row('共还期数',a=>a.count+' 期')}${row('剩余利息',a=>amt(a.interest))}
    ${row('净节省',(a,i)=>i?amt(a.net):'—','green')}</tbody></table>
    <div class="detail"><h3>剩余利息对比</h3>${alt.map((a,i)=>`<div class="interest"><div class="line"><small>${cols[i]}</small><b>${money(a.interest)}</b></div><div class="track"><i style="width:${base.interest?100*a.interest/base.interest:0}%;--tone:${['#a2b2ae','#e4964e','#247561'][i]}"></i></div></div>`).join('')}</div>
    <p class="note">${full?'办理后本金结清，后续无月供。':`降月供时，办理后第一期少还 ${money(base.first-lower.first)}。按缩期方案可少还 ${shorter.shorter} 期。`}${v.wait?'已计入办理前 '+v.wait+' 期的利息。':''}${Math.min(lower.net,shorter.net)<-.005?' 部分方案的节息不足以抵扣费用。':''}</p>`;
 }catch(err){area.innerHTML='<div class="shade amber">'+esc(err.message)+'</div>'}
}
function bindLoan(){
 const f=$('#loanForm');
 f.oninput=()=>{planView();if(!simulation)$('#saveStatus').textContent='更改尚未保存'};
 f.onsubmit=e=>{e.preventDefault();try{
   if(simulation)throw Error('示例只用于体验，请先退出示例。');
   const values=parseLoan();Life.loan(values);
   update(s=>Object.assign(s.home,values,{asOf:stamp()}),'试算参数已保存，不会变更银行贷款');
 }catch(e){$('#loanForm .formerror').textContent=e.message}};
 planView();
}
function payment(){
 const h=state.home;
 openBox('房贷扣款提醒',`<div class="fields">${dayField('date','下一个待核对的扣款日',h.date,{wide:true})}
 <p class="sub wide">按实际账单填日期，留空可停用。确认本期扣款后才进入下一期。遇到短月自动按月底显示，之后恢复约定日。试算本金和剩余期数需按银行账单另行更新。</p>
 ${h.date?`<div class="wide shade">${h.date} · ${h.date>stamp()?'尚未到期':'等待确认'}<br>后一期预计 ${Life.addMonths(h.date,1,h.anchor)}</div>`:''}</div>`,
 d=>{persist({...state,home:{...state.home,date:d.date,anchor:d.date?(d.date===h.date?h.anchor:Number(d.date.slice(-2))):null}});dialog.close();if(tab!=='home')render();else $('#app .date').textContent=d.date?'下次扣款 '+d.date:'按银行账单补录扣款日';notify('已更新扣款日')},
 '保存日期',h.date&&h.date<=stamp()?action('paid','本期已扣款','light push','check'):'');
}
function backup(){
 openBox('提醒与备份',`<div class="fields">${numberField('lead','提前提醒天数',state.lead,{min:1,max:180,required:true,wide:true})}
 ${numberField('bike','摩托车提前量（km）',state.vehicles.bike.leadKm,{min:1,max:10000,required:true})}
 ${numberField('car','汽车提前量（km）',state.vehicles.car.leadKm,{min:1,max:10000,required:true})}</div>
 <p class="note split">页面按北京时间计算。里程靠手动更新，不会读取车辆。关闭页面后需借助已导入的系统日历提醒。</p>
 <div class="detail"><h3>备份与迁移</h3><p class="note hint">录入数据存于当前设备的浏览器，不会写入 GitHub。清理网站数据或换设备前，请先导出。备份是明文，请保管好。</p>
 <div class="row">${action('download','导出备份','btn small')}${action('import','恢复备份','btn small')}${action('calendar','导出日历','btn small')}</div></div>`,
 d=>update(s=>{s.lead=+d.lead;s.vehicles.bike.leadKm=+d.bike;s.vehicles.car.leadKm=+d.car}),'保存设置');
}
function download(name,body,mime){
 const link=document.createElement('a'),url=URL.createObjectURL(new Blob([body],{type:mime}));
 link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function events(){
 return allRows().filter(t=>t.date&&t.date>=stamp()).sort((a,b)=>a.date.localeCompare(b.date)).map(t=>({
  id:t.id,title:t.v==='home'?'房贷 · 核对扣款':short[t.v]+' · '+t.title,date:t.date,
  leads:[...(['保险','年检'].includes(t.group)?[state.lead]:[]),...(t.v==='home'?[]:[7]),1,0]
 }));
}
function calendar(){
 const list=events();
 openBox('导出日历提醒',`<p class="note">导入手机或电脑日历后，按北京时间 09:00 提醒。车务提前 7 天、1 天和当天，保险与年检另提前 ${state.lead} 天。房贷仅导出下一期待核对日，提前 1 天及当天提示。</p>
  <div class="split">${list.map(e=>`<div class="chosen">${esc(e.title)}<p class="sub">${e.date}</p></div>`).join('')||msg('暂无可导出的未来日期。请先填有效期或下次扣款日。')}</div>
  <p class="note split">仅导出已填日期且未过期的事项。无里程推算、无自动同步。系统可能忽略部分闹钟，请在日历中检查提醒权限和实际时间。更新后先删旧事件再导入，避免重复。</p>
  <div class="actions">${action('close','关闭')}${list.length?action('ics','下载 '+list.length+' 项 .ics','primary','date'):''}</div>`);
}


function render(){
 simulation=false;
 $('#nav').innerHTML=Object.entries(label).map(([k,n])=>`<a href="#${k}" ${tab===k?'class="active" aria-current="page"':''}>${icon(k)}${n}</a>`).join('');
 $('#tools').innerHTML=`<span class="meta">${icon('lock',15)}<span id="cloudHeader">${cloudLabel()}</span></span>${action('settings','','round','settings','aria-label="提醒与备份" title="提醒与备份"')}`;
 mount.innerHTML=tab==='all'?overview():tab==='home'?mortgage():vehicle(tab);
 if(tab==='home')bindLoan();
 document.title=label[tab]+' · 车房手账';
}
let renderDate=stamp();
function atDate(){if(renderDate!==stamp()&&!dialog.open){renderDate=stamp();if(tab!=='home')render()}}
window.addEventListener('focus',atDate);
setInterval(atDate,60000);
function route(){
 const target=location.hash.slice(1);tab=Object.hasOwn(label,target)?target:'all';pane='care';filter='next';showAll=false;dialog.close();render();window.scrollTo(0,0)
}
window.addEventListener('hashchange',route);
function errorBox(e){
 const node=dialog.open&&$('#dialog .formerror');
 if(node)node.textContent=e.message;else {dialog.close();notify(e.message)}
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-act]');if(!btn)return;
 const [cmd,arg]=btn.dataset.act.split(':');
 try{
  switch(cmd){
   case 'mileage':mileage(arg);break;
   case 'filter':filter=arg;showAll=false;render();break;
   case 'more':showAll=!showAll;render();break;
   case 'pane':pane=arg;render();break;
   case 'record':record(arg);break;
   case 'editRecord':record('',arg);break;
   case 'deleteRecord':openBox('删除这笔记录？',msg('该笔费用将移出统计，已设提醒和仪表里程仍保留。如需留档，请先从设置导出备份。'),()=>update(s=>{s.records=s.records.filter(t=>t.id!==arg)},'记录已删除'),'确认删除');break;
   case 'history':openBox('全部用车记录',records().map(x=>historyRow(x,true)).join('')||msg('暂无记录'));break;
   case 'task':taskDetail(arg);break;
   case 'new':editTask('',arg);break;
   case 'editTask':editTask(arg);break;
   case 'done':done(arg);break;
   case 'off':update(s=>{s.tasks.find(x=>x.id===arg).closed=true},'已停用，可在车辆档案中重新启用');break;
   case 'close':dialog.close();break;
   case 'sample':{
     const f=$('#loanForm');
     if(!simulation)for(const el of f.elements)if(el.name)el.dataset.prev=el.value;
     simulation=true;
     for(const [k,val] of Object.entries({method:'annuity',principal:400000,apr:3.2,months:240,wait:0,prepay:50000,fee:0,note:''}))f.elements[k].value=val;
     $('#example').hidden=false;$('#saveStatus').textContent='示例不可保存';f.querySelector('button[type=submit]').disabled=true;planView();break;
   }
   case 'exitSample':{
     const f=$('#loanForm'); for(const el of f.elements)if(el.name)el.value=el.dataset.prev??'';
     simulation=false;$('#example').hidden=true;$('#saveStatus').textContent='个人参数';f.querySelector('button[type=submit]').disabled=false;planView();break;
   }
   case 'payment':payment();break;
   case 'paid':{
     const h=state.home,date=Life.addMonths(h.date,1,h.anchor);
     persist({...state,home:{...h,date}});dialog.close();if(tab!=='home')render();else $('#app .date').textContent='下次扣款 '+date;notify('扣款提醒已移至 '+date);break;
   }
   case 'settings':backup();break;
   case 'download':download('Life-Lab-'+stamp()+'.json',JSON.stringify(state,null,2),'application/json');break;
   case 'import':$('#restore').click();break;
   case 'calendar':calendar();break;
   case 'ics':download('Life-Lab-'+stamp()+'.ics',Life.calendar(events()),'text/calendar;charset=utf-8');dialog.close();break;
  }
 }catch(err){errorBox(err)}
});
$('#restore').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{
   if(file.size>4*1024*1024)throw Error('备份文件过大，请检查文件。');
   const restored=validate(JSON.parse(await file.text()));
   openBox('用备份恢复手账？',`<p>备份内有 ${restored.tasks.length} 条提醒和 ${restored.records.length} 笔记录，将覆盖本机全部车辆及房贷数据。</p><p class="hint">建议先保留当前数据副本。请只恢复自己导出的文件。</p>`,()=>{
     persist(restored,true);dialog.close();route();notify('已恢复手账');
   },'确认恢复',action('download','先备份本机','textbtn push'));
 }catch{openBox('未能恢复',msg('请选择本手账导出的完整 JSON 备份，大小不超过 4 MB。原数据未改变。'))}
};
route();


;(()=>{
function lifePayload(s){
 const {vehicles,tasks,records,lead}=s;
 if(s.version!==1||!vehicles?.car||!vehicles.bike||!Array.isArray(tasks)||!Array.isArray(records)||!Number.isInteger(lead)||lead<1||lead>180)throw Error('请选择完整的车房手账 v1 备份');
 const ids=new Set(),pick=(o,fields)=>Object.fromEntries(fields.split(' ').filter(k=>Object.hasOwn(o,k)).map(k=>[k,o[k]]));
 for(const x of [...tasks,...records]){
 if(!/^[a-zA-Z0-9_-]{1,80}$/.test(x.id)||ids.has(x.id)||!['car','bike'].includes(x.v)||!['保养','保险','年检','维修','其他'].includes(x.group)||!x.title?.trim()||x.title.length>60||typeof x.note!=='string'||x.note.length>500||typeof x.date!=='string'||!(x.km===null||Number.isInteger(x.km)))throw Error('记录不兼容或编号重复，请检查标题、分类和里程');
 ids.add(x.id)
 }
 for(const x of records)if(x.cost!==null&&(!Number.isFinite(x.cost)||x.cost<0||Math.round(x.cost*100)/100!==x.cost))throw Error('费用须非负且最多两位小数');
 const common='id v group title note km date';
 return {lead,vehicles:Object.fromEntries(['bike','car'].map(v=>[v,pick(vehicles[v],'km asOf leadKm')])),tasks:tasks.map(x=>pick(x,common+' step months closed review grid')),records:records.map(x=>pick(x,common+' cost taskId'))}
}
function lifeSummary(s){
 return ['bike','car'].map(v=>{
 const rows=s.records.filter(x=>x.v===v);
 return (v==='bike'?'摩托车':'汽车')+' · '+(s.vehicles[v].km??'—')+' km · '+rows.length+' 条 · ¥'+(rows.reduce((a,r)=>a+Math.round((r.cost??0)*100),0)/100).toFixed(2)+' · 未填金额 '+rows.filter(x=>x.cost==null).length+' 条'
 }).join('\n')+'\n提醒 '+s.tasks.length+' 项（含停用）'
}
const base='https://crrmkcnmridrffwqweix.supabase.co',apikey='sb_publishable_WAAxNgr34HLk-qBsJogJ8w_ux6jq1S4';
const panel=document.createElement('section');
panel.className='wrap cloud-panel';
panel.setAttribute('aria-label','车辆云账本');
panel.innerHTML=`<div class="cloud-box">
 <div class="cloud-bar"><div class="cloud-description"><strong>☁ 车辆云账本</strong><p class="sub" id="cloud-status" role="status">登录后自动读取云端账本</p></div>
 <div class="cloud-actions" hidden><button class="primary" type="button" id="cloud-submit" disabled>提交到云端</button><button class="btn" type="button" id="cloud-refresh">刷新</button><button class="textbtn" type="button" id="cloud-exit">退出</button></div></div>
 <form class="cloud-login"><input type="email" autocomplete="username" placeholder="Data Hub 邮箱" aria-label="Data Hub 邮箱" required><input type="password" autocomplete="current-password" placeholder="应用密码" aria-label="应用密码" required><button class="primary" type="submit">登录云账本</button></form>
 <div class="cloud-conflict" hidden><p class="cloud-conflict-text"></p><div class="cloud-actions"><button class="btn" type="button" id="cloud-backup">导出本机备份</button><button class="btn" type="button" id="cloud-use-remote">载入云端最新</button></div></div>
 <p class="cloud-foot">保存修改后直接提交车辆账本；房贷数据仅存本机。请在私人设备上使用。</p>
 </div>`;
mount.before(panel);
const form=panel.querySelector('form'),info=panel.querySelector('#cloud-status'),actions=panel.querySelector('.cloud-bar .cloud-actions'),
 push=panel.querySelector('#cloud-submit'),check=panel.querySelector('#cloud-refresh'),exit=panel.querySelector('#cloud-exit'),
 conflictBox=panel.querySelector('.cloud-conflict'),conflictText=panel.querySelector('.cloud-conflict-text'),
 useRemote=panel.querySelector('#cloud-use-remote'),backupLocal=panel.querySelector('#cloud-backup');
const markerKey=key+':sync',legacyKey=key+':rev',initialText=JSON.stringify(lifePayload(initial()));
let ownerId='',token='',remote=null,baseText=null,baseRevision=null,ready=false,conflict=false,working=false,busyMsg='',errorMsg='';
const payloadText=()=>JSON.stringify(lifePayload(validate(state)));
function isDirty(){
 if(!token||!ready||conflict)return false;
 try{return baseRevision===0||payloadText()!==baseText;}catch{return true}
}
function labelForCloud(){
 return !token?'仅本机保存':conflict?'同步冲突':!ready?'等待读取':isDirty()?'待提交云端':'云端已同步';
}
function refreshUI(){
 actions.hidden=!token;form.hidden=!!token;
 conflictBox.hidden=!conflict;useRemote.hidden=!(remote?.revision>0);
 const dirty=!!token&&ready&&!conflict&&isDirty();
 panel.classList.toggle('cloud-pending',dirty);
 push.disabled=!dirty||working||readOnly;
 check.disabled=working;exit.disabled=working;
 push.textContent=working&&busyMsg==='正在提交到云端…'?'正在提交…':'提交到云端';
 info.textContent=working?busyMsg:errorMsg||(!token?'登录后自动读取云端账本':conflict?'检测到不同版本，已保留本机修改':!ready?'请刷新读取云端':baseRevision===0?'云端尚无账本，可以直接提交建立':dirty?'本机有未提交的车辆修改':'已同步 · 云端版本 '+baseRevision);
 if(conflict&&remote?.revision>0)conflictText.textContent='另一设备或本机存在未同步修改。不会覆盖云端。先导出本机备份，再载入最新版本并核对差异。';
 else if(conflict)conflictText.textContent='本机账本可能属于其他账号。请先导出备份，避免跨账号上传。';
 const header=$('#cloudHeader');if(header)header.textContent=labelForCloud();
}
cloudChanged=restore=>{
 if(restore&&token){ready=false;conflict=true;errorMsg='已恢复本机备份。请刷新云端，核对后再操作。'}
 refreshUI();
};
cloudPending=()=>!!token&&ready&&!conflict&&isDirty();
cloudLabel=labelForCloud;
async function api(path,body){
 const res=await fetch(base+path,{method:'POST',headers:{apikey,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(18000)});
 const data=await res.json().catch(()=>null);
 if(!res.ok){
   const err=Error(data?.message==='revision conflict'?'云端已更新，本次未覆盖其他设备的数据。':res.status===401?'会话失效，请退出后重新登录':'操作失败，请检查网络、账户或数据格式后重试。');
   err.code=data?.message==='revision conflict'?'conflict':res.status===401?'auth':'request';throw err;
 }
 return data
}
function run(message,fn){return async e=>{
 e?.preventDefault();if(working)return;working=true;busyMsg=message;errorMsg='';panel.inert=true;mount.inert=true;refreshUI();
 try{await fn()}catch(err){errorMsg=err.message||'操作失败，请重试。';if(err.code==='auth')ready=false}
 finally{panel.inert=false;mount.inert=false;working=false;refreshUI()}
}}
const normalizeRemote=x=>{
 if(!x||!Number.isSafeInteger(x.revision)||x.revision<0)throw Error('云端返回版本异常，请重试。');
 if(x.revision===0)return {revision:0,payload:null,text:null};
 const payload=lifePayload(validate({...state,...x,version:1,home:state.home}));
 return {revision:x.revision,payload,text:JSON.stringify(payload)};
};
function writeBaseline(revision,text,hash){
 baseRevision=revision;baseText=text;ready=true;conflict=false;
 try{localStorage.setItem(markerKey,JSON.stringify({owner:ownerId,revision,hash}));localStorage.setItem(legacyKey,ownerId+':'+revision)}
 catch{warning('云端状态已更新，但本机同步标记未能保存；下次登录请重新核对。')}
}
function replaceVehicle(payload){
 if(cache)localStorage.setItem(key+':before-pull',JSON.stringify(state));
 persist(validate({...state,...payload}));render();
}
async function loadCloud(){
 const x=await api('/rest/v1/rpc/life_read',{}),loaded=normalizeRemote(x);
 const local=payloadText(),marker=CloudSync.parseMarker(localStorage.getItem(markerKey),localStorage.getItem(legacyKey)||'');
 const [localHash,remoteHash]=await Promise.all([CloudSync.fingerprint(local),loaded.text===null?null:CloudSync.fingerprint(loaded.text)]);
 remote=x;
 const result=CloudSync.decide({revision:loaded.revision,owner:ownerId,marker,hasLocal:!!cache,localText:local,remoteText:loaded.text,initialText,localHash,remoteHash});
 if(result==='conflict'){ready=false;conflict=true;return}
 if(result==='pull')replaceVehicle(loaded.payload);
 writeBaseline(loaded.revision,loaded.text,remoteHash);
}
form.onsubmit=run('正在登录并读取云端…',async()=>{
 const [email,pw]=form.elements;
 const auth=await api('/auth/v1/token?grant_type=password',{email:email.value.trim(),password:pw.value});
 pw.value='';
 if(!auth?.access_token||!auth?.user?.id)throw Error('登录返回异常，请重试。');
 token=auth.access_token;ownerId=auth.user.id;remote=null;ready=false;conflict=false;baseText=null;baseRevision=null;
 await loadCloud();
});
check.onclick=run('正在读取云端…',async()=>{await loadCloud()});
useRemote.onclick=run('正在载入云端最新…',async()=>{
 if(!confirm('本机未提交的车辆修改将由云端最新版本替换。请先导出并保存本机备份。是否继续？'))return;
 const x=await api('/rest/v1/rpc/life_read',{}),loaded=normalizeRemote(x);
 if(!loaded.payload)throw Error('云端没有可载入的车辆账本。');
 const hash=await CloudSync.fingerprint(loaded.text);
 replaceVehicle(loaded.payload);remote=x;writeBaseline(loaded.revision,loaded.text,hash);notify('已载入云端最新车辆数据');
});
backupLocal.onclick=()=>download('Life-Lab-待核对-'+stamp()+'.json',JSON.stringify(state,null,2),'application/json');
push.onclick=run('正在提交到云端…',async()=>{
 if(!ready||conflict||!isDirty())return;
 if((localStorage.getItem(key)||'')!==cache)throw Error('另一窗口已修改本机数据，请刷新网页后重试。');
 const payload=lifePayload(validate(state)),text=JSON.stringify(payload),expected=baseRevision;
 const hash=await CloudSync.fingerprint(text);
 if(remote?.revision>0)localStorage.setItem(key+':sync-previous',JSON.stringify(remote));
 let version;
 try{version=await api('/rest/v1/rpc/life_save',{expected,payload})}
 catch(err){
   ready=false;
   if(err.code!=='auth'){
     try{await loadCloud();if(ready&&!isDirty()){notify('云端已确认保存');return}}
     catch{/* The status remains unconfirmed; do not retry a write blindly. */}
   }
   throw err;
 }
 if(version!==expected+1){ready=false;throw Error('云端返回版本异常，请刷新确认是否已保存。')}
 remote={revision:version,...payload};writeBaseline(version,text,hash);notify('车辆账本已提交到云端');
});
exit.onclick=run('正在退出…',async()=>{
 try{await api('/auth/v1/logout?scope=local',{})}
 finally{token='';ownerId='';remote=null;baseText=null;baseRevision=null;ready=false;conflict=false;form.reset()}
});
refreshUI();
})();
