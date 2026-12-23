const MONTH_SHORT_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Pads a positive integer to 2 digits.
 */
function pad2(num) {
  return String(num).padStart(2, '0');
}

/**
 * Formats a Date object as YYYY-MM-DD using local calendar components.
 */
function formatLocalDate(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Validates that a string is a real calendar date in YYYY-MM-DD format.
 */
function isValidDateString(value) {
  if (typeof value !== 'string' || !DATE_REGEX.test(value)) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

/**
 * Today's date (YYYY-MM-DD) where the patients are, not where the server runs.
 * Docker containers default to UTC, which would reject an early-morning
 * reading in India as "in the future".
 */
function getTodayString(now = new Date(), timeZone = process.env.APP_TIMEZONE || 'Asia/Kolkata') {
  // The en-CA locale formats dates as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * Returns true when dateStr is strictly after todayStr (both YYYY-MM-DD).
 */
function isFutureDate(dateStr, todayStr = getTodayString()) {
  return dateStr > todayStr;
}

/**
 * Formats YYYY-MM-DD as "15 Oct 2026".
 */
function formatDisplayDate(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  return `${day} ${MONTH_SHORT_NAMES[month - 1]} ${year}`;
}

/**
 * Formats a date range as "1 Oct – 15 Oct 2026" (or includes both years if they differ).
 */
function formatDateRange(startDate, endDate) {
  const [sYear, sMonth, sDay] = startDate.split('-').map(Number);
  const [eYear, eMonth, eDay] = endDate.split('-').map(Number);

  if (sYear === eYear) {
    return `${sDay} ${MONTH_SHORT_NAMES[sMonth - 1]} – ${eDay} ${MONTH_SHORT_NAMES[eMonth - 1]} ${eYear}`;
  }
  return `${sDay} ${MONTH_SHORT_NAMES[sMonth - 1]} ${sYear} – ${eDay} ${MONTH_SHORT_NAMES[eMonth - 1]} ${eYear}`;
}

/**
 * Computes date ranges for Daily, Month-to-date, and Monthly (previous month) reports.
 * Example for "2026-10-15":
 * - daily:        2026-10-15 to 2026-10-15 ("15 Oct 2026")
 * - monthToDate:  2026-10-01 to 2026-10-15 ("1 Oct – 15 Oct 2026")
 * - monthly:      2026-09-01 to 2026-09-30 ("1 Sep – 30 Sep 2026")
 */
function getReportRanges(selectedDate) {
  const [year, month] = selectedDate.split('-').map(Number);

  const mtdStart = `${year}-${pad2(month)}-01`;
  const mtdEnd = selectedDate;

  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  // Day 0 of current month gives the last day of the previous month
  const prevMonthLastDay = new Date(Date.UTC(year, month - 1, 0)).getUTCDate();

  const prevStart = `${prevYear}-${pad2(prevMonth)}-01`;
  const prevEnd = `${prevYear}-${pad2(prevMonth)}-${pad2(prevMonthLastDay)}`;

  return {
    daily: {
      startDate: selectedDate,
      endDate: selectedDate,
      label: formatDisplayDate(selectedDate),
    },
    monthToDate: {
      startDate: mtdStart,
      endDate: mtdEnd,
      label: formatDateRange(mtdStart, mtdEnd),
    },
    monthly: {
      startDate: prevStart,
      endDate: prevEnd,
      label: formatDateRange(prevStart, prevEnd),
    },
  };
}

/**
 * Normalizes a pg DATE value (string or Date) into YYYY-MM-DD.
 */
function normalizeDbDate(value) {
  if (typeof value === 'string') {
    return value.slice(0, 10);
  }
  if (value instanceof Date) {
    return formatLocalDate(value);
  }
  return value;
}

module.exports = {
  formatLocalDate,
  isValidDateString,
  getTodayString,
  isFutureDate,
  formatDisplayDate,
  formatDateRange,
  getReportRanges,
  normalizeDbDate,
};
