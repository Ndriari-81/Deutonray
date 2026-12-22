/* global deutonrayDb, parseDateString, dateToAbsoluteDays, absoluteDaysToDate, DAYS_PER_YEAR, DAYS_PER_MONTH */
"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const statuses={canon:"Канон",draft:"В разработке",question:"Под вопросом",idea:"Идея",alternative:"Альтернатива",rejected:"Отклонено"};
  const importance={main:"Главный",secondary:"Второстепенный",episodic:"Эпизодический"};
  const kinds={event:"Событие",period:"Период",change:"Изменение состояния",process:"Процесс"};
  const contexts={self:"Самоидентификация",social:"Социальная",official:"Документальная"};
  const tabs={overview:"Обзор",identities:"Идентичности",incarnations:"Воплощения",states:"Состояния",timeline:"Хронология",author:"Автор"};
  const TABLE={characters:"characters",identities:"character_identities",incarnations:"character_incarnations",states:"character_states",timeline:"character_events",participants:"event_participants"};
  const state={session:null,universe:null,data:{},selected:null,tab:"overview",date:"",order:"world",generation:0,busy:false};
  const active = r => ["canon","draft","question"].includes(r.status);
  const badge = s => '<span class="badge '+esc(s)+'">'+esc(statuses[s]||s)+'</span>';
  function dateInfo(str) {
    if(!str?.trim())return null;
    const m=/^(~)?(\d{1,9})(?:\.(\d{1,2})(?:\.(\d{1,2})(?: (\d{1,2}):(\d{2}))?)?)?$/.exec(str.trim());
    if(!m)throw Error("Дата: ГГГГ, ГГГГ.ММ или ГГГГ.ММ.ДД [ЧЧ:ММ]; ~ перед приблизительной датой.");
    const y=+m[2], mo=m[3]?+m[3]:null, d=m[4]?+m[4]:null, h=m[5]===undefined?null:+m[5], min=m[6]===undefined?null:+m[6];
    if(y<1||mo!==null&&(mo<1||mo>15)||d!==null&&(d<1||d>36)||h!==null&&(h>23||min>59))throw Error("Некорректная дата (1–15 месяцев, 1–36 дней, 00:00–23:59).");
    const pad=n=>String(n).padStart(2,"0");
    const lo=dateToAbsoluteDays(y,mo??1,d??1);
    const hi=dateToAbsoluteDays(y,mo??15,d??36);
    return {text:(m[1]||"")+y+(mo===null?"":"."+pad(mo))+(d===null?"":"."+pad(d))+(h===null?"":" "+pad(h)+":"+pad(min)),lo,hi,exact:!m[1]&&d!==null,approx:!!m[1],minute:h===null?null:h*60+min};
  }
  function formattedDay(day){const d=absoluteDaysToDate(day);return d?d.year+"."+String(d.month).padStart(2,"0")+"."+String(d.day).padStart(2,"0"):"";}
  function normalizeDate(s){return dateInfo(s)?.text??null;}
  function validateRange(a,b){const x=dateInfo(a),y=dateInfo(b);if(x&&y&&!x.approx&&!y.approx&&(x.lo>y.hi||(x.exact&&y.exact&&x.lo===y.hi&&x.minute!==null&&y.minute!==null&&x.minute>y.minute)))throw Error("Дата окончания раньше начала.");}
  function eventDate(event,seen=new Set()){
    if(!event||seen.has(event.id))return null;
    if(!event.relative_to)return dateInfo(event.start_date);
    seen.add(event.id);
    const anchor=eventDate((state.data.timeline||[]).find(e=>e.id===event.relative_to),seen);
    if(!anchor||!anchor.exact)return null;
    return dateInfo(formattedDay(anchor.lo+Number(event.offset_days)));
  }
  function displayDate(e){const d=eventDate(e);return e.relative_to?(d?d.text+" · относительно события":"Относительная дата не вычислена"):(e.start_date||"Дата не определена");}
  function yearsToDays(form,prefix){const y=form.get(prefix+"Years"),d=form.get(prefix+"Days");if(y===""&&d==="")return null;const v=Number(y||0)*DAYS_PER_YEAR+Number(d||0);if(!Number.isSafeInteger(v)||v<0||Number(d||0)>=DAYS_PER_YEAR)throw Error("Возраст: целые неотрицательные годы и 0–539 дней.");return v;}
  function ageLabel(days){if(days===null||!Number.isSafeInteger(days)||days<0)return "—";const y=Math.floor(days/DAYS_PER_YEAR),d=days%DAYS_PER_YEAR;return y+" г."+ (d?" "+d+" д.":"");}
  function actualAge(charId,at,field="actual_age_days"){
    if(!at?.exact)return {text:"—",note:"Выбери точную дату."};
    const baselines=(state.data.states||[]).filter(s=>s.character_id===charId&&active(s)&&s[field]!=null&&dateInfo(s.state_date)?.exact&&dateInfo(s.state_date).lo<=at.lo).sort((a,b)=>dateInfo(b.state_date).lo-dateInfo(a.state_date).lo);
    const base=baselines[0];if(!base)return {text:"—",note:"Нет исходного возраста на эту дату."};
    const begin=dateInfo(base.state_date).lo;
    if(baselines.some(s=>s.id!==base.id&&dateInfo(s.state_date).lo===begin&&s[field]!==base[field]))return {text:"—",note:"Несовпадающие исходные возрасты на одну дату."};
    if(field==="body_age_days"){
      const incarnations=relevant("incarnations").filter(active);
      if(incarnations.some(i=>{const x=dateInfo(i.start_date);return x?.exact&&x.lo>begin&&x.lo<=at.lo;}))return {text:"—",note:"После смены воплощения нужен новый исходный возраст тела."};
    }
    let adjustment=0, intervals=[];
    for(const p of state.data.participants||[]){
      if(p.character_id!==charId||p.lived_days==null)continue;
      const e=(state.data.timeline||[]).find(e=>e.id===p.event_id);if(!e||!active(e))continue;
      const start=eventDate(e),end=dateInfo(e.end_date);
      if(!start?.exact||!end?.exact){return {text:"—",note:"Период с особой длительностью требует точных дат начала и окончания."};}
      if(end.lo<=begin||start.lo>=at.lo)continue;
      if(start.lo<begin||end.lo>at.lo)return {text:"—",note:"Дата внутри периода с особой длительностью; задай исходный возраст для этой даты."};
      if(end.lo<start.lo||intervals.some(([a,b])=>start.lo<b&&end.lo>a))return {text:"—",note:"Перекрывающиеся или неверные периоды особой длительности."};
      intervals.push([start.lo,end.lo]);adjustment+=Number(p.lived_days)-(end.lo-start.lo);
    }
    const age=Number(base[field])+at.lo-begin+adjustment;
    return {text:ageLabel(age),note:"От состояния «"+base.name+"»"+(adjustment?" · с поправкой на лично прожитое время":"")};
  }
  const msg=(s="",error=false)=>{$("message").textContent=s;$("message").classList.toggle("error",error);};
  const req=async query=>{const {data,error}=await query;if(error)throw Error(error.message);return data;};
  const char=()=> (state.data.characters||[]).find(c=>c.id===state.selected);
  const relevant=key=>(state.data[key]||[]).filter(r=>r.character_id===state.selected);
  const timeline=()=>{const ids=new Set(relevant("participants").map(p=>p.event_id));return (state.data.timeline||[]).filter(e=>ids.has(e.id));};
  const base=()=>({universe_id:state.universe.id,character_id:state.selected});
  async function loadRows(key,table,u){
    const rows=[];const size=500;
    for(let offset=0;;offset+=size){
      let query=deutonrayDb.from(table).select("*").eq("universe_id",u);
      query=key==="participants"?query.order("event_id").order("character_id"):query.order("id");
      const batch=await req(query.range(offset,offset+size-1));rows.push(...batch);
      if(batch.length<size)return rows;
    }
  }
  async function load(){
    const generation=++state.generation; const user=state.session?.user?.id;
    if(!user)return;
    try{
      let worlds=await req(deutonrayDb.from("universes").select("*").eq("name","Doctor Who"));
      if(generation!==state.generation)return;
      if(!worlds.length){
        // Use the existing unique owner/name rule to handle simultaneous logins.
        const {error}=await deutonrayDb.from("universes").insert({name:"Doctor Who"});
        if(error&&error.code!=="23505")throw Error(error.message);
        worlds=await req(deutonrayDb.from("universes").select("*").eq("name","Doctor Who"));
      }
      if(!worlds.length)throw Error("Не удалось открыть вселенную.");
      const u=worlds[0], results=await Promise.all(Object.entries(TABLE).map(async ([key,table])=>[key,await loadRows(key,table,u.id)]));
      if(generation!==state.generation||state.session?.user?.id!==user)return;
      state.universe=u;state.data=Object.fromEntries(results);
      if(!char())state.selected=state.data.characters[0]?.id||null;
      $("workspace").hidden=false;$("welcome").hidden=true;msg();render();
    }catch(e){if(generation===state.generation)msg("Ошибка загрузки: "+e.message,true);}
  }
  function renderCatalog(){
    const q=$("search").value.toLocaleLowerCase().trim(),s=$("filter").value;
    const list=(state.data.characters||[]).filter(c=>(!s||c.status===s)&&[c.name,c.species,c.description,c.tags.join(" "),...(state.data.identities||[]).filter(i=>i.character_id===c.id).map(i=>i.name)].join(" ").toLocaleLowerCase().includes(q)).sort((a,b)=>a.name.localeCompare(b.name,"ru"));
    $("count").textContent=(state.data.characters||[]).length;
    $("characterList").innerHTML=list.length?list.map(c=>'<button class="character '+(c.id===state.selected?"active":"")+'" data-character="'+esc(c.id)+'"><span class="avatar">'+esc(initials(c.name))+'</span><span><strong>'+esc(c.name)+'</strong><span class="sub">'+esc(c.species||importance[c.importance])+' · '+esc(statuses[c.status])+'</span></span></button>').join(""):'<p class="empty">Персонажи не найдены</p>';
  }
  const initials=name=>name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join("").toUpperCase();
  const kv=(label,value,note="")=>'<div class="kv"><span>'+esc(label)+'</span><strong>'+esc(value||"—")+'</strong>'+(note?'<p class="sub">'+esc(note)+'</p>':"")+'</div>';
  const prose=s=>s?'<p class="prose">'+esc(s)+'</p>':"";
  const actions=(type,id)=>'<div class="actions"><button data-edit="'+type+'" data-id="'+esc(id)+'">Изменить</button><button class="danger" data-delete="'+type+'" data-id="'+esc(id)+'">Удалить</button></div>';
  const head=(title,type)=>'<div class="section-head"><h3>'+esc(title)+'</h3><button data-new="'+type+'" class="primary">+ Добавить</button></div>';
  const timeRange=(s,e)=>[s,e].filter(Boolean).join(" — ")||"Даты не определены";
  function entry(r,type,subtitle,body=""){return '<article class="entry"><div class="section-head"><span class="date">'+esc(subtitle)+'</span>'+badge(r.status)+'</div><h3>'+esc(r.name||r.title)+'</h3>'+body+prose(r.notes||r.description)+actions(type,r.id)+'</article>';}
  function overview(c){
    let at=null;try{at=dateInfo(state.date)}catch{}
    const exact=at?.exact;
    let selectedState=null;
    if(exact)selectedState=relevant("states").filter(s=>active(s)&&dateInfo(s.state_date)?.exact&&dateInfo(s.state_date).lo<=at.lo).sort((a,b)=>dateInfo(b.state_date).lo-dateInfo(a.state_date).lo)[0];
    const age=actualAge(c.id,at),bodyAge=actualAge(c.id,at,"body_age_days");
    const docs=relevant("identities").filter(i=>active(i)&&i.contexts.includes("official")&&i.official_birth_date&&(!exact||(!i.start_date||dateInfo(i.start_date).lo<=at.lo)&&(!i.end_date||dateInfo(i.end_date).hi>=at.lo)));
    const docFields=docs.map(i=>{const birth=dateInfo(i.official_birth_date);return kv("По документам · "+i.name,exact&&birth.exact?ageLabel(at.lo-birth.lo):"—","Дата рождения: "+i.official_birth_date);}).join("");
    return '<form id="viewDate" class="timebar"><label class="field"><span>Состояние на дату</span><input id="asOf" placeholder="3837.09.12" value="'+esc(state.date)+'"></label><button>Показать</button></form><div class="grid">'+kv("Биологический вид",c.species)+kv("Роль в сюжете",importance[c.importance])+kv("Фактический возраст",age.text,age.note)+(docFields||kv("Документальный возраст","—","Задай официальную дату рождения в идентичности."))+kv("Возраст воплощения",bodyAge.text,bodyAge.note)+kv("Теги",c.tags.join(", "))+'</div><div class="block"><h3>Описание</h3>'+ (prose(c.description)||'<p class="sub">Нет описания</p>')+'</div><div class="block">'+head("Состояние персонажа","states")+(selectedState?entry(selectedState,"states",selectedState.state_date,profileHTML(selectedState.profile)):'<p class="sub">Нет датированного состояния для выбранной даты.</p>')+'</div><div class="block"><h3>Ближайшие записи хронологии</h3>'+timeline().sort((a,b)=>(eventDate(a)?.lo??Infinity)-(eventDate(b)?.lo??Infinity)).slice(0,4).map(e=>'<div class="entry"><div class="date">'+esc(displayDate(e))+'</div><strong>'+esc(e.title)+'</strong></div>').join("")+(timeline().length?"":'<p class="sub">Событий пока нет.</p>')+'</div>';
  }
  function profileHTML(profile){return Object.entries(profile||{}).map(([k,v])=>'<p class="prose"><strong>'+esc(k)+': </strong>'+esc(v)+'</p>').join("");}
  function content(c){
    switch(state.tab){
      case "overview":return overview(c);
      case "identities":return head("Имена и идентичности","identities")+relevant("identities").map(r=>entry(r,"identities",timeRange(r.start_date,r.end_date),'<p class="sub">'+esc(r.contexts.map(k=>contexts[k]).join(" · ")||"Контекст не указан")+'</p>'+(r.official_birth_date?'<p>Дата рождения по документам: '+esc(r.official_birth_date)+'</p>':""))).join("")+(relevant("identities").length?"":'<p class="empty">Добавь первое имя или идентичность.</p>');
      case "incarnations":return head("Воплощения","incarnations")+relevant("incarnations").map(r=>entry(r,"incarnations",timeRange(r.start_date,r.end_date),'<p class="sub">'+esc(r.species)+'</p>')).join("")+(relevant("incarnations").length?"":'<p class="empty">Воплощения необязательны.</p>');
      case "states":return head("Исходные и последующие состояния","states")+relevant("states").sort((a,b)=>(dateInfo(a.state_date)?.lo??Infinity)-(dateInfo(b.state_date)?.lo??Infinity)).map(r=>entry(r,"states",r.state_date||"Дата не определена",'<p class="sub">Фактический возраст: '+esc(ageLabel(r.actual_age_days==null?null:Number(r.actual_age_days)))+' · возраст тела: '+esc(ageLabel(r.body_age_days==null?null:Number(r.body_age_days)))+'</p>'+profileHTML(r.profile))).join("")+(relevant("states").length?"":'<p class="empty">Добавь состояние и исходный возраст.</p>');
      case "timeline":{
        const ps=relevant("participants"),pFor=id=>ps.find(p=>p.event_id===id);
        const events=timeline().sort((a,b)=>{if(state.order!=="world"){const k=state.order==="personal"?"personal_order":"narrative_order";const av=pFor(a.id)?.[k],bv=pFor(b.id)?.[k];return (av==null?Infinity:Number(av))-(bv==null?Infinity:Number(bv))||((eventDate(a)?.lo??Infinity)-(eventDate(b)?.lo??Infinity));}return (eventDate(a)?.lo??Infinity)-(eventDate(b)?.lo??Infinity);});
        return head("Личная хронология","timeline")+'<label class="field"><span>Порядок событий</span><select id="sortOrder">'+Object.entries({world:"Календарный",personal:"Личный",narrative:"Повествовательный"}).map(([k,v])=>'<option value="'+k+'" '+(state.order===k?"selected":"")+'>'+v+'</option>').join("")+'</select></label><div class="timeline">'+events.map(e=>{const p=pFor(e.id);const people=(state.data.participants||[]).filter(x=>x.event_id===e.id).map(x=>(state.data.characters||[]).find(c=>c.id===x.character_id)?.name).filter(Boolean);return entry(e,"timeline",displayDate(e)+(e.end_date?" — "+e.end_date:""),'<p class="sub">'+esc(kinds[e.kind])+(e.location?" · "+esc(e.location):"")+'</p><p><strong>Участники:</strong> '+esc(people.join(", "))+'</p>'+prose(p.role?("Роль: "+p.role):"")+prose(p.consequences?("Последствия: "+p.consequences):"")+(p.lived_days!=null?'<p class="sub">Лично прожито: '+esc(ageLabel(Number(p.lived_days)))+'</p>':"")+'<p class="sub">Личный порядок: '+esc(p.personal_order??"—")+' · Повествование: '+esc(p.narrative_order??"—")+'</p>');}).join("")+'</div>'+(events.length?"":'<p class="empty">Создай событие или период жизни.</p>');
      }
      case "author":return '<div class="section-head"><h3>Авторские заметки</h3><button data-edit="characters" data-id="'+esc(c.id)+'">Изменить</button></div>'+(prose(c.notes)||'<p class="empty">Пока нет заметок.</p>');
    }
  }
  function renderDetail(){
    const c=char();
    if(!c){$("detail").innerHTML='<div class="empty"><h2>Выбери персонажа</h2><p>Создай карточку, чтобы начать работу.</p></div>';return;}
    $("detail").innerHTML='<div class="hero"><span class="avatar large">'+esc(initials(c.name))+'</span><div class="hero-text"><h2>'+esc(c.name)+'</h2><p class="sub">'+esc(c.species||"Вид не указан")+'</p>'+badge(c.status)+'</div><button data-edit="characters" data-id="'+esc(c.id)+'">Изменить</button><button class="danger" data-delete="characters" data-id="'+esc(c.id)+'">Удалить</button></div><div class="tabs">'+Object.entries(tabs).map(([k,v])=>'<button data-tab="'+k+'" class="'+(state.tab===k?"active":"")+'">'+v+'</button>').join("")+'</div>'+content(c);
  }
  function render(){renderCatalog();renderDetail();}
  const opts=(map,value)=>Object.entries(map).map(([k,v])=>'<option value="'+esc(k)+'" '+(k===value?"selected":"")+'>'+esc(v)+'</option>').join("");
  const input=(name,label,value="",type="text",attrs="",hint="")=>'<label class="field"><span>'+esc(label)+'</span><input name="'+esc(name)+'" type="'+type+'" value="'+esc(value??"")+'" '+attrs+'>'+(hint?'<small>'+esc(hint)+'</small>':"")+'</label>';
  const textarea=(name,label,value="")=>'<label class="field full"><span>'+esc(label)+'</span><textarea name="'+esc(name)+'">'+esc(value)+'</textarea></label>';
  const select=(name,label,values,value)=>'<label class="field"><span>'+esc(label)+'</span><select name="'+name+'">'+opts(values,value)+'</select></label>';
  const dateField=(name,label,value)=>input(name,label,value,"text",'placeholder="ГГГГ.ММ.ДД"',"Год, месяц, день; ~ приблизительно; время ЧЧ:ММ необязательно.");
  const statusField=r=>select("status","Статус сведений",statuses,r.status||"draft");
  const ages=(prefix,label,days)=>'<div class="field full"><span>'+esc(label)+'</span><div class="form-grid">'+input(prefix+"Years","Дьётонрейские годы",days==null?"":Math.floor(days/DAYS_PER_YEAR),"number",'min="0" step="1"')+input(prefix+"Days","Дополнительные дни",days==null?"":days%DAYS_PER_YEAR,"number",'min="0" max="539" step="1"')+'</div></div>';
  function participantFields(eventId){
    const people=(state.data.characters||[]).slice().sort((a,b)=>a.name.localeCompare(b.name,"ru"));
    const existing=(state.data.participants||[]).filter(p=>p.event_id===eventId);
    return '<div class="field full"><span>Участники и их личные сведения</span>'+people.map(c=>{const p=existing.find(p=>p.character_id===c.id)||{};const selected=!!p.character_id||(!eventId&&c.id===state.selected);const id=c.id;return '<div class="participant"><label class="checkrow"><input type="checkbox" name="participant" value="'+esc(id)+'" '+(selected?"checked":"")+'>'+esc(c.name)+'</label><div class="form-grid participant-detail" '+(selected?"":"hidden")+'>'
      +input("role-"+id,"Роль",p.role)+input("personal-"+id,"Порядок в жизни",p.personal_order,"number",'step="any"')+input("narrative-"+id,"Порядок в тексте",p.narrative_order,"number",'step="any"')+input("lived-"+id,"Лично прожито, дней",p.lived_days,"number",'min="0" step="1"',"Оставь пустым для обычного течения времени.")+textarea("consequences-"+id,"Последствия, переживания и воспоминания",p.consequences)+'</div></div>';}).join("")+'</div>';
  }
  let edit=null;
  function openEditor(type,id=null){
    if(!state.session||!state.universe)return;
    const r=id?(state.data[type]||[]).find(r=>r.id===id):{};if(!r)return;
    const label={characters:"персонаж",identities:"идентичность",incarnations:"воплощение",states:"состояние",timeline:"событие"}[type];
    edit={type,id};$("editorTitle").textContent=(id?"Редактировать: ":"Создать: ")+label;$("formError").textContent="";
    let fields="";
    if(type==="characters")fields=input("name","Авторское имя",r.name,"text","required")+input("species","Биологический вид",r.species)+select("importance","Значимость",importance,r.importance||"secondary")+statusField(r)+input("tags","Теги через запятую",(r.tags||[]).join(", "))+textarea("description","Краткое описание",r.description)+textarea("notes","Авторские заметки",r.notes);
    if(type==="identities")fields=input("name","Имя / идентичность",r.name,"text","required")+statusField(r)+'<div class="field full"><span>Контексты использования</span>'+Object.entries(contexts).map(([k,v])=>'<label class="checkrow"><input type="checkbox" name="contexts" value="'+k+'" '+((r.contexts||[]).includes(k)?"checked":"")+'>'+v+'</label>').join("")+'</div>'+dateField("start_date","Начало использования",r.start_date)+dateField("end_date","Окончание использования",r.end_date)+dateField("official_birth_date","Дата рождения по документам",r.official_birth_date)+textarea("notes","Обстоятельства, публичность, самоидентификация",r.notes);
    if(type==="incarnations")fields=input("name","Название воплощения",r.name,"text","required")+input("species","Вид",r.species||char()?.species)+statusField(r)+dateField("start_date","Возникновение",r.start_date)+dateField("end_date","Завершение",r.end_date)+textarea("notes","Описание тела, появление и причина смены",r.notes);
    if(type==="states")fields=input("name","Название состояния",r.name,"text","required")+dateField("state_date","Дата состояния",r.state_date)+statusField(r)+select("incarnation_id","Воплощение",Object.fromEntries([["","Не выбрано"],...relevant("incarnations").map(i=>[i.id,i.name])]),r.incarnation_id||"")+ages("actual","Фактический возраст",r.actual_age_days)+ages("body","Возраст тела",r.body_age_days)+textarea("profile","Характеристики (название: значение, по одной на строку)",Object.entries(r.profile||{}).map(([k,v])=>k+": "+v).join("\n"))+textarea("notes","Примечания",r.notes);
    if(type==="timeline"){
      const anchors=Object.fromEntries([["","Не используется"],...(state.data.timeline||[]).filter(e=>e.id!==id).map(e=>[e.id,e.title])]);
      fields=input("title","Название",r.title,"text","required")+select("kind","Тип записи",kinds,r.kind||"event")+statusField(r)+input("location","Место",r.location)+dateField("start_date","Дата / начало",r.start_date)+dateField("end_date","Конец / граница диапазона",r.end_date)+select("relative_to","Относительно события",anchors,r.relative_to||"")+input("offset_days","Сдвиг в днях",r.offset_days,"number",'step="1"',"Отрицательное значение — раньше, положительное — позже.")+textarea("description","Описание события",r.description)+participantFields(id);
    }
    $("fields").innerHTML='<div class="form-grid">'+fields+'</div>';$("editor").showModal();
  }
  async function save(form){
    if(!edit||state.busy)return;state.busy=true;$("save").disabled=true;$("formError").textContent="";
    const {type,id}=edit,generation=state.generation,f=new FormData(form),v=k=>String(f.get(k)??"").trim(),d=k=>normalizeDate(v(k));
    try{
      let row={};
      if(type==="characters")row={universe_id:state.universe.id,name:v("name"),species:v("species"),status:v("status"),importance:v("importance"),tags:v("tags").split(",").map(s=>s.trim()).filter(Boolean),description:v("description"),notes:v("notes")};
      if(type==="identities")row={...base(),name:v("name"),contexts:f.getAll("contexts"),status:v("status"),start_date:d("start_date"),end_date:d("end_date"),official_birth_date:d("official_birth_date"),notes:v("notes")};
      if(type==="incarnations")row={...base(),name:v("name"),species:v("species"),status:v("status"),start_date:d("start_date"),end_date:d("end_date"),notes:v("notes")};
      if(type==="states"){
        const profile={};for(const line of v("profile").split("\n").filter(s=>s.trim())){const sep=line.indexOf(":");if(sep<1||!line.slice(0,sep).trim())throw Error("Каждая характеристика должна иметь формат «название: значение».");Object.defineProperty(profile,line.slice(0,sep).trim(),{value:line.slice(sep+1).trim(),enumerable:true,configurable:true,writable:true});}
        row={...base(),name:v("name"),state_date:d("state_date"),incarnation_id:v("incarnation_id")||null,status:v("status"),actual_age_days:yearsToDays(f,"actual"),body_age_days:yearsToDays(f,"body"),profile,notes:v("notes")};
      }
      if(type==="timeline"){
        if(v("relative_to")&&(v("start_date")||v("offset_days")===""))throw Error("Для относительной даты очисти дату начала и укажи сдвиг.");
        if(!v("relative_to")&&v("offset_days")!=="")throw Error("Выбери событие, относительно которого задан сдвиг.");
        row={id,universe_id:state.universe.id,title:v("title"),kind:v("kind"),status:v("status"),location:v("location"),description:v("description"),start_date:d("start_date"),end_date:d("end_date"),relative_to:v("relative_to")||null,offset_days:v("offset_days")===""?null:Number(v("offset_days"))};
        validateRange(row.start_date,row.end_date);
        const participants=f.getAll("participant").map(cid=>({character_id:cid,role:v("role-"+cid),consequences:v("consequences-"+cid),personal_order:v("personal-"+cid)||null,narrative_order:v("narrative-"+cid)||null,lived_days:v("lived-"+cid)||null}));
        if(!participants.length)throw Error("Выбери хотя бы одного участника.");
        const relative=eventDate(row);if(row.relative_to&&relative)validateRange(relative.text,row.end_date);
        if(participants.some(p=>p.lived_days!==null)&&(!(row.start_date?dateInfo(row.start_date):relative)?.exact||!dateInfo(row.end_date)?.exact))throw Error("Для особой длительности нужны две точные даты.");
        await req(deutonrayDb.rpc("save_character_event",{p_event:row,p_participants:participants}));
      }else{
        validateRange(row.start_date,row.end_date);
        if(!row.name)throw Error("Введите имя или название.");
        const table=deutonrayDb.from(TABLE[type]);
        const saved=await req(id?table.update(row).eq("id",id).select("id").single():table.insert(row).select("id").single());
        if(type==="characters"&&generation===state.generation)state.selected=saved.id;
      }
      if(generation!==state.generation)return;
      $("editor").close();edit=null;await load();
    }catch(e){if(generation===state.generation)$("formError").textContent=e.message;}finally{state.busy=false;$("save").disabled=false;}
  }
  async function remove(type,id){
    const text=type==="characters"?"Удалить персонажа, его идентичности, состояния и участие в событиях? Общие события сохранятся.":type==="timeline"?"Удалить общее событие из хронологий всех участников?":"Удалить эту запись?";
    if(!confirm(text))return;
    try{const deleted=await req(deutonrayDb.from(TABLE[type]).delete().eq("id",id).select("id"));if(!deleted.length)throw Error("Запись не найдена или нет доступа.");await load();}catch(e){msg("Не удалось удалить: "+e.message,true);}
  }
  $("filter").insertAdjacentHTML("beforeend",opts(statuses,""));
  $("search").addEventListener("input",renderCatalog);$("filter").addEventListener("change",renderCatalog);
  $("addCharacter").onclick=()=>openEditor("characters");
  $("characterList").onclick=e=>{const b=e.target.closest("[data-character]");if(b){state.selected=b.dataset.character;state.tab="overview";state.date="";render();}};
  $("detail").onclick=e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.tab){state.tab=b.dataset.tab;renderDetail();}else if(b.dataset.new)openEditor(b.dataset.new);else if(b.dataset.edit)openEditor(b.dataset.edit,b.dataset.id);else if(b.dataset.delete)remove(b.dataset.delete,b.dataset.id);};
  $("detail").addEventListener("change",e=>{if(e.target.id==="sortOrder"){state.order=e.target.value;renderDetail();}});
  $("detail").addEventListener("submit",e=>{if(e.target.id==="viewDate"){e.preventDefault();try{const info=dateInfo($("asOf").value);if(info&&!info.exact)throw Error("Для просмотра состояния нужна точная дата (ГГГГ.ММ.ДД).");state.date=info?.text||"";msg();renderDetail();}catch(err){msg(err.message,true);}}});
  $("editForm").onsubmit=e=>{e.preventDefault();save(e.target);};
  function close(){if(!state.busy){$("editor").close();edit=null;}}
  $("closeDialog").onclick=close;$("cancel").onclick=close;
  $("editor").addEventListener("cancel",e=>{if(state.busy)e.preventDefault();else edit=null;});
  $("fields").addEventListener("change",e=>{if(e.target.name==="participant")e.target.closest(".participant").querySelector(".participant-detail").hidden=!e.target.checked;});
  function sessionChanged(session){
    const old=state.session?.user?.id;state.session=session;
    if(old===session?.user?.id&&state.universe)return;
    ++state.generation;state.universe=null;state.data={};state.selected=null;state.date="";state.tab="overview";
    if($("editor").open)$("editor").close();$("workspace").hidden=true;$("welcome").hidden=false;$("characterList").textContent="";$("detail").textContent="";
    if(session){msg("Загрузка персонажей…");setTimeout(load,0);}else msg();
  }
  if(!deutonrayDb){msg("Supabase недоступен. Проверь подключение.",true);return;}
  deutonrayDb.auth.onAuthStateChange((_event,session)=>sessionChanged(session));
  deutonrayDb.auth.getSession().then(({data,error})=>error?msg("Ошибка авторизации: "+error.message,true):sessionChanged(data.session));
})();
