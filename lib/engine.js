'use strict';
const crypto = require('crypto');
const REQUIREMENT_TYPES = ['ICU bed','HDU bed','Oxygen','Ventilator','Specialist','Blood','Dialysis','Emergency surgery','NICU','Isolation','Ambulance','Other'];
const CRITICALITY = ['critical','important','preferred'];
const CASE_STATUSES = ['new','seeking','confirmed','in_transit','arrived','audited','cancelled'];
const TRANSIT_STATES = ['departed','en_route','delayed','arrived_at_hospital','handed_over'];
const id = p => p + '_' + crypto.randomBytes(6).toString('hex');
const now = () => new Date().toISOString();
function clean(v, max=200){ return typeof v==='string' ? v.trim().slice(0,max) : ''; }
function validateCase(b={}){
  const errors=[];
  const age = Number(b.patientAge);
  if(!Number.isInteger(age)||age<0||age>120) errors.push('patientAge must be an integer 0-120');
  const condition=clean(b.condition,300); if(!condition) errors.push('condition is required');
  const out={patientInitials:clean(b.patientInitials,20)||'—',patientAge:age,condition,
    referringClinician:clean(b.referringClinician,120),referringFacility:clean(b.referringFacility,160),
    notes:clean(b.notes,1000)};
  return {errors,value:out};
}
function validateRequirement(b={}){
  const errors=[]; const type=clean(b.type,60);
  if(!REQUIREMENT_TYPES.includes(type)) errors.push('type must be one of: '+REQUIREMENT_TYPES.join(', '));
  const criticality=CRITICALITY.includes(b.criticality)?b.criticality:'important';
  return {errors,value:{type,detail:clean(b.detail,300),criticality}};
}
function validateResponse(b={}, requirementIds=[]){
  const errors=[]; const hospital=clean(b.hospital,160);
  if(!hospital) errors.push('hospital is required');
  const responder=clean(b.responder,120); if(!responder) errors.push('responder name is required');
  const expiryMinutes=Number(b.expiryMinutes ?? 60);
  if(!Number.isFinite(expiryMinutes)||expiryMinutes<5||expiryMinutes>1440) errors.push('expiryMinutes must be 5-1440');
  const distanceKm = b.distanceKm===undefined||b.distanceKm===''||b.distanceKm===null?null:Number(b.distanceKm);
  if(distanceKm!==null&&(!Number.isFinite(distanceKm)||distanceKm<0||distanceKm>2000)) errors.push('distanceKm must be 0-2000');
  const answers={};
  for(const rid of requirementIds){
    const a=(b.answers||{})[rid];
    if(a==='confirm'||a==='decline'||a==='unknown') answers[rid]=a; else answers[rid]='unknown';
  }
  const t=Date.now();
  return {errors,value:{hospital,responder,distanceKm,answers,note:clean(b.note,500),
    respondedAt:new Date(t).toISOString(),expiresAt:new Date(t+expiryMinutes*60000).toISOString()}};
}
function isExpired(resp, at=Date.now()){ return Date.parse(resp.expiresAt) <= at; }
function rankAlternatives(caseObj, at=Date.now()){
  const reqs=caseObj.requirements||[];
  return (caseObj.responses||[]).map(r=>{
    let criticalConfirmed=0,criticalTotal=0,confirmed=0,declined=0,score=0;
    for(const q of reqs){
      const a=r.answers[q.id]||'unknown';
      if(q.criticality==='critical'){criticalTotal++; if(a==='confirm')criticalConfirmed++;}
      if(a==='confirm'){confirmed++; score+= q.criticality==='critical'?40:q.criticality==='important'?15:5;}
      if(a==='decline'){declined++; score-= q.criticality==='critical'?50:10;}
    }
    const expired=isExpired(r,at);
    if(expired) score-=100;
    if(r.distanceKm!==null&&r.distanceKm!==undefined) score-=Math.min(20,r.distanceKm/2);
    const minutesLeft=Math.max(0,Math.round((Date.parse(r.expiresAt)-at)/60000));
    return {responseId:r.id,hospital:r.hospital,responder:r.responder,expired,minutesLeft,
      criticalConfirmed,criticalTotal,confirmed,declined,totalRequirements:reqs.length,
      distanceKm:r.distanceKm??null,score:Math.round(score*10)/10,
      allCriticalConfirmed:criticalTotal>0&&criticalConfirmed===criticalTotal&&!expired};
  }).sort((a,b)=>b.score-a.score);
}
function buildAudit(caseObj, delivered={}){
  const chosen=(caseObj.responses||[]).find(r=>r.id===caseObj.chosenResponseId)||null;
  const rows=(caseObj.requirements||[]).map(q=>{
    const promised=chosen?(chosen.answers[q.id]||'unknown'):'unknown';
    const got=['delivered','not_delivered','partial','unknown'].includes(delivered[q.id])?delivered[q.id]:'unknown';
    const discrepancy = promised==='confirm'&&got!=='delivered'&&got!=='unknown';
    return {requirementId:q.id,type:q.type,criticality:q.criticality,promised,delivered:got,discrepancy};
  });
  return {hospital:chosen?chosen.hospital:null,rows,
    discrepancies:rows.filter(r=>r.discrepancy),
    summary:{promisedConfirmed:rows.filter(r=>r.promised==='confirm').length,
      delivered:rows.filter(r=>r.delivered==='delivered').length,
      discrepancyCount:rows.filter(r=>r.discrepancy).length}};
}
function passportCode(caseObj){
  const base=(caseObj.id||'').replace(/[^a-z0-9]/gi,'').slice(-6).toUpperCase().padStart(6,'0');
  return 'CT-'+base;
}
module.exports={REQUIREMENT_TYPES,CRITICALITY,CASE_STATUSES,TRANSIT_STATES,id,now,clean,
  validateCase,validateRequirement,validateResponse,isExpired,rankAlternatives,buildAudit,passportCode};
