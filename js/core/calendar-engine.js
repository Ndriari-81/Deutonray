const monthNames = [
    "Январь", "Февраль", "Снежбарь", "Март", "Месяц 5",
    "Апрель", "Май", "Июнь", "Июль", "Зельнар",
    "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"
];
const weekDays = ["Пн", "Вт", "Ср", "Сб", "Чт", "Пт", "Шн", "Вс"];
const daysInMonth = Array(15).fill(36);

function dateToAbsoluteDays(year, monthIndex, day) {
    return (year - 1) * 540 + monthIndex * 36 + day;
}

function parseDateString(str) {
    const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(str.trim());
    if (!match) return null;
    const [, y, m, d] = match;
    const year = Number(y), monthIndex = Number(m) - 1, day = Number(d);
    return isValidDate(year, monthIndex, day) ? { year, monthIndex, day } : null;
}

function getStartWeekDay(yearNum) {
    return yearNum % 2 === 0 ? 4 : 0;
}

function buildMonthCalendar(monthIndex, startWeekDayForYear) {
    let daysBefore = 0;
    for (let i = 0; i < monthIndex; i++) daysBefore += daysInMonth[i];
    let firstDayWeek = (startWeekDayForYear + daysBefore) % 8;
    const daysCount = daysInMonth[monthIndex];
    let rows = [], week = [];
    for (let i = 0; i < firstDayWeek; i++) week.push(null);
    for (let d = 1; d <= daysCount; d++) {
        week.push(d);
        if (week.length === 8) { rows.push(week); week = []; }
    }
    if (week.length) { while (week.length < 8) week.push(null); rows.push(week); }
    return rows;
}

function isValidDate(year, monthIndex, day) {
    return Number.isSafeInteger(year) && year >= 1 && Number.isInteger(monthIndex) && monthIndex >= 0 && monthIndex < 15 && Number.isInteger(day) && day >= 1 && day <= 36 && Number.isSafeInteger(dateToAbsoluteDays(year, monthIndex, day));
}

function absoluteDaysToDate(absoluteDay) {
    if (!Number.isSafeInteger(absoluteDay) || absoluteDay < 1) return null;
    const offset = absoluteDay - 1;
    return { year: Math.floor(offset / 540) + 1, monthIndex: Math.floor((offset % 540) / 36), day: offset % 36 + 1 };
}
