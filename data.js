'use strict';
const names={bike:'摩托车',car:'汽车',home:'房贷'};
const short={bike:'摩托车',car:'汽车',home:'房贷'};
const groups=['保养','保险','年检','维修','其他'];
const anchors={
  check:'https://ycga.yancheng.gov.cn/art/2026/1/16/art_45115_4396280.html',
  loan:'https://www.jinan.gov.cn/col/col118356/art/2026/art_5b9c3e74cea841a8abc4743391423fc8.html'
};
function initial(){
  const tasks=[];
  for(const v of ['car','bike']){
    for(const [id,title,group,note] of [
      ['insurance','交强险续保','保险','按实际保单填写到期日。'],
      ['cover','商业险续保','保险','如已投保，请按实际保单填写到期日。'],
      ['check','核对检验有效期','年检','按交管 12123 的实际有效期填写。'],
      ['oil','发动机机油保养','保养','按实际车型的随车手册和上次工单填写下次节点。']
    ]) tasks.push({id:v+'-'+id,v,title,group,note,km:null,step:null,months:null,date:'',closed:false,review:false,grid:false});
  }
  return {version:1,lead:30,vehicles:{bike:{km:null,asOf:'',leadKm:300},car:{km:null,asOf:'',leadKm:1000}},tasks,records:[],
    home:{date:'',anchor:null,principal:null,apr:null,months:null,method:'annuity',prepay:null,wait:0,fee:0,note:'',asOf:''}};
}
if(typeof module!=='undefined')module.exports={initial,names,groups};

