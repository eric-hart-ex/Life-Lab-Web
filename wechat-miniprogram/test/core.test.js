
'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const L=require('../miniprogram/lib/core.js'),{initial}=require('../miniprogram/lib/data.js');
const close=(a,b,eps=.00001)=>assert.ok(Math.abs(a-b)<=eps,`${a} differs from ${b}`);
const start={principal:400000,apr:3.2,months:240,prepay:50000,fee:0,method:'annuity'};
const trial=opts=>L.loan({...start,...opts});
test('公开初始账本没有真实数据',()=>{const s=initial();assert.equal(s.records.length,0);assert.equal(s.vehicles.bike.km,null);assert.equal(s.vehicles.car.km,null);assert.equal(s.home.principal,null);assert.ok(s.tasks.every(t=>t.date===''&&t.km===null));});
test('北京时间跨日及月末回弹',()=>{
 assert.equal(L.today(new Date('2026-12-31T16:02:00Z')),'2027-01-01');
 assert.equal(L.addMonths('2027-01-31',1),'2027-02-28');
 assert.equal(L.addMonths('2028-02-29',1,31),'2028-03-31');
 assert.equal(L.dateOK('2026-02-29'),false);
});
test('日期和里程任一触发，缺失不当作零',()=>{
 const check=(km,date,read=3000)=>L.status({km,date},{km:read,leadKm:300},'2026-12-27').level;
 assert.equal(check(null,''),5);assert.equal(check(9999,'',null),5);
 assert.equal(check(9999,'2026-12-26'),0);assert.equal(check(3000,'2029-01-01'),1);
 assert.equal(check(3300,''),2);assert.equal(check(3301,''),3);
 assert.equal(check(null,'2027-01-26'),2);assert.equal(check(null,'2027-01-27'),3);
 assert.equal(check(2900,'2027-01-27'),0);
});
test('固定节点与滚动保养的下次里程',()=>{
 const t={km:6000,step:3000,months:6,grid:true};
 assert.deepEqual(L.next(t,'2026-12-27',6150),{km:9000,date:'2027-06-27'});
 assert.equal(L.next({...t,grid:false},'2026-12-27',6150).km,9150);
 assert.equal(L.next(t,'2026-12-27',12200).km,15000);
 assert.deepEqual(L.next({},'2026-12-27',null),{km:null,date:''});
});
test('等额本息与独立公式一致，尾款小于月供',()=>{
 const r=start.apr/1200,annuity=start.principal*r/(1-(1+r)**(-start.months));
 const x=trial({fee:300});
 close(x.base.first,annuity);close(x.base.interest,240*annuity-400000);
 close(x.lower.interest,x.base.interest*7/8);close(x.lower.net,x.base.interest/8-300);
 assert.equal(x.shorter.count,Math.ceil(-Math.log(1-(400000-50000)*r/annuity)/Math.log1p(r)));
 assert.ok(x.shorter.last<=x.shorter.first);close(x.shorter.net,39628.35,.01);
});
test('等额本金按原每期本金缩期，利息用算术级数校验',()=>{
 const x=trial({principal:120000,apr:6,months:120,method:'principal',prepay:20000,fee:100});
 close(x.base.interest,36300);close(x.lower.interest,30250);
 assert.equal(x.shorter.count,100);close(x.shorter.interest,25250);close(x.shorter.net,10950);
});
test('延期办理只影响之后的利息，不重复扣本金',()=>{
 const q=trial({principal:120000,apr:6,months:120,wait:20,method:'principal',prepay:20000,fee:100});
 close(q.remaining,100000);close(q.rest,80000);close(q.shorter.interest,11050+16200);
 close(q.shorter.net,8950);assert.equal(q.shorter.count,100);
});
test('零利率、全清、零提前还款及费用大于节息',()=>{
 for(const method of ['annuity','principal']){
  const z=trial({method,apr:0,prepay:50000,fee:100});close(z.shorter.interest,0);close(z.lower.net,-100);
  const q=trial({method,prepay:400000});close(q.lower.first,0);assert.equal(q.shorter.count,0);close(q.shorter.saving,q.base.interest);
  const none=trial({method,prepay:0,wait:12});close(none.lower.net,0);close(none.shorter.net,0);assert.equal(none.shorter.count,240);
 }
});
test('输入不完整、费率错误、超出可还金额',()=>{
 for(const v of [{months:0},{months:1.5},{prepay:400001},{prepay:400000,wait:1},{fee:-1},{apr:-1},{wait:240},{wait:-1},{principal:null},{prepay:NaN}])assert.throws(()=>trial(v));
});
test('多组还款组合均结清且本金守恒',()=>{
 for(const method of ['principal','annuity'])for(const months of [2,17,60,360,480])for(const apr of [0,.01,3.5,5.7])for(const wait of [0,1]){
   const q=trial({method,months,apr,wait});
   for(const p of [q.lower,q.shorter]){
    close(p.rows.reduce((s,r)=>s+r.paid,0),q.rest);assert.equal(p.rows.at(-1).balance,0);
    assert.ok(p.count<=months);assert.ok(p.net>=-.001);
   }
 }
});
test('ICS 仅含未来真实日期、北京时间上午九点、中文折行与转义',()=>{
 const t='2026-12-27',ics=L.calendar([{id:'one',date:'2027-04-10',title:'续保,检查;\n'+('车辆'.repeat(25)),leads:[30,7,1,0]},{id:'old',date:'2026-02-02',title:'过去'},{id:'no',date:'',title:'无日期'}],t);
 assert.equal((ics.match(/BEGIN:VEVENT/g)||[]).length,1);assert.ok(ics.includes('20270410T010000Z'));
 assert.ok(ics.includes('TRIGGER:-P30D'));assert.ok(ics.includes('续保\\,检查\\;\\n'));
 assert.ok(ics.split('\r\n').every(s=>Buffer.byteLength(s)<=75));assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
});


