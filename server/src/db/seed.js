const bcrypt = require('bcryptjs');
const pool = require('./pool');
const migrate = require('./migrate');
const { formatLocalDate, getTodayString } = require('../utils/dates');

const DEMO_USER = {
  name: 'Aarav Sharma',
  email: 'demo@sweety.app',
  password: 'Password123!',
};

/**
 * Generates realistic blood glucose readings for the whole previous month
 * and the current month up to today (so all 3 reports and the chart have data).
 */
function buildSampleReadings(today = new Date()) {
  const readings = [];

  const year = today.getFullYear();
  const month = today.getMonth(); // 0-indexed
  const currentDay = today.getDate();

  const prevYear = month === 0 ? year - 1 : year;
  const prevMonth = month === 0 ? 11 : month - 1;
  const prevMonthDays = new Date(year, month, 0).getDate();

  const slotBaselines = [
    { slot: 'morning_fasting', base: 98, spread: 18 },
    { slot: 'after_breakfast', base: 138, spread: 28 },
    { slot: 'after_lunch', base: 146, spread: 34 },
    { slot: 'after_dinner', base: 132, spread: 26 },
  ];

  // Deterministic pseudo-random offset so repeated runs produce consistent data
  function sampleValue(base, spread, daySeed, slotIndex) {
    const wave = Math.sin(daySeed * 1.7 + slotIndex * 2.3);
    const fine = Math.cos(daySeed * 0.9 + slotIndex * 1.1) * 0.4;
    const raw = Math.round(base + (wave + fine) * (spread / 1.4));
    return Math.max(65, Math.min(260, raw));
  }

  // Previous full month: log most days (skip a couple of days for realism)
  for (let day = 1; day <= prevMonthDays; day += 1) {
    if (day === 9 || day === 22) continue;
    const dateStr = formatLocalDate(new Date(prevYear, prevMonth, day));
    slotBaselines.forEach((cfg, idx) => {
      // Occasionally skip one slot so days vary between 3 and 4 readings
      if ((day + idx) % 11 === 0) return;
      readings.push({
        date: dateStr,
        slot: cfg.slot,
        value: sampleValue(cfg.base + 4, cfg.spread, day, idx),
      });
    });
  }

  // Current month through today
  for (let day = 1; day <= currentDay; day += 1) {
    const dateStr = formatLocalDate(new Date(year, month, day));
    slotBaselines.forEach((cfg, idx) => {
      // Keep today with 3 readings so the reviewer can test adding the 4th reading!
      if (day === currentDay && idx === 3) return;
      if (day !== currentDay && (day + idx) % 13 === 0) return;
      readings.push({
        date: dateStr,
        slot: cfg.slot,
        value: sampleValue(cfg.base, cfg.spread, day + 31, idx),
      });
    });
  }

  return readings;
}

async function seed() {
  await migrate();

  const passwordHash = await bcrypt.hash(DEMO_USER.password, 10);

  const userResult = await pool.query(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
     RETURNING id, name, email`,
    [DEMO_USER.name, DEMO_USER.email, passwordHash]
  );

  const user = userResult.rows[0];
  const sampleReadings = buildSampleReadings(new Date(`${getTodayString()}T12:00:00`));

  let insertedCount = 0;
  for (const r of sampleReadings) {
    const res = await pool.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, reading_date, slot) DO NOTHING`,
      [user.id, r.date, r.slot, r.value]
    );
    insertedCount += res.rowCount;
  }

  console.log(`Seed complete for demo user: ${user.email}`);
  console.log(`Demo password: ${DEMO_USER.password}`);
  console.log(`Inserted ${insertedCount} new sample readings (${sampleReadings.length} total generated).`);
}

if (require.main === module) {
  seed()
    .catch((err) => {
      console.error('Seed failed:', err.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}

module.exports = { seed, buildSampleReadings, DEMO_USER };
