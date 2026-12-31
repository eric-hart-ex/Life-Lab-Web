'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
let definition,storage;
global.Page=x=>definition=x;
global.wx={getStorageSync:()=>storage,setStorageSync:(_k,v)=>storage=JSON.parse(JSON.stringify(v)),showToast:()=>{},showModal:o=>o.success({confirm:true}),setClipboardData:()=>{}};
require('../miniprogram/pages/home/index.js');
function page(){const p={...definition,data:{...definition.data},setData(x){Object.assign(this.data,x);}};p.onLoad();return p;}
function ev(key,value){return {currentTarget:{dataset:{key}},detail:{value}};}
test('初始页面与里程保存',()=>{storage=null;const p=page();assert.equal(p.data.assets[0].value,'待补录');p.switchTab({currentTarget:{dataset:{id:'bike'}}});p.openForm({currentTarget:{dataset:{kind:'km'}}});p.changeField(ev('km','4200'));p.saveForm();assert.equal(storage.vehicles.bike.km,4200);assert.equal(page().state.vehicles.bike.km,4200);});
test('记录实付与贷款试算',()=>{storage=null;const p=page();p.openForm({currentTarget:{dataset:{kind:'record'}}});p.changeField(ev('title','续保'));p.changeField(ev('cost','600'));p.saveForm();assert.equal(storage.records.at(-1).cost,600);p.openForm({currentTarget:{dataset:{kind:'loan'}}});for(const [k,v] of Object.entries({principal:'400000',apr:'3.2',months:'240',prepay:'50000'}))p.changeField(ev(k,v));p.saveForm();assert.equal(storage.home.principal,400000);assert.equal(p.data.loanResult.length,2);});
test('无效恢复保留原账本',()=>{storage=null;const p=page();p.openForm({currentTarget:{dataset:{kind:'restore'}}});p.changeField(ev('json','{}'));p.saveForm();assert.ok(p.data.formError);assert.equal(storage,null);});

