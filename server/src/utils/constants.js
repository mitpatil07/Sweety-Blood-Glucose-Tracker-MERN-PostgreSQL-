const SLOTS = [
  { key: 'morning_fasting', label: 'Morning (fasting)', order: 1 },
  { key: 'after_breakfast', label: 'After breakfast', order: 2 },
  { key: 'after_lunch', label: 'After lunch', order: 3 },
  { key: 'after_dinner', label: 'After dinner', order: 4 },
];

const SLOT_MAP = Object.fromEntries(SLOTS.map((slot) => [slot.key, slot]));
const SLOT_KEYS = SLOTS.map((slot) => slot.key);

const MIN_GLUCOSE_VALUE = 40;
const MAX_GLUCOSE_VALUE = 600;
const MAX_READINGS_PER_DAY = 4;

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

module.exports = {
  SLOTS,
  SLOT_MAP,
  SLOT_KEYS,
  MIN_GLUCOSE_VALUE,
  MAX_GLUCOSE_VALUE,
  MAX_READINGS_PER_DAY,
  DEFAULT_PAGE,
  DEFAULT_LIMIT,
  MAX_LIMIT,
};
