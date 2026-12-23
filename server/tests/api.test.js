const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const createApp = require('../src/app');

const SLOT_ORDER = {
  morning_fasting: 1,
  after_breakfast: 2,
  after_lunch: 3,
  after_dinner: 4,
};

/**
 * Minimal in-memory PostgreSQL query stub that mirrors the schema constraints
 * and query patterns used by auth, readings, and reports routes.
 */
function createFakeDb() {
  let nextUserId = 1;
  let nextReadingId = 1;
  const users = [];
  const readings = [];

  return {
    users,
    readings,
    async query(sql, params = []) {
      const normalized = sql.replace(/\s+/g, ' ').trim();

      // Users queries
      if (normalized.startsWith('SELECT id FROM users WHERE email = $1')) {
        const match = users.filter((u) => u.email === params[0]).map((u) => ({ id: u.id }));
        return { rows: match, rowCount: match.length };
      }

      if (normalized.startsWith('INSERT INTO users')) {
        const [name, email, password_hash] = params;
        if (users.some((u) => u.email === email)) {
          const err = new Error('duplicate key');
          err.code = '23505';
          throw err;
        }
        const user = { id: nextUserId++, name, email, password_hash, created_at: new Date().toISOString() };
        users.push(user);
        return { rows: [user], rowCount: 1 };
      }

      if (normalized.startsWith('SELECT id, name, email, password_hash')) {
        const match = users.filter((u) => u.email === params[0]);
        return { rows: match, rowCount: match.length };
      }

      if (normalized.startsWith('SELECT id, name, email, created_at FROM users WHERE id = $1')) {
        const match = users.filter((u) => u.id === params[0]);
        return { rows: match, rowCount: match.length };
      }

      // Readings count query
      if (normalized.startsWith('SELECT COUNT(*)::int AS total FROM readings')) {
        const userId = params[0];
        const hasDate = normalized.includes('AND reading_date = $2');
        const filtered = readings.filter(
          (r) => r.user_id === userId && (!hasDate || r.reading_date === params[1])
        );
        return { rows: [{ total: filtered.length }], rowCount: 1 };
      }

      // Readings list query
      if (normalized.includes('FROM readings') && normalized.includes('LIMIT $')) {
        const userId = params[0];
        const hasDate = normalized.includes('AND reading_date = $2');
        const dateFilter = hasDate ? params[1] : null;
        const limit = hasDate ? params[2] : params[1];
        const offset = hasDate ? params[3] : params[2];

        const filtered = readings
          .filter((r) => r.user_id === userId && (!hasDate || r.reading_date === dateFilter))
          .sort((a, b) => {
            if (a.reading_date !== b.reading_date) {
              return b.reading_date.localeCompare(a.reading_date);
            }
            return SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot];
          })
          .slice(offset, offset + limit);
        return { rows: filtered, rowCount: filtered.length };
      }

      // Check existing readings for user+date (POST)
      if (normalized === 'SELECT id, slot FROM readings WHERE user_id = $1 AND reading_date = $2') {
        const match = readings.filter((r) => r.user_id === params[0] && r.reading_date === params[1]);
        return { rows: match, rowCount: match.length };
      }

      // Check existing readings excluding id (PUT)
      if (normalized.includes('WHERE user_id = $1 AND reading_date = $2 AND id <> $3')) {
        const match = readings.filter(
          (r) => r.user_id === params[0] && r.reading_date === params[1] && r.id !== params[2]
        );
        return { rows: match, rowCount: match.length };
      }

      // Insert reading
      if (normalized.startsWith('INSERT INTO readings')) {
        const [user_id, reading_date, slot, value] = params;
        const now = new Date().toISOString();
        const row = { id: nextReadingId++, user_id, reading_date, slot, value, created_at: now, updated_at: now };
        readings.push(row);
        return { rows: [row], rowCount: 1 };
      }

      // Select single reading by id + user_id (PUT check)
      if (normalized.startsWith('SELECT id, reading_date, slot, value FROM readings WHERE id = $1 AND user_id = $2')) {
        const match = readings.filter((r) => r.id === params[0] && r.user_id === params[1]);
        return { rows: match, rowCount: match.length };
      }

      // Update reading
      if (normalized.startsWith('UPDATE readings')) {
        const [reading_date, slot, value, id, user_id] = params;
        const target = readings.find((r) => r.id === id && r.user_id === user_id);
        if (!target) return { rows: [], rowCount: 0 };
        target.reading_date = reading_date;
        target.slot = slot;
        target.value = value;
        target.updated_at = new Date().toISOString();
        return { rows: [target], rowCount: 1 };
      }

      // Delete reading
      if (normalized.startsWith('DELETE FROM readings')) {
        const [id, user_id] = params;
        const idx = readings.findIndex((r) => r.id === id && r.user_id === user_id);
        if (idx === -1) return { rows: [], rowCount: 0 };
        readings.splice(idx, 1);
        return { rows: [{ id }], rowCount: 1 };
      }

      // Reports range query
      if (normalized.includes('reading_date BETWEEN $2 AND $3')) {
        const [userId, start, end] = params;
        const match = readings
          .filter((r) => r.user_id === userId && r.reading_date >= start && r.reading_date <= end)
          .sort((a, b) => a.reading_date.localeCompare(b.reading_date));
        return { rows: match, rowCount: match.length };
      }

      throw new Error(`Unhandled query in fake DB: ${normalized}`);
    },
  };
}

