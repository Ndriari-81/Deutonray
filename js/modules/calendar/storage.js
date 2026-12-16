function decodeCalendarFile(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Invalid calendar");
    const modern = data.version === 2;
    if ("version" in data && !modern) throw new Error("Unknown version");
    const source = modern ? data.events : data;
    if (!source || typeof source !== "object" || Array.isArray(source)) throw new Error("Invalid events");
    const result = {};
    for (const [key, events] of Object.entries(source)) {
        if (!/^\d+-\d+-\d+$/.test(key)) throw new Error("Invalid date");
        let [year, month, day] = key.split("-").map(Number);
        if (!modern) month++;
        if (!isValidDate(year, month, day) || !Array.isArray(events) || !events.every(e => e && typeof e.text === "string" && CATEGORIES.some(c => c.id === e.categoryId))) throw new Error("Invalid event");
        const newKey = `${year}-${month}-${day}`;
        if (Object.hasOwn(result,newKey)) throw new Error("Duplicate date");
        result[newKey] = events;
    }
    return result;
}

let cloudEvents = {}, cloudReady = false, cloudBusy = false, cloudGeneration = 0;
const calendarOwner = "2e466d94-c5d0-4314-9ffc-48fae0a41ba3";
let cloudOwner = false;
function loadEvents() { return cloudEvents; }
function canEditCalendar() { return cloudOwner && cloudReady && !cloudBusy; }
function cloudStatus(message) { document.getElementById("cloudStatus").textContent = message; }
function refreshCalendarView() {
    renderCalendar();
    const panel = document.getElementById("infoPanel");
    const date = panel.getAttribute("data-current-date");
    if (date) showDateInfo(...date.split("-").map(Number));
    for (const id of ["importEventsBtn","clearEventsBtn"]) document.getElementById(id).disabled = true;
    document.getElementById("exportEventsBtn").disabled = !cloudReady;
}
async function loadCloudEvents(session) {
    const generation = ++cloudGeneration;
    cloudOwner = session?.user?.id === calendarOwner;
    cloudReady = false; cloudEvents = {};
    refreshCalendarView();
    if (!cloudOwner) { cloudStatus("Для просмотра облачного календаря войдите как владелец."); return; }
    cloudStatus("Загрузка из Supabase…");
    try {
        const next = {};
        for (let offset=0;;offset+=500) {
            const {data,error} = await deutonrayDb.from("calendar_events").select("id,year,month,day,text,category_id,sort_order").order("year").order("month").order("day").order("sort_order").order("id").range(offset,offset+499);
            if (error) throw error;
            for (const row of data) (next[`${row.year}-${row.month}-${row.day}`] ??= []).push({id:row.id,text:row.text,categoryId:row.category_id,sortOrder:row.sort_order});
            if (data.length<500) break;
        }
        if (generation !== cloudGeneration) return;
        cloudEvents=next; cloudReady=true; cloudStatus("Supabase: события загружены");
    } catch(e) { if(generation===cloudGeneration) cloudStatus("Ошибка загрузки: "+e.message); }
    if(generation===cloudGeneration) refreshCalendarView();
}
async function cloudWrite(operation) {
    if (!canEditCalendar()) return false;
    cloudBusy=true;
    try {
        const {data,error}=await operation();
        if(error) throw error;
        if(!data || data.length!==1) throw new Error("Запись не подтверждена");
        const {data:auth,error:authError}=await deutonrayDb.auth.getSession();
        if(authError) throw authError;
        await loadCloudEvents(auth.session);
        if(!cloudReady) cloudStatus("Запись сохранена, но обновить список не удалось. Обновите страницу.");
        return true;
    } catch(e) { alert("Не удалось подтвердить сохранение: "+e.message); return false; }
    finally { cloudBusy=false; refreshCalendarView(); }
}
