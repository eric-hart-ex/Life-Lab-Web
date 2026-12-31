/* Pure model, local Beijing calendar dates and repayment math. No network calls. */
'use strict';
const Life = (() => {
  const pad = n => String(n).padStart(2,'0');
  const iso = d => d.toISOString().slice(0,10);
  function today(d=new Date()) {return iso(new Date(+d+8*3600000))}
  function dateOK(s) {return typeof s==='string' && /^(19|20|21)\d\d-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && iso(new Date(s))===s}
  function days(s,t) { return Math.round((Date.parse(s)-Date.parse(t))/86400000) }
  function addDays(s,n){return iso(new Date(Date.parse(s)+86400000*n))}
  function addMonths(s,n,anchor) {
    if(!dateOK(s)) return '';
    const [y,m,d]=s.split('-').map(Number), j=m-1+n;
    const last = new Date(Date.UTC(y,j+1,0)).getUTCDate();
    return iso(new Date(Date.UTC(y,j,Math.min(anchor || d,last))));
  }
  const filled = n=> typeof n==='number'&&Number.isFinite(n);
  function status(t,vehicle,now,lead=30) {
    const left = filled(t.km)&&filled(vehicle?.km) ? t.km-vehicle.km : null;
    const delta = dateOK(t.date) ? days(t.date,now) : null;
    const probe=(v,buffer)=> v===null?5:v<0?0:v===0?1:v<=buffer?2:3;
    const byKm=probe(left,vehicle?.leadKm ?? 500), byDate=probe(delta,lead);
    const level = t.closed?6:Math.min(byKm,byDate,t.review?2:5);
    const weight=Math.min(delta===null?Infinity:delta/lead,left===null?Infinity:left/(vehicle?.leadKm||500));
    return {left,delta,level,weight};
  }
  // Never infer a completed renewal. Insurance & inspection use the new valid-through date.
  function next(t,date,km) {
    let due=null;
    if(t.step&&filled(km)){
      due=t.grid && filled(t.km)?Math.max(t.km+t.step,(Math.floor(km/t.step)+1)*t.step):km+t.step;
    }
    return {km:due,date:t.months?addMonths(date,t.months):''};
  }

  function loan(input) {
    const {principal:p,apr,months:n,prepay:a,fee=0,method='annuity',wait=0}=input;
    if(!filled(p)||p<=0||p>1e9||!filled(apr)||apr<0||apr>100 ||
      !Number.isInteger(n)||n<1||n>600||!['annuity','principal'].includes(method))
      throw Error('请检查剩余本金、年利率和剩余期数（1 至 600 期）。');
    if(!Number.isInteger(wait)||wait<0||wait>=n)throw Error('提前还款前的正常还款期数须小于剩余期数。');
    if(!filled(a)||a<0||!filled(fee)||fee<0||fee>1e9||(!a&&fee))
      throw Error('请检查提前还款金额和费用，均须为非负数。');
    const r=apr/1200, flat=method==='principal';
    // For equal principal 'unit' is monthly principal. For annuity it is the fixed instalment.
    const unit=(b,k)=>flat||r===0?b/k:b*r/(-Math.expm1(-k*Math.log1p(r)));
    const origin=unit(p,n);
    function plan(b,k,u,offset){
      const rows=[]; let interest=0;
      for(let i=1;i<=k && b>1e-8;i++){
        const interestDue=b*r;
        let paid=Math.min(b,flat?u:u-interestDue);
        if(i===k || b-paid<1e-7)paid=b;
        b=Math.max(0,b-paid);interest+=interestDue;
        rows.push({period:offset+i,paid,interest:interestDue,payment:paid+interestDue,balance:b});
      }
      return {rows,interest,count:rows.length,first:rows[0]?.payment||0,last:rows.at(-1)?.payment||0};
    }
    const base=plan(p,n,origin,0), remaining=wait?base.rows[wait-1].balance:p;
    if(a>remaining+0.005) throw Error('提前还款额超过办理时可还本金 '+remaining.toFixed(2)+' 元。');
    const rest=Math.abs(remaining-a)<0.005?0:remaining-a;
    const prior=base.rows.slice(0,wait).reduce((sum,row)=>sum+row.interest,0);
    const summarize=u=>{
      const q=plan(rest,n-wait,u,wait);
      q.interest+=prior; q.count+=wait;
      q.saving=base.interest-q.interest; q.net=q.saving-fee;
      q.shorter=n-q.count;
      return q;
    };
    base.first=base.rows[wait].payment;
    return {base,lower:summarize(unit(rest,n-wait)),shorter:summarize(origin),remaining,rest,wait,fee};
  }
  function fold(s){
    let result='',bytes=0;
    for(const ch of s) {
      const width=new TextEncoder().encode(ch).length;
      if(bytes+width>73){result+='\r\n ';bytes=1}
      bytes+=width;result+=ch;
    }
    return result;
  }
  function calendar(events, now=today(), dt=new Date()) {
    const escape=s=>String(s).replace(/\\/g,'\\\\').replace(/[\r\n]+/g,'\\n').replace(/[,;]/g,'\\$&');
    const compact=s=>s.replace(/-/g,'');
    const stamp=dt.toISOString().replace(/[\-:]/g,'').split('.')[0]+'Z';
    const out=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Life Lab//Maintenance Planner//ZH','CALSCALE:GREGORIAN','X-WR-CALNAME:车房手账'];
    for(const e of events){
      if(!dateOK(e.date)||e.date<now)continue;
      const summary=escape(e.title);
      out.push('BEGIN:VEVENT','UID:'+e.id+'-'+compact(e.date)+'@life-lab.local','DTSTAMP:'+stamp,
        'DTSTART:'+compact(e.date)+'T010000Z','DTEND:'+compact(e.date)+'T011500Z',
        'SUMMARY:'+summary,'DESCRIPTION:请核对实际截止时间。更新后请重新导入提醒。','TRANSP:TRANSPARENT');
      for(const d of [...new Set(e.leads||[7,1,0])].sort((a,b)=>b-a)){
        if(days(e.date,now)<d) continue;
        out.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+summary,'TRIGGER:'+(d?'-P'+d+'D':'PT0S'),'END:VALARM');
      }
      out.push('END:VEVENT');
    }
    out.push('END:VCALENDAR');
    return out.map(fold).join('\r\n')+'\r\n';
  }
  return {pad,today,dateOK,days,addDays,addMonths,filled,status,next,loan,calendar};
})();
if(typeof module!=='undefined')module.exports=Life;