function setup() {
  const db = createFakeDb();
  const app = createApp({ db, getToday: () => '2026-10-15' });
  return { app, db };
}

async function registerUser(app, name, email, password = 'Password123!') {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name, email, password });
  assert.equal(res.status, 201);
  return res.body;
}

test('register hashes password with bcrypt and login works', async () => {
  const { app, db } = setup();

  const reg = await registerUser(app, 'Asha', 'asha@example.com', 'MySecret9');
  assert.ok(reg.token);
  assert.equal(reg.user.email, 'asha@example.com');
  assert.notEqual(db.users[0].password_hash, 'MySecret9');
  assert.match(db.users[0].password_hash, /^\$2[aby]\$/);

  const badLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'asha@example.com', password: 'wrong' });
  assert.equal(badLogin.status, 401);

  const goodLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'asha@example.com', password: 'MySecret9' });
  assert.equal(goodLogin.status, 200);
  assert.ok(goodLogin.body.token);
});

test('protected routes require authentication', async () => {
  const { app } = setup();
  const res = await request(app).get('/api/readings');
  assert.equal(res.status, 401);
});

test('readings CRUD enforces validation rules, slot uniqueness, and max 4 per day', async () => {
  const { app } = setup();
  const { token } = await registerUser(app, 'Asha', 'asha@example.com');
  const auth = { Authorization: `Bearer ${token}` };

  // Missing value
  const missingVal = await request(app)
    .post('/api/readings')
    .set(auth)
    .send({ date: '2026-10-15', slot: 'after_lunch', value: '' });
  assert.equal(missingVal.status, 400);
  assert.equal(missingVal.body.error, 'Please enter a glucose value.');

  // Out of range
  const outOfRange = await request(app)
    .post('/api/readings')
    .set(auth)
    .send({ date: '2026-10-15', slot: 'after_lunch', value: 750 });
  assert.equal(outOfRange.status, 400);
  assert.equal(outOfRange.body.error, 'Value must be between 40 and 600 mgdl.');

  // Future date
  const futureDate = await request(app)
    .post('/api/readings')
    .set(auth)
    .send({ date: '2026-10-16', slot: 'morning_fasting', value: 95 });
  assert.equal(futureDate.status, 400);
  assert.equal(futureDate.body.error, 'Date cannot be in the future.');

  // Add valid readings
  const r1 = await request(app)
    .post('/api/readings')
    .set(auth)
    .send({ date: '2026-10-15', slot: 'morning_fasting', value: 95 });
  assert.equal(r1.status, 201);

  const r2 = await request(app)
    .post('/api/readings')
    .set(auth)
    .send({ date: '2026-10-15', slot: 'after_lunch', value: 145 });
  assert.equal(r2.status, 201);

  // Duplicate slot for same date
  const dup = await request(app)
    .post('/api/readings')
    .set(auth)
    .send({ date: '2026-10-15', slot: 'after_lunch', value: 150 });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.error, 'You already have an After lunch reading for this date.');

  // Fill remaining 2 slots
  await request(app).post('/api/readings').set(auth).send({ date: '2026-10-15', slot: 'after_breakfast', value: 130 });
  await request(app).post('/api/readings').set(auth).send({ date: '2026-10-15', slot: 'after_dinner', value: 120 });

  // 5th reading on same day rejected
  const fifth = await request(app)
    .post('/api/readings')
    .set(auth)
    .send({ date: '2026-10-15', slot: 'after_lunch', value: 110 });
  assert.equal(fifth.status, 409);
  assert.equal(fifth.body.error, 'You can add only 4 readings per day.');

  // Edit own reading succeeds (keeps slot and date)
  const edited = await request(app)
    .put(`/api/readings/${r2.body.reading.id}`)
    .set(auth)
    .send({ date: '2026-10-15', slot: 'after_lunch', value: 138 });
  assert.equal(edited.status, 200);
  assert.equal(edited.body.reading.value, 138);

  // Delete reading succeeds
  const deleted = await request(app)
    .delete(`/api/readings/${r1.body.reading.id}`)
    .set(auth);
  assert.equal(deleted.status, 200);
});

