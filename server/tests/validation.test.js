const test = require('node:test');
const assert = require('node:assert/strict');
const { validateReadingInput, validateRegisterInput } = require('../src/utils/validation');

const TODAY = '2026-10-15';

test('validateReadingInput accepts a valid reading', () => {
  const result = validateReadingInput(
    { date: '2026-10-15', slot: 'morning_fasting', value: 105 },
    TODAY
  );
  assert.equal(result.error, undefined);
  assert.deepEqual(result.data, {
    date: '2026-10-15',
    slot: 'morning_fasting',
    value: 105,
  });
});

test('validateReadingInput rejects missing glucose value', () => {
  const missing = validateReadingInput({ date: TODAY, slot: 'after_lunch' }, TODAY);
  assert.equal(missing.error, 'Please enter a glucose value.');

  const blank = validateReadingInput({ date: TODAY, slot: 'after_lunch', value: '   ' }, TODAY);
  assert.equal(blank.error, 'Please enter a glucose value.');
});

test('validateReadingInput rejects out-of-range and decimal glucose values', () => {
  const tooLow = validateReadingInput({ date: TODAY, slot: 'after_lunch', value: 39 }, TODAY);
  assert.equal(tooLow.error, 'Value must be between 40 and 600 mg/dl.');

  const tooHigh = validateReadingInput({ date: TODAY, slot: 'after_lunch', value: 601 }, TODAY);
  assert.equal(tooHigh.error, 'Value must be between 40 and 600 mg/dl.');

  const decimal = validateReadingInput({ date: TODAY, slot: 'after_lunch', value: 120.5 }, TODAY);
  assert.equal(decimal.error, 'Value must be between 40 and 600 mg/dl.');

  const nonNumeric = validateReadingInput({ date: TODAY, slot: 'after_lunch', value: 'abc' }, TODAY);
  assert.equal(nonNumeric.error, 'Value must be between 40 and 600 mg/dl.');
});

test('validateReadingInput accepts boundary values 40 and 600', () => {
  assert.equal(
    validateReadingInput({ date: TODAY, slot: 'morning_fasting', value: 40 }, TODAY).data.value,
    40
  );
  assert.equal(
    validateReadingInput({ date: TODAY, slot: 'after_dinner', value: '600' }, TODAY).data.value,
    600
  );
});

test('validateReadingInput rejects future dates', () => {
  const result = validateReadingInput(
    { date: '2026-10-16', slot: 'morning_fasting', value: 98 },
    TODAY
  );
  assert.equal(result.error, 'Date cannot be in the future.');
});

test('validateReadingInput rejects invalid slots', () => {
  const result = validateReadingInput({ date: TODAY, slot: 'midnight', value: 100 }, TODAY);
  assert.equal(result.error, 'Please select a valid time slot.');
});

test('validateRegisterInput validates required fields', () => {
  assert.equal(validateRegisterInput({ email: 'a@b.com', password: 'password123' }).error, 'Please enter your name.');
  assert.equal(validateRegisterInput({ name: 'Ada', email: 'bad', password: 'password123' }).error, 'Please enter a valid email address.');
  assert.equal(validateRegisterInput({ name: 'Ada', email: 'a@b.com', password: '123' }).error, 'Password must be at least 6 characters long.');

  const ok = validateRegisterInput({ name: '  Ada  ', email: 'ADA@EXAMPLE.COM', password: 'secret' });
  assert.deepEqual(ok.data, { name: 'Ada', email: 'ada@example.com', password: 'secret' });
});
