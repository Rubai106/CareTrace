'use strict';
const fs=require('fs'); const path=require('path');
class Store{
  constructor(file){ this.file=file; this.data={cases:[]}; this.load(); }
  load(){ try{ const raw=fs.readFileSync(this.file,'utf8'); const d=JSON.parse(raw);
    if(d&&Array.isArray(d.cases)) this.data=d; }catch(e){ if(e.code!=='ENOENT') throw e; } }
  save(){ fs.mkdirSync(path.dirname(this.file),{recursive:true});
    const tmp=this.file+'.tmp'; fs.writeFileSync(tmp,JSON.stringify(this.data,null,2));
    fs.renameSync(tmp,this.file); }
  list(){ return this.data.cases; }
  get(id){ return this.data.cases.find(c=>c.id===id)||null; }
  add(c){ this.data.cases.unshift(c); this.save(); return c; }
  update(c){ c.updatedAt=new Date().toISOString(); this.save(); return c; }
  remove(id){ const i=this.data.cases.findIndex(c=>c.id===id);
    if(i<0) return false; this.data.cases.splice(i,1); this.save(); return true; }
}
module.exports={Store};
