const { test: nodeTest, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { Pool } = require('pg');

// Loads .env and makes DATE columns come back as strings, as in the app
require('../src/config/env');
require('../src/db/pool');
const fs = require('node:fs');
const path = require('node:path');
const createApp = require('../src/app');

const url = process.env.TEST_DATABASE_URL;
const db = url ? new Pool({ connectionString: url }) : null;
const skip = url ? false : 'set TEST_DATABASE_URL to run the API tests';
const test = (name, fn) => nodeTest(name, { skip }, fn);

before(async () => {
  if (!db) return;
  await db.query(fs.readFileSync(path.join(__dirname, '../src/db/schema.sql'), 'utf8'));
});

beforeEach(async () => {
  if (db) await db.query('TRUNCATE users, readings RESTART IDENTITY CASCADE');
});

after(async () => {
  if (db) await db.end();
});

function setup() {
  return { app: createApp({ db, getToday: () => '2026-10-15' }), db };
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
  const { rows } = await db.query('SELECT password_hash FROM users');
  assert.notEqual(rows[0].password_hash, 'MySecret9');
  assert.match(rows[0].password_hash, /^\$2[aby]\$/);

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
  assert.equal(outOfRange.body.error, 'Value must be between 40 and 600 mg/dl.');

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

test('two simultaneous requests cannot create the same slot twice', async () => {
  const { app } = setup();
  const { token } = await registerUser(app, 'Asha', 'asha@example.com');
  const send = () =>
    request(app)
      .post('/api/readings')
      .set({ Authorization: `Bearer ${token}` })
      .send({ date: '2026-10-15', slot: 'after_lunch', value: 140 });

  const results = await Promise.all([send(), send()]);

  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
});
