        function getEventsForDate(year, month, day) { return loadEvents()[`${year}-${month}-${day}`] || []; }

        function getEventsForYear(year) {
            const events = loadEvents();
            const result = [];
            for (const key in events) {
                const [y, month, day] = key.split('-').map(Number);
                if (y === year) {
                    for (let idx = 0; idx < events[key].length; idx++) {
                        result.push({
                            year, month, day,
                            index: idx,
                            text: events[key][idx].text,
                            categoryId: events[key][idx].categoryId,
                            absDay: dateToAbsoluteDays(year, month, day)
                        });
                    }
                }
            }
            return result;
        }


async function createCalendarEvent(year, month, day, text, categoryId) {
    if (!isValidDate(year,month,day) || !text.trim()) return false;
    const sort_order = Math.max(-1,...getEventsForDate(year,month,day).map(e=>e.sortOrder))+1;
    return cloudWrite(()=>deutonrayDb.from("calendar_events").insert({year,month,day,text:text.trim(),category_id:categoryId,sort_order}).select("id"));
}
async function removeCalendarEvent(year,month,day,index) {
    const event=getEventsForDate(year,month,day)[index];
    return event ? cloudWrite(()=>deutonrayDb.from("calendar_events").delete().eq("id",event.id).select("id")) : false;
}
async function replaceCalendarEvent(year,month,day,index,text,categoryId) {
    const event=getEventsForDate(year,month,day)[index];
    if(!event || !text.trim()) return false;
    return cloudWrite(()=>deutonrayDb.from("calendar_events").update({text:text.trim(),category_id:categoryId,updated_at:new Date().toISOString()}).eq("id",event.id).select("id"));
}
