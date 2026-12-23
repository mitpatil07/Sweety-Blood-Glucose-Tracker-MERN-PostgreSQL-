const express = require('express');
const authenticate = require('../middleware/auth');
const { SLOT_MAP } = require('../utils/constants');
const {
  isValidDateString,
  getTodayString,
  getReportRanges,
  normalizeDbDate,
} = require('../utils/dates');

function computeStats(rows) {
  if (rows.length === 0) {
    return {
      count: 0,
      highest: null,
      lowest: null,
      average: null,
    };
  }

  let highest = -Infinity;
  let lowest = Infinity;
  let sum = 0;

  for (const row of rows) {
    const val = Number(row.value);
    if (val > highest) highest = val;
    if (val < lowest) lowest = val;
    sum += val;
  }

  return {
    count: rows.length,
    highest,
    lowest,
    average: Math.round((sum / rows.length) * 10) / 10,
  };
}

function buildDailySeries(rows) {
  const byDate = new Map();

  for (const row of rows) {
    const date = normalizeDbDate(row.reading_date);
    if (!byDate.has(date)) {
      byDate.set(date, { date, values: [] });
    }
    const entry = byDate.get(date);
    entry.values.push(Number(row.value));
    entry[row.slot] = Number(row.value);
  }

  return Array.from(byDate.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(({ date, values, ...slots }) => ({
      date,
      average: Math.round((values.reduce((acc, v) => acc + v, 0) / values.length) * 10) / 10,
      highest: Math.max(...values),
      lowest: Math.min(...values),
      ...slots,
    }));
}

function sortBySlotOrder(rows) {
  return [...rows].sort((a, b) => {
    const orderA = SLOT_MAP[a.slot] ? SLOT_MAP[a.slot].order : 99;
    const orderB = SLOT_MAP[b.slot] ? SLOT_MAP[b.slot].order : 99;
    return orderA - orderB;
  });
}

function createReportsRouter(db, getToday = getTodayString) {
  const router = express.Router();

  router.use(authenticate);

  // GET /api/reports?date=YYYY-MM-DD
  router.get('/', async (req, res, next) => {
    try {
      const selectedDate = req.query.date ? String(req.query.date).trim() : getToday();
      if (!isValidDateString(selectedDate)) {
        return res.status(400).json({ error: 'Please select a valid date (YYYY-MM-DD).' });
      }

      const ranges = getReportRanges(selectedDate);

      // Single query fetches both previous full month and month-to-date ranges
      const result = await db.query(
        `SELECT id, reading_date, slot, value, created_at, updated_at
         FROM readings
         WHERE user_id = $1
           AND reading_date BETWEEN $2 AND $3
         ORDER BY reading_date ASC`,
        [req.user.id, ranges.monthly.startDate, ranges.monthToDate.endDate]
      );

      const allRows = result.rows.map((row) => ({
        ...row,
        reading_date: normalizeDbDate(row.reading_date),
        value: Number(row.value),
      }));

      const dailyRows = sortBySlotOrder(
        allRows.filter((row) => row.reading_date === ranges.daily.startDate)
      );
      const mtdRows = allRows.filter(
        (row) =>
          row.reading_date >= ranges.monthToDate.startDate &&
          row.reading_date <= ranges.monthToDate.endDate
      );
      const monthlyRows = allRows.filter(
        (row) =>
          row.reading_date >= ranges.monthly.startDate &&
          row.reading_date <= ranges.monthly.endDate
      );

      return res.json({
        date: selectedDate,
        daily: {
          ...ranges.daily,
          ...computeStats(dailyRows),
          readings: dailyRows.map((row) => ({
            id: row.id,
            date: row.reading_date,
            slot: row.slot,
            slotLabel: SLOT_MAP[row.slot] ? SLOT_MAP[row.slot].label : row.slot,
            value: row.value,
          })),
        },
        monthToDate: {
          ...ranges.monthToDate,
          ...computeStats(mtdRows),
          series: buildDailySeries(mtdRows),
        },
        monthly: {
          ...ranges.monthly,
          ...computeStats(monthlyRows),
          series: buildDailySeries(monthlyRows),
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = createReportsRouter;
