        function getEventsForDate(year, monthIdx, day) { return loadEvents()[`${year}-${monthIdx}-${day}`] || []; }

        function getEventsForYear(year) {
            const events = loadEvents();
            const result = [];
            for (const key in events) {
                const [y, monthIdx, day] = key.split('-').map(Number);
                if (y === year) {
                    for (let idx = 0; idx < events[key].length; idx++) {
                        result.push({
                            year, monthIdx, day,
                            index: idx,
                            text: events[key][idx].text,
                            categoryId: events[key][idx].categoryId,
                            absDay: dateToAbsoluteDays(year, monthIdx, day)
                        });
                    }
                }
            }
            return result;
        }


function createCalendarEvent(year, monthIdx, day, text, categoryId) {
    if (!text.trim()) return false;
    const events = loadEvents(), key = `${year}-${monthIdx}-${day}`;
    if (!events[key]) events[key] = [];
    events[key].push({ text: text.trim(), categoryId });
    saveEvents(events);
    return true;
}
function removeCalendarEvent(year, monthIdx, day, index) {
    const events = loadEvents(), key = `${year}-${monthIdx}-${day}`;
    if (!events[key] || !events[key][index]) return false;
    events[key].splice(index, 1);
    if (!events[key].length) delete events[key];
    saveEvents(events);
    return true;
}
function replaceCalendarEvent(year, monthIdx, day, index, text, categoryId) {
    if (!text.trim()) return removeCalendarEvent(year, monthIdx, day, index);
    const events = loadEvents(), key = `${year}-${monthIdx}-${day}`;
    if (!events[key] || !events[key][index]) return false;
    events[key][index] = { text: text.trim(), categoryId };
    saveEvents(events);
    return true;
}
