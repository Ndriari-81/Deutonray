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


function createCalendarEvent(year, month, day, text, categoryId) {
    if (!text.trim()) return false;
    const events = loadEvents(), key = `${year}-${month}-${day}`;
    if (!events[key]) events[key] = [];
    events[key].push({ text: text.trim(), categoryId });
    saveEvents(events);
    return true;
}
function removeCalendarEvent(year, month, day, index) {
    const events = loadEvents(), key = `${year}-${month}-${day}`;
    if (!events[key] || !events[key][index]) return false;
    events[key].splice(index, 1);
    if (!events[key].length) delete events[key];
    saveEvents(events);
    return true;
}
function replaceCalendarEvent(year, month, day, index, text, categoryId) {
    if (!text.trim()) return removeCalendarEvent(year, month, day, index);
    const events = loadEvents(), key = `${year}-${month}-${day}`;
    if (!events[key] || !events[key][index]) return false;
    events[key][index] = { text: text.trim(), categoryId };
    saveEvents(events);
    return true;
}
