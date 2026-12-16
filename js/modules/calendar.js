
        // ---- Константы ----
        

        function addEventToDate(year, month, day, text, categoryId) {
            if (!createCalendarEvent(year, month, day, text, categoryId)) return;
            renderCalendar();
            showDateInfo(year, month, day);
            updateYearEventsList(year);
        }

        function editEventFromDate(year, month, day, index) {
            const oldEvent = getEventsForDate(year, month, day)[index];
            if (!oldEvent) return;
            let newText = prompt("Редактировать текст события:", oldEvent.text);
            if (newText === null) return;
            newText = newText.trim();
            let catOptions = CATEGORIES.map((c, i) => `${i+1} - ${c.name}`).join('\n');
            let newCatId = oldEvent.categoryId;
            let changeCat = confirm(`Изменить категорию? Сейчас: ${CATEGORIES.find(c => c.id === oldEvent.categoryId).name}\nОК — да, Отмена — оставить.`);
            if (changeCat) {
                let catChoice = prompt(`Выберите новую категорию:\n${catOptions}\nВведите номер (1-${CATEGORIES.length}):`);
                if (catChoice) {
                    let num = parseInt(catChoice);
                    if (num >= 1 && num <= CATEGORIES.length) newCatId = CATEGORIES[num-1].id;
                }
            }
            if (!replaceCalendarEvent(year, month, day, index, newText, newCatId)) return;
            renderCalendar();
            const panel = document.getElementById('infoPanel');
            const curr = panel.getAttribute('data-current-date');
            if (curr) {
                const [y, m, d] = curr.split('-').map(Number);
                if (y === year && m === month && d === day) showDateInfo(year, month, day);
            }
            updateYearEventsList(year);
        }

        function deleteEventFromDate(year, month, day, index) {
            if (removeCalendarEvent(year, month, day, index)) {
                renderCalendar();
                showDateInfo(year, month, day);
                updateYearEventsList(year);
            }
        }

        function clearAllEvents() {
            if (confirm("Удалить ВСЕ события?")) {
                clearStoredEvents();
                renderCalendar();
                document.getElementById('infoPanel').innerHTML = "💡 Все события удалены. Кликните на дату, чтобы добавить новое.";
                const currentYear = getCurrentYear();
                updateYearEventsList(currentYear);
            }
        }

        async function exportEvents() {
            const events = loadEvents();
            const dataStr = JSON.stringify({ version: 2, events }, null, 2);
            if (window.pywebview && window.pywebview.api && window.pywebview.api.save_file) {
                const savedPath = await window.pywebview.api.save_file(dataStr);
                if (savedPath) alert("События сохранены в файл:\n" + savedPath);
                else alert("Сохранение отменено");
            } else {
                const blob = new Blob([dataStr], {type: "application/json"});
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = "calendar_events.json";
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            }
        }

        async function importEventsFromFile() {
            if (window.pywebview && window.pywebview.api && window.pywebview.api.load_file) {
                const content = await window.pywebview.api.load_file();
                if (content) {
                    try {
                        const imported = decodeCalendarFile(JSON.parse(content));
                        if (typeof imported === 'object' && imported !== null) {
                            if (confirm("Импорт заменит все текущие события. Продолжить?")) {
                                saveEvents(imported);
                                renderCalendar();
                                document.getElementById('infoPanel').innerHTML = "✅ События успешно импортированы.";
                                const currentYear = getCurrentYear();
                                updateYearEventsList(currentYear);
                            }
                        } else throw new Error();
                    } catch(e) { alert("Ошибка: неверный формат файла"); }
                }
            } else {
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = '.json';
                input.onchange = (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = (ev) => {
                        try {
                            const imported = decodeCalendarFile(JSON.parse(ev.target.result));
                            if (confirm("Импорт заменит все текущие события. Продолжить?")) {
                                saveEvents(imported);
                                renderCalendar();
                                document.getElementById('infoPanel').innerHTML = "✅ События импортированы.";
                                const currentYear = getCurrentYear();
                                updateYearEventsList(currentYear);
                            }
                        } catch(e) { alert("Ошибка чтения файла"); }
                    };
                    reader.readAsText(file);
                };
                input.click();
            }
        }

        function calculateDateDiff() {
            const startStr = document.getElementById('startDate').value.trim();
            const endStr = document.getElementById('endDate').value.trim();
            if (!startStr || !endStr) { document.getElementById('diffResult').innerText = '❌ Введите обе даты'; return; }
            const start = parseDateString(startStr);
            const end = parseDateString(endStr);
            if (!start) { document.getElementById('diffResult').innerText = '❌ Неверный формат начала'; return; }
            if (!end) { document.getElementById('diffResult').innerText = '❌ Неверный формат конца'; return; }
            const diff = dateToAbsoluteDays(end.year, end.month, end.day) - dateToAbsoluteDays(start.year, start.month, start.day);
            const absDiff = Math.abs(diff);
            let resultText = `Разница: ${absDiff} день(дней)`;
            if (diff > 0) resultText += ` (дата конца позже)`;
            else if (diff < 0) resultText += ` (дата начала позже)`;
            else resultText += ` (даты одинаковы)`;
            document.getElementById('diffResult').innerHTML = resultText;
        }

        function getCurrentYear() {
            return parseInt(document.getElementById('yearInput').value, 10);
        }

        function prevYear() { let y = getCurrentYear(); document.getElementById('yearInput').value = y - 1; renderCalendar(); }
        function nextYear() { let y = getCurrentYear(); document.getElementById('yearInput').value = y + 1; renderCalendar(); }

        window.addEventListener('DOMContentLoaded', async () => {
            await autoLoadFromJson();
            buildFilterBar();
            renderCalendar();
            document.getElementById('prevYearBtn').addEventListener('click', prevYear);
            document.getElementById('nextYearBtn').addEventListener('click', nextYear);
            document.getElementById('showBtn').addEventListener('click', renderCalendar);
            document.getElementById('clearEventsBtn').addEventListener('click', clearAllEvents);
            document.getElementById('calcDiffBtn').addEventListener('click', calculateDateDiff);
            document.getElementById('exportEventsBtn').addEventListener('click', exportEvents);
            document.getElementById('importEventsBtn').addEventListener('click', importEventsFromFile);
            document.getElementById('yearInput').addEventListener('keypress', (e) => { if (e.key === 'Enter') renderCalendar(); });

            const sortBtns = document.querySelectorAll('[data-sort]');
            sortBtns.forEach(btn => {
                btn.addEventListener('click', () => {
                    const sort = btn.dataset.sort;
                    currentSort = sort;
                    sortBtns.forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    const year = getCurrentYear();
                    updateYearEventsList(year);
                });
            });
        });

        if (window.pywebview && window.pywebview.window) {
            window.pywebview.window.maximize();
        }
    