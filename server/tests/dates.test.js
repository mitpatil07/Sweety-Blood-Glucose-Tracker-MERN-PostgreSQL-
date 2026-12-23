const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isValidDateString,
  isFutureDate,
  getReportRanges,
  formatDisplayDate,
  formatDateRange,
} = require('../src/utils/dates');

test('isValidDateString validates real YYYY-MM-DD dates', () => {
  assert.equal(isValidDateString('2026-10-15'), true);
  assert.equal(isValidDateString('2024-02-29'), true); // leap year
  assert.equal(isValidDateString('2026-02-29'), false); // non-leap year
  assert.equal(isValidDateString('2026-13-01'), false);
  assert.equal(isValidDateString('15-10-2026'), false);
  assert.equal(isValidDateString('not-a-date'), false);
});

test('isFutureDate compares calendar dates accurately', () => {
  assert.equal(isFutureDate('2026-10-16', '2026-10-15'), true);
  assert.equal(isFutureDate('2026-10-15', '2026-10-15'), false);
  assert.equal(isFutureDate('2026-10-14', '2026-10-15'), false);
});

test('getReportRanges matches assignment example (15 Oct 2026)', () => {
  const ranges = getReportRanges('2026-10-15');

  assert.deepEqual(ranges.daily, {
    startDate: '2026-10-15',
    endDate: '2026-10-15',
    label: '15 Oct 2026',
  });
  assert.deepEqual(ranges.monthToDate, {
    startDate: '2026-10-01',
    endDate: '2026-10-15',
    label: '1 Oct – 15 Oct 2026',
  });
  assert.deepEqual(ranges.monthly, {
    startDate: '2026-09-01',
    endDate: '2026-09-30',
    label: '1 Sep – 30 Sep 2026',
  });
});

test('getReportRanges handles January rollover to previous year December', () => {
  const ranges = getReportRanges('2026-01-10');

  assert.deepEqual(ranges.monthly, {
    startDate: '2025-12-01',
    endDate: '2025-12-31',
    label: '1 Dec – 31 Dec 2025',
  });
});

test('getReportRanges handles March in a leap year', () => {
  const ranges = getReportRanges('2024-03-05');

  assert.equal(ranges.monthly.startDate, '2024-02-01');
  assert.equal(ranges.monthly.endDate, '2024-02-29');
});

test('formatDisplayDate and formatDateRange format cleanly', () => {
  assert.equal(formatDisplayDate('2026-10-15'), '15 Oct 2026');
  assert.equal(formatDateRange('2026-10-01', '2026-10-15'), '1 Oct – 15 Oct 2026');
  assert.equal(formatDateRange('2025-12-15', '2026-01-05'), '15 Dec 2025 – 5 Jan 2026');
});

test('today follows the configured time zone, not the server clock', () => {
  const { getTodayString } = require('../src/utils/dates');
  const lateEveningUtc = new Date('2026-10-15T20:00:00Z');
  assert.equal(getTodayString(lateEveningUtc, 'Asia/Kolkata'), '2026-10-16');
  assert.equal(getTodayString(lateEveningUtc, 'UTC'), '2026-10-15');
});
