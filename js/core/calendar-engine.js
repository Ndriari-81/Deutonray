const monthNames = [
    "Январь", "Февраль", "Снежбарь", "Март", "Месяц 5",
    "Апрель", "Май", "Июнь", "Июль", "Зельнар",
    "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"
];
const weekDays = ["Пн", "Вт", "Ср", "Сб", "Чт", "Пт", "Шн", "Вс"];
const DAYS_PER_MONTH = 36, MONTHS_PER_YEAR = 15, DAYS_PER_WEEK = 8;
const DAYS_PER_YEAR = DAYS_PER_MONTH * MONTHS_PER_YEAR;
const daysInMonth = Array(MONTHS_PER_YEAR).fill(DAYS_PER_MONTH);

function dateToAbsoluteDays(year, month, day) {
    return (year - 1) * DAYS_PER_YEAR + (month - 1) * DAYS_PER_MONTH + day;
}

function parseDateString(str) {
    const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(str.trim());
    if (!match) return null;
    const [, y, m, d] = match;
    const year = Number(y), month = Number(m), day = Number(d);
    return isValidDate(year, month, day) ? { year, month, day } : null;
}

function getStartWeekDay(yearNum) {
    return yearNum % 2 === 0 ? 4 : 0;
}

function buildMonthCalendar(month, startWeekDayForYear) {
    let daysBefore = 0;
    for (let i = 0; i < month - 1; i++) daysBefore += daysInMonth[i];
    let firstDayWeek = (startWeekDayForYear + daysBefore) % 8;
    const daysCount = daysInMonth[month - 1];
    let rows = [], week = [];
    for (let i = 0; i < firstDayWeek; i++) week.push(null);
    for (let d = 1; d <= daysCount; d++) {
        week.push(d);
        if (week.length === 8) { rows.push(week); week = []; }
    }
    if (week.length) { while (week.length < 8) week.push(null); rows.push(week); }
    return rows;
}

function isValidDate(year, month, day) {
    return Number.isSafeInteger(year) && year >= 1 && Number.isInteger(month) && month >= 1 && month <= MONTHS_PER_YEAR && Number.isInteger(day) && day >= 1 && day <= DAYS_PER_MONTH && Number.isSafeInteger(dateToAbsoluteDays(year, month, day));
}

function absoluteDaysToDate(absoluteDay) {
    if (!Number.isSafeInteger(absoluteDay) || absoluteDay < 1) return null;
    const offset = absoluteDay - 1;
    return { year: Math.floor(offset / DAYS_PER_YEAR) + 1, month: Math.floor((offset % DAYS_PER_YEAR) / DAYS_PER_MONTH) + 1, day: offset % DAYS_PER_MONTH + 1 };
}

function getDayOfYear(month, day) { return (month - 1) * DAYS_PER_MONTH + day; }
function getWeekDay(year, month, day) { return (getStartWeekDay(year) + getDayOfYear(month, day) - 1) % DAYS_PER_WEEK; }
function getWeekNumber(year, month, day) { return Math.floor((getStartWeekDay(year) + getDayOfYear(month, day) - 1) / DAYS_PER_WEEK) + 1; }
