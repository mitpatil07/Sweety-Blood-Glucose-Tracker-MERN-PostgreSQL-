export const SLOTS = [
  { key: 'morning_fasting', label: 'Morning (fasting)', shortLabel: 'Morning' },
  { key: 'after_breakfast', label: 'After breakfast', shortLabel: 'Breakfast' },
  { key: 'after_lunch', label: 'After lunch', shortLabel: 'Lunch' },
  { key: 'after_dinner', label: 'After dinner', shortLabel: 'Dinner' },
];

export const SLOT_MAP = Object.fromEntries(SLOTS.map((slot) => [slot.key, slot]));

export const MIN_GLUCOSE_VALUE = 40;
export const MAX_GLUCOSE_VALUE = 600;
export const MAX_READINGS_PER_DAY = 4;

export function getGlucoseCategory(value, slot) {
  if (value < 70) {
    return { key: 'low', label: 'Low' };
  }
  const highThreshold = slot === 'morning_fasting' ? 125 : 180;
  if (value > highThreshold) {
    return { key: 'high', label: 'Elevated' };
  }
  return { key: 'normal', label: 'In range' };
}
