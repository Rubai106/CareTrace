'use strict';
const http=require('http'); const fs=require('fs'); const path=require('path');
const {Store}=require('./lib/store');
const E=require('./lib/engine');
const PORT=Number(process.env.PORT||4173);
const HOST=process.env.HOST||'0.0.0.0';
const DATA_FILE=process.env.CARETRACE_DATA_FILE||path.join(__dirname,'data','store.json');
const store=new Store(DATA_FILE);
const hits=new Map();
function rateLimited(ip){ const t=Date.now(); const arr=(hits.get(ip)||[]).filter(x=>t-x<60000);
  arr.push(t); hits.set(ip,arr); return arr.length>120; }
function send(res,code,obj){ const body=JSON.stringify(obj);
  res.writeHead(code,{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)}); res.end(body); }
function readBody(req){ return new Promise((resolve,reject)=>{ let size=0; const chunks=[];
  req.on('data',c=>{size+=c.length; if(size>65536){reject(Object.assign(new Error('body too large'),{status:413})); req.destroy();} else chunks.push(c);});
  req.on('end',()=>{ if(!chunks.length) return resolve({});
    try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));}
    catch{reject(Object.assign(new Error('invalid JSON'),{status:400}));} });
  req.on('error',reject); }); }
function publicCase(c){ return {...c,passportCode:E.passportCode(c),
  alternatives:E.rankAlternatives(c),
  responses:(c.responses||[]).map(r=>({...r,expired:E.isExpired(r),
    minutesLeft:Math.max(0,Math.round((Date.parse(r.expiresAt)-Date.now())/60000))}))}; }
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://x'); const p=url.pathname;
  try{
    if(rateLimited(req.socket.remoteAddress||'unknown')) return send(res,429,{error:'rate limited, retry shortly'});
    if(p==='/healthz') return send(res,200,{ok:true,service:'CareTrace',cases:store.list().length});
    if(p==='/'||p==='/index.html'){
      const html=fs.readFileSync(path.join(__dirname,'public','index.html'));
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}); return res.end(html); }
    if(p==='/api/stats'&&req.method==='GET'){
      const cs=store.list();
      return send(res,200,{totalCases:cs.length,
        byStatus:Object.fromEntries(E.CASE_STATUSES.map(s=>[s,cs.filter(c=>c.status===s).length])),
        hospitalResponses:cs.reduce((n,c)=>n+(c.responses||[]).length,0),
        discrepancies:cs.reduce((n,c)=>n+((c.audit&&c.audit.summary.discrepancyCount)||0),0)}); }
    if(p==='/api/cases'&&req.method==='GET'){
      const status=url.searchParams.get('status');
      let cs=store.list(); if(status) cs=cs.filter(c=>c.status===status);
      return send(res,200,{cases:cs.map(publicCase)}); }
    if(p==='/api/cases'&&req.method==='POST'){
      const b=await readBody(req); const v=E.validateCase(b);
      if(v.errors.length) return send(res,400,{errors:v.errors});
      const c={id:E.id('case'),...v.value,status:'new',requirements:[],responses:[],
        chosenResponseId:null,transit:[],audit:null,createdAt:E.now(),updatedAt:E.now()};
      if(Array.isArray(b.requirements)){
        for(const r of b.requirements.slice(0,20)){ const rv=E.validateRequirement(r);
          if(!rv.errors.length) c.requirements.push({id:E.id('req'),...rv.value,createdAt:E.now()}); }
        if(c.requirements.length) c.status='seeking'; }
      store.add(c); return send(res,201,{case:publicCase(c)}); }
    if(p==='/api/demo-seed'&&req.method==='POST'){
      const b=await readBody(req);
      if(b.confirm!=='seed-demo') return send(res,400,{error:'send {"confirm":"seed-demo"} to add the clearly labelled demo case'});
      const c={id:E.id('case'),patientInitials:'DEMO',patientAge:67,
        condition:'DEMO CASE — difficulty breathing (illustrative only, not a real patient)',
        referringClinician:'Demo clinician',referringFacility:'Demo clinic',notes:'Seeded demo data. Delete freely.',
        status:'seeking',requirements:[
          {id:E.id('req'),type:'ICU bed',detail:'',criticality:'critical',createdAt:E.now()},
          {id:E.id('req'),type:'Oxygen',detail:'',criticality:'critical',createdAt:E.now()},
          {id:E.id('req'),type:'Ventilator',detail:'',criticality:'important',createdAt:E.now()}],
        responses:[],chosenResponseId:null,transit:[],audit:null,demo:true,
        createdAt:E.now(),updatedAt:E.now()};
      store.add(c); return send(res,201,{case:publicCase(c)}); }
    const m=p.match(/^\/api\/cases\/([^/]+)(\/.*)?$/);
    if(m){
      const c=store.get(decodeURIComponent(m[1]));
      if(!c) return send(res,404,{error:'case not found'});
      const sub=m[2]||'';
      if(sub===''&&req.method==='GET') return send(res,200,{case:publicCase(c)});
      if(sub===''&&req.method==='DELETE'){ store.remove(c.id); return send(res,200,{deleted:true}); }
      if(sub===''&&req.method==='PATCH'){ const b=await readBody(req);
        if(b.status!==undefined){ if(!E.CASE_STATUSES.includes(b.status)) return send(res,400,{error:'invalid status'});
          c.status=b.status; }
        if(b.chosenResponseId!==undefined){
          if(b.chosenResponseId!==null&&!(c.responses||[]).some(r=>r.id===b.chosenResponseId))
            return send(res,400,{error:'chosenResponseId not in this case'});
          c.chosenResponseId=b.chosenResponseId;
          if(b.chosenResponseId&&c.status==='seeking') c.status='confirmed'; }
        if(b.notes!==undefined) c.notes=E.clean(b.notes,1000);
        store.update(c); return send(res,200,{case:publicCase(c)}); }
      if(sub==='/requirements'&&req.method==='POST'){ const b=await readBody(req);
        const v=E.validateRequirement(b); if(v.errors.length) return send(res,400,{errors:v.errors});
        const r={id:E.id('req'),...v.value,createdAt:E.now()}; c.requirements.push(r);
        if(c.status==='new') c.status='seeking';
        store.update(c); return send(res,201,{requirement:r,case:publicCase(c)}); }
      const rm=sub.match(/^\/requirements\/([^/]+)$/);
      if(rm&&req.method==='DELETE'){ const i=c.requirements.findIndex(r=>r.id===rm[1]);
        if(i<0) return send(res,404,{error:'requirement not found'});
        c.requirements.splice(i,1); store.update(c); return send(res,200,{case:publicCase(c)}); }
      if(sub==='/responses'&&req.method==='POST'){ const b=await readBody(req);
        const v=E.validateResponse(b,c.requirements.map(r=>r.id));
        if(v.errors.length) return send(res,400,{errors:v.errors});
        const r={id:E.id('resp'),...v.value}; c.responses.push(r);
        store.update(c); return send(res,201,{response:r,case:publicCase(c)}); }
      if(sub==='/alternatives'&&req.method==='GET')
        return send(res,200,{alternatives:E.rankAlternatives(c)});
      if(sub==='/passport'&&req.method==='GET'){
        const chosen=(c.responses||[]).find(r=>r.id===c.chosenResponseId)||null;
        return send(res,200,{passport:{code:E.passportCode(c),caseId:c.id,
          patientInitials:c.patientInitials,patientAge:c.patientAge,condition:c.condition,
          referringClinician:c.referringClinician,referringFacility:c.referringFacility,
          status:c.status,requirements:c.requirements,
          destination:chosen?{hospital:chosen.hospital,responder:chosen.responder,
            respondedAt:chosen.respondedAt,expiresAt:chosen.expiresAt,expired:E.isExpired(chosen),
            answers:chosen.answers}:null,
          generatedAt:E.now(),
          disclaimer:'Coordination record only — not a medical service or guarantee of care. In an emergency call 999.'}}); }
      if(sub==='/transit'&&req.method==='POST'){ const b=await readBody(req);
        if(!E.TRANSIT_STATES.includes(b.state)) return send(res,400,{error:'state must be one of '+E.TRANSIT_STATES.join(', ')});
        const entry={id:E.id('tr'),state:b.state,note:E.clean(b.note,500),at:E.now()};
        c.transit.push(entry);
        c.status=(b.state==='arrived_at_hospital'||b.state==='handed_over')?'arrived':'in_transit';
        store.update(c); return send(res,201,{entry,case:publicCase(c)}); }
      if(sub==='/audit'&&req.method==='POST'){ const b=await readBody(req);
        const audit=E.buildAudit(c,b.delivered||{});
        audit.auditedBy=E.clean(b.auditedBy,120); audit.note=E.clean(b.note,1000); audit.at=E.now();
        c.audit=audit; c.status='audited'; store.update(c);
        return send(res,201,{audit,case:publicCase(c)}); }
      return send(res,404,{error:'route not found'});
    }
    return send(res,404,{error:'route not found'});
  }catch(err){ return send(res,err.status||500,{error:err.message||'server error'}); }
});
if(require.main===module) server.listen(PORT,HOST,()=>console.log(`CareTrace on http://${HOST}:${PORT}`));
module.exports={server,store};
