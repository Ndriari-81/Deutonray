        function updateYearEventsList(year) {
            const container = document.getElementById('yearEventsList');
            const yearDisplay = document.getElementById('currentYearDisplay');
            yearDisplay.textContent = year;
            let events = getEventsForYear(year);
            if (events.length === 0) {
                container.innerHTML = '<p>Нет событий в этом году</p>';
                return;
            }
            events = sortEventList(events, currentSort);
            const catMap = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));
            let html = '';
            for (const ev of events) {
                const cat = catMap[ev.categoryId];
                const monthName = monthNames[ev.monthIdx];
                const dateStr = `${monthName} ${ev.day}`;
                html += `
                    <div class="year-event-item" data-year="${ev.year}" data-month="${ev.monthIdx}" data-day="${ev.day}">
                        <div class="event-color-badge" style="background: ${cat.color};"></div>
                        <div><strong>${dateStr}</strong>: ${escapeHtml(ev.text)}</div>
                    </div>
                `;
            }
            container.innerHTML = html;
            document.querySelectorAll('.year-event-item').forEach(el => {
                el.addEventListener('click', (e) => {
                    const year = parseInt(el.dataset.year);
                    const month = parseInt(el.dataset.month);
                    const day = parseInt(el.dataset.day);
                    showDateInfo(year, month, day);
                });
            });
        }

        function showDateInfo(year, monthIdx, day) {
            const dayOfYear = getDayOfYear(monthIdx, day);
            const weekNumber = getWeekNumber(year, monthIdx, day);
            const daysLeft = DAYS_PER_YEAR - dayOfYear;
            const weekDayName = weekDays[getWeekDay(year, monthIdx, day)];

            const allEvents = getEventsForDate(year, monthIdx, day);
            let filteredEvents = allEvents;
            if (currentFilter !== null) filteredEvents = allEvents.filter(ev => ev.categoryId === currentFilter);
            const catMap = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));

            let eventsHtml = '';
            if (filteredEvents.length === 0) {
                eventsHtml = '<p><em>Нет событий (с учётом фильтра)</em></p>';
            } else {
                filteredEvents.forEach((ev, idx) => {
                    const cat = catMap[ev.categoryId];
                    const originalIdx = allEvents.findIndex((e, i) => e.text === ev.text && e.categoryId === ev.categoryId);
                    eventsHtml += `
                        <div class="event-item">
                            <div>
                                <span class="event-category-badge" style="background: ${cat.color};"></span>
                                <strong>${cat.name}:</strong> ${escapeHtml(ev.text)}
                            </div>
                            <div>
                                <button class="edit-event" data-year="${year}" data-month="${monthIdx}" data-day="${day}" data-index="${originalIdx}">✏️</button>
                                <button class="delete-event" data-year="${year}" data-month="${monthIdx}" data-day="${day}" data-index="${originalIdx}">✖ Удалить</button>
                            </div>
                        </div>
                    `;
                });
            }

            const panel = document.getElementById('infoPanel');
            panel.setAttribute('data-current-date', `${year}-${monthIdx}-${day}`);
            panel.innerHTML = `
                <strong>📅 ${monthNames[monthIdx]} ${day}, ${year} год</strong><br>
                🗓️ День недели: ${weekDayName}<br>
                🔢 Порядковый номер: ${dayOfYear} из ${DAYS_PER_YEAR}<br>
                📅 Неделя №${weekNumber} (8-дневная)<br>
                ⏳ До конца года осталось: ${daysLeft} дней<br>
                <div style="margin-top:12px;"><strong>📌 События${currentFilter ? ` (категория: ${catMap[currentFilter]?.name || '?'})` : ''}:</strong></div>
                <div id="eventsList">${eventsHtml}</div>
                <button id="addEventBtn" class="add-event-btn">+ Добавить событие</button>
            `;

            document.querySelectorAll('.edit-event').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const y = parseInt(btn.dataset.year);
                    const m = parseInt(btn.dataset.month);
                    const d = parseInt(btn.dataset.day);
                    const idx = parseInt(btn.dataset.index);
                    editEventFromDate(y, m, d, idx);
                });
            });
            document.querySelectorAll('.delete-event').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const y = parseInt(btn.dataset.year);
                    const m = parseInt(btn.dataset.month);
                    const d = parseInt(btn.dataset.day);
                    const idx = parseInt(btn.dataset.index);
                    deleteEventFromDate(y, m, d, idx);
                });
            });
            const addBtn = document.getElementById('addEventBtn');
            if (addBtn) {
                addBtn.addEventListener('click', () => {
                    let catOptions = CATEGORIES.map((c, i) => `${i+1} - ${c.name}`).join('\n');
                    let catChoice = prompt(`Выберите категорию:\n${catOptions}\nВведите номер (1-${CATEGORIES.length}):`);
                    let categoryId = null;
                    if (catChoice) {
                        let num = parseInt(catChoice);
                        if (num >= 1 && num <= CATEGORIES.length) categoryId = CATEGORIES[num-1].id;
                    }
                    if (!categoryId) { alert("Категория не выбрана"); return; }
                    let eventText = prompt("Введите текст события:");
                    if (eventText && eventText.trim()) addEventToDate(year, monthIdx, day, eventText, categoryId);
                });
            }
        }

        function renderCalendar() {
            let year = getCurrentYear();
            document.getElementById('yearInput').value = year;
            const startDay = getStartWeekDay(year);
            const container = document.getElementById('calendarContainer');
            container.innerHTML = '';
            const allEvents = loadEvents();
            for (let m = 0; m < MONTHS_PER_YEAR; m++) {
                const rows = buildMonthCalendar(m, startDay);
                const card = document.createElement('div');
                card.className = 'month-card';
                const title = document.createElement('h3');
                title.innerText = monthNames[m];
                title.style.backgroundColor = getSeasonColor(m);
                card.appendChild(title);
                const table = document.createElement('table');
                const thead = document.createElement('thead');
                const trHead = document.createElement('tr');
                const thWeek = document.createElement('th');
                thWeek.innerText = 'Нед.';
                thWeek.style.backgroundColor = '#e9e9d8';
                trHead.appendChild(thWeek);
                for (let d = 0; d < weekDays.length; d++) {
                    const th = document.createElement('th');
                    th.innerText = weekDays[d];
                    if (d === 3 || d === 7) th.style.backgroundColor = '#ffdd99';
                    trHead.appendChild(th);
                }
                thead.appendChild(trHead);
                table.appendChild(thead);

                const tbody = document.createElement('tbody');
                for (let r = 0; r < rows.length; r++) {
                    const tr = document.createElement('tr');
                    let firstDayNum = null;
                    for (let c = 0; c < rows[r].length; c++) {
                        if (rows[r][c] !== null) { firstDayNum = rows[r][c]; break; }
                    }
                    let weekNumber = '';
                    if (firstDayNum !== null) {
                        weekNumber = getWeekNumber(year, m, firstDayNum);
                    }
                    const tdWeek = document.createElement('td');
                    tdWeek.innerText = weekNumber;
                    tdWeek.style.backgroundColor = '#f0f0e0';
                    tdWeek.style.fontWeight = 'bold';
                    tr.appendChild(tdWeek);

                    for (let c = 0; c < rows[r].length; c++) {
                        const dayNum = rows[r][c];
                        const td = document.createElement('td');
                        if (dayNum !== null) {
                            td.innerText = dayNum;
                            const key = `${year}-${m}-${dayNum}`;
                            const evs = allEvents[key];
                            let showMarker = false;
                            let tooltipText = '';
                            if (evs && evs.length > 0) {
                                if (currentFilter === null) {
                                    showMarker = true;
                                    tooltipText = evs.map(e => e.text).join(', ');
                                } else {
                                    const hasFiltered = evs.some(ev => ev.categoryId === currentFilter);
                                    if (hasFiltered) {
                                        showMarker = true;
                                        tooltipText = evs.map(e => e.text).join(', ');
                                    }
                                }
                            }
                            if (showMarker) {
                                const marker = document.createElement('span');
                                marker.className = 'event-marker';
                                marker.innerText = ' 📌';
                                td.appendChild(marker);
                                td.title = tooltipText;
                            }
                            if ((c === 3 || c === 7)) td.style.backgroundColor = '#fff0c0';
                            td.addEventListener('click', (function(y, mm, dd) {
                                return function() { showDateInfo(y, mm, dd); };
                            })(year, m, dayNum));
                        } else {
                            td.innerText = '';
                        }
                        tr.appendChild(td);
                    }
                    tbody.appendChild(tr);
                }
                table.appendChild(tbody);
                card.appendChild(table);
                container.appendChild(card);
            }
            let extra = document.getElementById('yearExtraInfo');
            if (!extra) {
                extra = document.createElement('div');
                extra.id = 'yearExtraInfo';
                extra.style.marginTop = '10px';
                extra.style.fontStyle = 'italic';
                container.parentNode.appendChild(extra);
            }
            extra.innerHTML = `📅 Год ${year} (${year % 2 === 0 ? 'чётный' : 'нечётный'}) — первый день: ${weekDays[startDay]}.`;
            updateYearEventsList(year);
        }

        function getSeasonColor(monthIndex) {
            if (monthIndex === 14 || monthIndex === 0 || monthIndex === 1 || monthIndex === 2) return "#7fa8d8";
            if (monthIndex >= 3 && monthIndex <= 6) return "#a7d36d";
            if (monthIndex >= 7 && monthIndex <= 10) return "#e2d35d";
            if (monthIndex >= 11 && monthIndex <= 13) return "#d98859";
            return "#d9e6c3";
        }

        function escapeHtml(str) {
            return String(str).replace(/[&<>]/g, function(m) {
                if (m === '&') return '&amp;';
                if (m === '<') return '&lt;';
                if (m === '>') return '&gt;';
                return m;
            });
        }

