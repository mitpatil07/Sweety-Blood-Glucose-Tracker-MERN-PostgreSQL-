const {
  SLOT_KEYS,
  MIN_GLUCOSE_VALUE,
  MAX_GLUCOSE_VALUE,
} = require('./constants');
const { isValidDateString, isFutureDate, getTodayString } = require('./dates');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateRegisterInput(body = {}) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!name) {
    return { error: 'Please enter your name.' };
  }
  if (name.length > 100) {
    return { error: 'Name must be 100 characters or fewer.' };
  }
  if (!email || !EMAIL_REGEX.test(email)) {
    return { error: 'Please enter a valid email address.' };
  }
  if (password.length < 6) {
    return { error: 'Password must be at least 6 characters long.' };
  }

  return { data: { name, email, password } };
}

function validateLoginInput(body = {}) {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email || !EMAIL_REGEX.test(email)) {
    return { error: 'Please enter a valid email address.' };
  }
  if (!password) {
    return { error: 'Please enter your password.' };
  }

  return { data: { email, password } };
}

function validateReadingInput(body = {}, todayStr = getTodayString()) {
  const readingDate = typeof body.date === 'string' ? body.date.trim() : '';
  const slot = typeof body.slot === 'string' ? body.slot.trim() : '';
  const rawValue = body.value;

  if (!readingDate) {
    return { error: 'Please select a date.' };
  }
  if (!isValidDateString(readingDate)) {
    return { error: 'Please enter a valid date (YYYY-MM-DD).' };
  }
  if (isFutureDate(readingDate, todayStr)) {
    return { error: 'Date cannot be in the future.' };
  }

  if (!slot || !SLOT_KEYS.includes(slot)) {
    return { error: 'Please select a valid time slot.' };
  }

  if (
    rawValue === undefined ||
    rawValue === null ||
    (typeof rawValue === 'string' && rawValue.trim() === '')
  ) {
    return { error: 'Please enter a glucose value.' };
  }

  const valueStr = String(rawValue).trim();
  if (!/^-?\d+$/.test(valueStr)) {
    return { error: 'Value must be between 40 and 600 mg/dl.' };
  }

  const value = Number(valueStr);
  if (!Number.isInteger(value) || value < MIN_GLUCOSE_VALUE || value > MAX_GLUCOSE_VALUE) {
    return { error: 'Value must be between 40 and 600 mg/dl.' };
  }

  return { data: { date: readingDate, slot, value } };
}

module.exports = {
  validateRegisterInput,
  validateLoginInput,
  validateReadingInput,
};
