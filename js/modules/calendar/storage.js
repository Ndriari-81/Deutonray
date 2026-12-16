const STORAGE_KEY = "fantasyCalendarEventsMultiV2";
const LEGACY_STORAGE_KEY = "fantasyCalendarEventsMulti";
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
function loadEvents() { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); }
function saveEvents(events) { localStorage.setItem(STORAGE_KEY, JSON.stringify(events)); }
async function autoLoadFromJson() {
    try {
        if (localStorage.getItem(STORAGE_KEY) !== null) return true;
        const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
        if (legacy !== null) { saveEvents(decodeCalendarFile(JSON.parse(legacy))); return true; }
        const response = await fetch("calendar_events.json");
        if (!response.ok) throw new Error("File not found");
        saveEvents(decodeCalendarFile(await response.json()));
        return true;
    } catch (e) { console.warn("Calendar load failed", e); return false; }
}
function clearStoredEvents() { saveEvents({}); }
