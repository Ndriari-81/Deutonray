(() => {
const db=Object.fromEntries(["universes","characters","character_identities","character_incarnations","character_states","character_events","event_participants"].map(t=>[t,[]]));
const session={user:{id:"owner"}};
let counter=0;
class Q{
 constructor(t){this.t=t;this.op="select";this.filters=[];}
 select(){return this;}
 order(){return this;}
 range(a,b){this.slice=[a,b];return this;}
 eq(k,v){this.filters.push(r=>r[k]===v);return this;}
 insert(v){this.op="insert";this.value=v;return this;}
 update(v){this.op="update";this.value=v;return this;}
 delete(){this.op="delete";return this;}
 single(){this.one=true;return this;}
 then(resolve,reject){
  try{
   let rows=db[this.t].filter(r=>this.filters.every(f=>f(r)));
   if(this.op==="insert"){let vals=Array.isArray(this.value)?this.value:[this.value];rows=vals.map(v=>({id:"id-"+ ++counter,...v}));db[this.t].push(...rows);}
   if(this.op==="update")rows.forEach(r=>Object.assign(r,this.value));
   if(this.op==="delete")db[this.t]=db[this.t].filter(r=>!rows.includes(r));
   if(this.slice)rows=rows.slice(this.slice[0],this.slice[1]+1);
   return Promise.resolve({data:this.one?rows[0]:rows,error:null}).then(resolve,reject);
  }catch(e){return Promise.reject(e).then(resolve,reject);}
 }
}
window.supabase={createClient:()=>({
 auth:{getSession:async()=>({data:{session}}),onAuthStateChange:()=>{},signOut:async()=>({error:null})},
 from:t=>new Q(t),
 rpc:async(_,args)=>{const event=args.p_event;let id=event.id||"id-"+ ++counter;const existing=db.character_events.find(e=>e.id===id);if(existing)Object.assign(existing,event);else db.character_events.push({...event,id});db.event_participants=db.event_participants.filter(p=>p.event_id!==id);db.event_participants.push(...args.p_participants.map(p=>({...p,event_id:id,universe_id:event.universe_id})));return {data:id,error:null};}
})};
window.mockDb=db;
})();
