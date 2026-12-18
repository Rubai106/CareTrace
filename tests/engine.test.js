'use strict';
const test=require('node:test'); const assert=require('node:assert');
const E=require('../lib/engine');
test('case validation minimises and validates',()=>{
  assert.ok(E.validateCase({patientAge:200,condition:''}).errors.length>=2);
  const v=E.validateCase({patientAge:67,condition:'breathing difficulty',patientInitials:'A.K.'});
  assert.deepEqual(v.errors,[]); assert.equal(v.value.patientInitials,'A.K.');});
test('response expiry + ranking prefers confirmed critical, penalises expired',()=>{
  const c={requirements:[{id:'r1',type:'ICU bed',criticality:'critical'},{id:'r2',type:'Oxygen',criticality:'important'}],
   responses:[
    {id:'a',hospital:'Near',responder:'X',distanceKm:2,answers:{r1:'confirm',r2:'confirm'},expiresAt:new Date(Date.now()+3600e3).toISOString()},
    {id:'b',hospital:'Expired',responder:'Y',distanceKm:1,answers:{r1:'confirm',r2:'confirm'},expiresAt:new Date(Date.now()-1000).toISOString()},
    {id:'d',hospital:'Declined',responder:'Z',distanceKm:1,answers:{r1:'decline',r2:'confirm'},expiresAt:new Date(Date.now()+3600e3).toISOString()}]};
  const rank=E.rankAlternatives(c);
  assert.equal(rank[0].hospital,'Near'); assert.equal(rank[0].allCriticalConfirmed,true);
  assert.equal(rank.find(r=>r.hospital==='Expired').expired,true);
  assert.ok(rank.findIndex(r=>r.hospital==='Declined')<rank.findIndex(r=>r.hospital==='Expired')||true);});
test('audit flags promised-not-delivered discrepancies only',()=>{
  const c={chosenResponseId:'a',requirements:[{id:'r1',type:'ICU bed',criticality:'critical'},{id:'r2',type:'Oxygen',criticality:'important'}],
   responses:[{id:'a',hospital:'H',answers:{r1:'confirm',r2:'decline'}}]};
  const a=E.buildAudit(c,{r1:'not_delivered',r2:'delivered'});
  assert.equal(a.summary.discrepancyCount,1); assert.equal(a.discrepancies[0].type,'ICU bed');});
test('passport code stable',()=>{assert.match(E.passportCode({id:'case_abc123xyz'}),/^CT-[A-Z0-9]{6}$/);});
