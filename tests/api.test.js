'use strict';
const test=require('node:test'); const assert=require('node:assert');
const fs=require('fs'); const os=require('os'); const path=require('path');
process.env.CARETRACE_DATA_FILE=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'ct-')),'store.json');
const {server}=require('../server');
let base;
test.before(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));
  base='http://127.0.0.1:'+server.address().port;});
test.after(()=>server.close());
async function call(p,opts={}){const r=await fetch(base+p,{headers:{'Content-Type':'application/json'},...opts});
  return {status:r.status,body:await r.json().catch(()=>({}))};}
test('full referral flow end to end',async()=>{
  let r=await call('/api/cases',{method:'POST',body:JSON.stringify({patientInitials:'A.K.',patientAge:67,
    condition:'difficulty breathing',referringClinician:'Dr Demo',referringFacility:'Demo Clinic',
    requirements:[{type:'ICU bed',criticality:'critical'},{type:'Oxygen',criticality:'critical'}]})});
  assert.equal(r.status,201); const c=r.body.case; assert.equal(c.status,'seeking');
  const [icu,o2]=c.requirements.map(x=>x.id);
  r=await call(`/api/cases/${c.id}/responses`,{method:'POST',body:JSON.stringify({
    hospital:'Demo Hospital',responder:'Nurse Demo',expiryMinutes:60,distanceKm:4,
    answers:{[icu]:'confirm',[o2]:'confirm'}})});
  assert.equal(r.status,201); const respId=r.body.response.id;
  assert.equal(r.body.case.alternatives[0].allCriticalConfirmed,true);
  r=await call(`/api/cases/${c.id}`,{method:'PATCH',body:JSON.stringify({chosenResponseId:respId})});
  assert.equal(r.body.case.status,'confirmed');
  r=await call(`/api/cases/${c.id}/passport`); assert.match(r.body.passport.code,/^CT-/);
  assert.equal(r.body.passport.destination.hospital,'Demo Hospital');
  r=await call(`/api/cases/${c.id}/transit`,{method:'POST',body:JSON.stringify({state:'departed'})});
  assert.equal(r.body.case.status,'in_transit');
  r=await call(`/api/cases/${c.id}/transit`,{method:'POST',body:JSON.stringify({state:'arrived_at_hospital'})});
  assert.equal(r.body.case.status,'arrived');
  r=await call(`/api/cases/${c.id}/audit`,{method:'POST',body:JSON.stringify({
    delivered:{[icu]:'not_delivered',[o2]:'delivered'},auditedBy:'Family'})});
  assert.equal(r.body.audit.summary.discrepancyCount,1);
  r=await call('/api/stats'); assert.equal(r.body.totalCases,1); assert.equal(r.body.discrepancies,1);
  r=await call('/api/cases/nope'); assert.equal(r.status,404);
  r=await call('/api/cases',{method:'POST',body:JSON.stringify({patientAge:999})});
  assert.equal(r.status,400);});
