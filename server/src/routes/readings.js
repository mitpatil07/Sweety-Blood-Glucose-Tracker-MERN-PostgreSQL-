const express = require('express');
const authenticate = require('../middleware/auth');
const {
  SLOT_MAP,
  SLOT_KEYS,
  MAX_READINGS_PER_DAY,
  DEFAULT_PAGE,
  DEFAULT_LIMIT,
  MAX_LIMIT,
} = require('../utils/constants');
const { isValidDateString, normalizeDbDate } = require('../utils/dates');
const { validateReadingInput } = require('../utils/validation');

function formatReading(row) {
  const slotInfo = SLOT_MAP[row.slot];
  return {
    id: row.id,
    date: normalizeDbDate(row.reading_date),
    slot: row.slot,
    slotLabel: slotInfo ? slotInfo.label : row.slot,
    value: Number(row.value),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function getDuplicateSlotMessage(slotKey) {
  const label = SLOT_MAP[slotKey] ? SLOT_MAP[slotKey].label : slotKey;
  const article = /^[aeiou]/i.test(label) ? 'an' : 'a';
  return `You already have ${article} ${label} reading for this date.`;
}

function parseReadingId(rawId) {
  if (!/^\d+$/.test(String(rawId))) {
    return null;
  }
  const id = Number(rawId);
  // PostgreSQL INTEGER upper bound: larger ids would surface as a 500
  return id > 0 && id <= 2147483647 ? id : null;
}

function createReadingsRouter(db, getToday = undefined) {
  const router = express.Router();

  // All readings routes require authentication
  router.use(authenticate);

  // GET /api/readings?page=1&limit=20&date=YYYY-MM-DD&slot=morning_fasting
  router.get('/', async (req, res, next) => {
    try {
      const page = Math.max(1, parseInt(req.query.page, 10) || DEFAULT_PAGE);
      const rawLimit = parseInt(req.query.limit, 10) || DEFAULT_LIMIT;
      const limit = Math.min(MAX_LIMIT, Math.max(1, rawLimit));
      const offset = (page - 1) * limit;

      const params = [req.user.id];
      let whereClause = 'WHERE user_id = $1';

      if (req.query.date) {
        if (!isValidDateString(req.query.date)) {
          return res.status(400).json({ error: 'Please provide a valid date (YYYY-MM-DD).' });
        }
        params.push(req.query.date);
        whereClause += ` AND reading_date = $${params.length}`;
      }

      if (req.query.slot) {
        const slot = String(req.query.slot).trim();
        if (!SLOT_KEYS.includes(slot)) {
          return res.status(400).json({ error: 'Please select a valid time slot.' });
        }
        params.push(slot);
        whereClause += ` AND slot = $${params.length}`;
      }

      const countResult = await db.query(
        `SELECT COUNT(*)::int AS total FROM readings ${whereClause}`,
        params
      );
      const total = countResult.rows[0].total;

      const listParams = [...params, limit, offset];
      const listResult = await db.query(
        `SELECT id, reading_date, slot, value, created_at, updated_at
         FROM readings
         ${whereClause}
         ORDER BY reading_date DESC,
           CASE slot
             WHEN 'morning_fasting' THEN 1
             WHEN 'after_breakfast' THEN 2
             WHEN 'after_lunch' THEN 3
             WHEN 'after_dinner' THEN 4
             ELSE 5
           END ASC
         LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
        listParams
      );

      return res.json({
        readings: listResult.rows.map(formatReading),
        pagination: {
          page,
          limit,
          total,
          totalPages: total === 0 ? 1 : Math.ceil(total / limit),
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  // POST /api/readings
  router.post('/', async (req, res, next) => {
    try {
      const todayStr = getToday ? getToday() : undefined;
      const { error, data } = validateReadingInput(req.body, todayStr);
      if (error) {
        return res.status(400).json({ error });
      }

      const existingForDate = await db.query(
        'SELECT id, slot FROM readings WHERE user_id = $1 AND reading_date = $2',
        [req.user.id, data.date]
      );

      if (existingForDate.rows.length >= MAX_READINGS_PER_DAY) {
        return res.status(409).json({ error: 'You can add only 4 readings per day.' });
      }

      const duplicateSlot = existingForDate.rows.find((row) => row.slot === data.slot);
      if (duplicateSlot) {
        return res.status(409).json({ error: getDuplicateSlotMessage(data.slot) });
      }

      const result = await db.query(
        `INSERT INTO readings (user_id, reading_date, slot, value)
         VALUES ($1, $2, $3, $4)
         RETURNING id, reading_date, slot, value, created_at, updated_at`,
        [req.user.id, data.date, data.slot, data.value]
      );

      return res.status(201).json({ reading: formatReading(result.rows[0]) });
    } catch (err) {
      if (err.code === '23505') {
        return res.status(409).json({ error: getDuplicateSlotMessage(req.body.slot) });
      }
      return next(err);
    }
  });

  // PUT /api/readings/:id
  router.put('/:id', async (req, res, next) => {
    try {
      const readingId = parseReadingId(req.params.id);
      if (!readingId) {
        return res.status(400).json({ error: 'Invalid reading ID.' });
      }

      const existingResult = await db.query(
        'SELECT id, reading_date, slot, value FROM readings WHERE id = $1 AND user_id = $2',
        [readingId, req.user.id]
      );
      if (existingResult.rows.length === 0) {
        return res.status(404).json({ error: 'Reading not found.' });
      }

      const todayStr = getToday ? getToday() : undefined;
      const { error, data } = validateReadingInput(req.body, todayStr);
      if (error) {
        return res.status(400).json({ error });
      }

      const otherForDate = await db.query(
        `SELECT id, slot FROM readings
         WHERE user_id = $1 AND reading_date = $2 AND id <> $3`,
        [req.user.id, data.date, readingId]
      );

      if (otherForDate.rows.length >= MAX_READINGS_PER_DAY) {
        return res.status(409).json({ error: 'You can add only 4 readings per day.' });
      }

      const duplicateSlot = otherForDate.rows.find((row) => row.slot === data.slot);
      if (duplicateSlot) {
        return res.status(409).json({ error: getDuplicateSlotMessage(data.slot) });
      }

      const updated = await db.query(
        `UPDATE readings
         SET reading_date = $1, slot = $2, value = $3, updated_at = NOW()
         WHERE id = $4 AND user_id = $5
         RETURNING id, reading_date, slot, value, created_at, updated_at`,
        [data.date, data.slot, data.value, readingId, req.user.id]
      );

      return res.json({ reading: formatReading(updated.rows[0]) });
    } catch (err) {
      if (err.code === '23505') {
        return res.status(409).json({ error: getDuplicateSlotMessage(req.body.slot) });
      }
      return next(err);
    }
  });

  // DELETE /api/readings/:id
  router.delete('/:id', async (req, res, next) => {
    try {
      const readingId = parseReadingId(req.params.id);
      if (!readingId) {
        return res.status(400).json({ error: 'Invalid reading ID.' });
      }

      const result = await db.query(
        'DELETE FROM readings WHERE id = $1 AND user_id = $2 RETURNING id',
        [readingId, req.user.id]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Reading not found.' });
      }

      return res.json({ message: 'Reading deleted.', id: readingId });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = createReadingsRouter;
