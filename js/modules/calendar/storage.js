const STORAGE_KEY = "fantasyCalendarEventsMulti";
        function loadEvents() { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); }
        function saveEvents(events) { localStorage.setItem(STORAGE_KEY, JSON.stringify(events)); }

        async function autoLoadFromJson() {
            try {
                const response = await fetch("calendar_events.json");
                if (!response.ok) throw new Error("Файл не найден");
                const imported = await response.json();
                if (typeof imported === 'object' && imported !== null) {
                    saveEvents(imported);
                    console.log("Автозагрузка: события импортированы из calendar_events.json");
                    return true;
                }
            } catch(e) {
                console.warn("Автозагрузка не удалась, оставляем текущие события", e);
            }
            return false;
        }


function clearStoredEvents() { localStorage.removeItem(STORAGE_KEY); }
