import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Plus, Save, X } from 'lucide-react';
import {
  SLOTS,
  MIN_GLUCOSE_VALUE,
  MAX_GLUCOSE_VALUE,
} from '../utils/constants';
import { getTodayString } from '../utils/dates';

export function validateReadingForm({ date, slot, value }, todayStr = getTodayString()) {
  if (!date) {
    return 'Please select a date.';
  }
  if (date > todayStr) {
    return 'Date cannot be in the future.';
  }
  if (!slot) {
    return 'Please select a time slot.';
  }
  const trimmed = String(value ?? '').trim();
  if (trimmed === '') {
    return 'Please enter a glucose value.';
  }
  if (!/^-?\d+$/.test(trimmed)) {
    return 'Value must be between 40 and 600 mgdl.';
  }
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < MIN_GLUCOSE_VALUE || num > MAX_GLUCOSE_VALUE) {
    return 'Value must be between 40 and 600 mgdl.';
  }
  return null;
}

export default function ReadingForm({
  onSubmit,
  editingReading = null,
  onCancelEdit,
  selectedDate,
  preferredSlot,
  submitting = false,
  todayStr = getTodayString(),
}) {
  const [date, setDate] = useState(selectedDate || todayStr);
  const [slot, setSlot] = useState(preferredSlot || SLOTS[0].key);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (editingReading) {
      setDate(editingReading.date);
      setSlot(editingReading.slot);
      setValue(String(editingReading.value));
      setError('');
      setSuccess('');
    } else {
      if (selectedDate) setDate(selectedDate);
      if (preferredSlot) setSlot(preferredSlot);
      setValue('');
      setError('');
    }
  }, [editingReading, selectedDate, preferredSlot]);

  async function handleSubmit(event) {
    event.preventDefault();
    setSuccess('');

    const validationError = validateReadingForm({ date, slot, value }, todayStr);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    try {
      await onSubmit({
        date,
        slot,
        value: Number(String(value).trim()),
      });
      setValue('');
      setSuccess(editingReading ? 'Reading updated.' : 'Reading saved.');
    } catch (err) {
      setError(err.message || 'Could not save reading. Please try again.');
    }
  }

  const isEditing = Boolean(editingReading);

  return (
    <section className="card" aria-label={isEditing ? 'Edit reading' : 'Add reading'}>
      <div className="card-header">
        <div>
          <h2 className="card-title">{isEditing ? 'Edit Reading' : 'Log a Reading'}</h2>
          <p className="card-subtitle">
            {isEditing
              ? 'Update the date, time slot, or glucose value.'
              : 'Record up to 4 readings per day (mg/dL).'}
          </p>
        </div>
        {isEditing ? (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onCancelEdit}
            aria-label="Cancel editing"
          >
            <X size={15} />
            Cancel
          </button>
        ) : null}
      </div>

      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        {error ? (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        ) : null}

        {success ? (
          <div className="alert alert-success" role="status">
            <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{success}</span>
          </div>
        ) : null}

        <div className="field">
          <label className="field-label" htmlFor="reading-date">
            Date
          </label>
          <input
            id="reading-date"
            type="date"
            className="input"
            max={todayStr}
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setError('');
              setSuccess('');
            }}
          />
        </div>

        <div className="field">
          <label className="field-label" htmlFor="reading-slot">
            Time slot
          </label>
          <select
            id="reading-slot"
            className="select"
            value={slot}
            onChange={(e) => {
              setSlot(e.target.value);
              setError('');
              setSuccess('');
            }}
          >
            {SLOTS.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="reading-value">
            Glucose value
          </label>
          <div className="input-with-unit">
            <input
              id="reading-value"
              type="text"
              inputMode="numeric"
              className="input"
              placeholder="e.g. 110"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError('');
                setSuccess('');
              }}
            />
            <span className="input-unit">mg/dL</span>
          </div>
          <span className="field-hint">Whole number between 40 and 600.</span>
        </div>

        <div className="form-actions">
          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={submitting}
          >
            {isEditing ? <Save size={16} /> : <Plus size={16} />}
            {submitting
              ? 'Saving…'
              : isEditing
                ? 'Save changes'
                : 'Add reading'}
          </button>
        </div>
      </form>
    </section>
  );
}
