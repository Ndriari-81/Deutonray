        const CATEGORIES = [
            { id: "color1", name: "Красный", color: "#ff6666" },
            { id: "color2", name: "Зелёный", color: "#66ff66" },
            { id: "color3", name: "Синий", color: "#6666ff" },
            { id: "color4", name: "Жёлтый", color: "#ffcc66" },
            { id: "color5", name: "Фиолетовый", color: "#cc66ff" },
            { id: "color6", name: "Оранжевый", color: "#ffaa66" },
            { id: "color7", name: "Серый", color: "#aaaaaa" }
        ];


        let currentFilter = null;
        let currentSort = "date-asc";

        function sortEventList(events, sortType) {
            const catOrder = CATEGORIES.reduce((acc, cat, i) => { acc[cat.id] = i; return acc; }, {});
            if (sortType === "date-asc") {
                events.sort((a,b) => a.absDay - b.absDay);
            } else if (sortType === "date-desc") {
                events.sort((a,b) => b.absDay - a.absDay);
            } else if (sortType === "category") {
                events.sort((a,b) => catOrder[a.categoryId] - catOrder[b.categoryId]);
            }
            return events;
        }

        function buildFilterBar() {
            const bar = document.getElementById('filterBar');
            bar.innerHTML = '';
            const allBtn = document.createElement('button');
            allBtn.innerText = 'All';
            allBtn.className = `filter-btn ${currentFilter === null ? 'active' : ''}`;
            allBtn.style.width = 'auto';
            allBtn.style.padding = '6px 12px';
            allBtn.style.background = '#e0e0d0';
            allBtn.addEventListener('click', () => {
                currentFilter = null;
                renderCalendar();
                updateFilterUI();
                const panel = document.getElementById('infoPanel');
                const curr = panel.getAttribute('data-current-date');
                if (curr) { const [y, m, d] = curr.split('-').map(Number); showDateInfo(y, m, d); }
                else panel.innerHTML = `💡 Фильтр сброшен. Кликните на дату для просмотра событий.`;
            });
            bar.appendChild(allBtn);
            CATEGORIES.forEach(cat => {
                const btn = document.createElement('button');
                btn.className = `filter-btn ${currentFilter === cat.id ? 'active' : ''}`;
                btn.title = cat.name;
                const colorSpan = document.createElement('span');
                colorSpan.className = 'filter-color';
                colorSpan.style.backgroundColor = cat.color;
                btn.appendChild(colorSpan);
                btn.addEventListener('click', () => {
                    currentFilter = cat.id;
                    renderCalendar();
                    updateFilterUI();
                    const panel = document.getElementById('infoPanel');
                    const curr = panel.getAttribute('data-current-date');
                    if (curr) { const [y, m, d] = curr.split('-').map(Number); showDateInfo(y, m, d); }
                    else panel.innerHTML = `💡 Показаны только события с цветом "${cat.name}". Кликните на дату.`;
                });
                bar.appendChild(btn);
            });
        }

        function updateFilterUI() {
            const btns = document.querySelectorAll('#filterBar .filter-btn');
            btns.forEach(btn => btn.classList.remove('active'));
            if (currentFilter === null) { btns[0]?.classList.add('active'); return; }
            const cat = CATEGORIES.find(c => c.id === currentFilter);
            if (cat) {
                for (let i = 1; i < btns.length; i++) {
                    if (btns[i].title === cat.name) { btns[i].classList.add('active'); break; }
                }
            }
        }