test('users can only see, edit, and delete their own readings', async () => {
  const { app } = setup();
  const userA = await registerUser(app, 'User A', 'a@example.com');
  const userB = await registerUser(app, 'User B', 'b@example.com');

  const created = await request(app)
    .post('/api/readings')
    .set({ Authorization: `Bearer ${userA.token}` })
    .send({ date: '2026-10-15', slot: 'morning_fasting', value: 100 });
  const readingId = created.body.reading.id;

  const listB = await request(app)
    .get('/api/readings')
    .set({ Authorization: `Bearer ${userB.token}` });
  assert.equal(listB.status, 200);
  assert.equal(listB.body.readings.length, 0);

  const editB = await request(app)
    .put(`/api/readings/${readingId}`)
    .set({ Authorization: `Bearer ${userB.token}` })
    .send({ date: '2026-10-15', slot: 'morning_fasting', value: 200 });
  assert.equal(editB.status, 404);

  const deleteB = await request(app)
    .delete(`/api/readings/${readingId}`)
    .set({ Authorization: `Bearer ${userB.token}` });
  assert.equal(deleteB.status, 404);
});

test('reports calculate daily, month-to-date, and previous month stats accurately', async () => {
  const { app } = setup();
  const { token } = await registerUser(app, 'Asha', 'asha@example.com');
  const auth = { Authorization: `Bearer ${token}` };

  // Selected date: 2026-10-15
  await request(app).post('/api/readings').set(auth).send({ date: '2026-10-15', slot: 'morning_fasting', value: 100 });
  await request(app).post('/api/readings').set(auth).send({ date: '2026-10-15', slot: 'after_lunch', value: 145 });
  await request(app).post('/api/readings').set(auth).send({ date: '2026-10-15', slot: 'after_dinner', value: 130 });

  // Earlier in October (part of month-to-date)
  await request(app).post('/api/readings').set(auth).send({ date: '2026-10-02', slot: 'morning_fasting', value: 90 });

  // Previous month (September)
  await request(app).post('/api/readings').set(auth).send({ date: '2026-09-10', slot: 'morning_fasting', value: 85 });
  await request(app).post('/api/readings').set(auth).send({ date: '2026-09-25', slot: 'after_breakfast', value: 162 });

  const res = await request(app).get('/api/reports?date=2026-10-15').set(auth);
  assert.equal(res.status, 200);

  // Daily: 100, 145, 130 => avg 125
  assert.equal(res.body.daily.label, '15 Oct 2026');
  assert.equal(res.body.daily.count, 3);
  assert.equal(res.body.daily.highest, 145);
  assert.equal(res.body.daily.lowest, 100);
  assert.equal(res.body.daily.average, 125);
  assert.equal(res.body.daily.readings.length, 3);

  // MTD: 90, 100, 145, 130 => avg 116.3
  assert.equal(res.body.monthToDate.label, '1 Oct – 15 Oct 2026');
  assert.equal(res.body.monthToDate.count, 4);
  assert.equal(res.body.monthToDate.highest, 145);
  assert.equal(res.body.monthToDate.lowest, 90);
  assert.equal(res.body.monthToDate.average, 116.3);

  // Monthly (Sept): 85, 162 => avg 123.5
  assert.equal(res.body.monthly.label, '1 Sep – 30 Sep 2026');
  assert.equal(res.body.monthly.count, 2);
  assert.equal(res.body.monthly.highest, 162);
  assert.equal(res.body.monthly.lowest, 85);
  assert.equal(res.body.monthly.average, 123.5);

  // Empty date
  const emptyRes = await request(app).get('/api/reports?date=2025-05-10').set(auth);
  assert.equal(emptyRes.status, 200);
  assert.equal(emptyRes.body.daily.count, 0);
  assert.equal(emptyRes.body.daily.average, null);
  assert.equal(emptyRes.body.monthly.count, 0);
});

test('GET /api/readings supports pagination (page & limit)', async () => {
  const { app } = setup();
  const { token } = await registerUser(app, 'Asha', 'asha@example.com');
  const auth = { Authorization: `Bearer ${token}` };

  for (let day = 1; day <= 5; day += 1) {
    await request(app)
      .post('/api/readings')
      .set(auth)
      .send({ date: `2026-10-0${day}`, slot: 'morning_fasting', value: 90 + day });
  }

  const page1 = await request(app).get('/api/readings?page=1&limit=2').set(auth);
  assert.equal(page1.status, 200);
  assert.equal(page1.body.readings.length, 2);
  assert.deepEqual(page1.body.pagination, {
    page: 1,
    limit: 2,
    total: 5,
    totalPages: 3,
  });
});
