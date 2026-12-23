import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { SLOTS, getGlucoseCategory } from '../utils/constants';
import { formatDisplayDate, getTodayString } from '../utils/dates';
import ReadingForm from '../components/ReadingForm';
import ReadingsTable from '../components/ReadingsTable';

const PAGE_LIMIT = 20;

export default function DashboardPage() {
  const { user } = useAuth();
  const todayStr = getTodayString();
  const formWrapRef = useRef(null);

  const [todayReadings, setTodayReadings] = useState([]);
  const [readings, setReadings] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_LIMIT,
    total: 0,
    totalPages: 1,
  });
  const [page, setPage] = useState(1);
  const [filterDate, setFilterDate] = useState('');
  const [editingReading, setEditingReading] = useState(null);
  const [preferredSlot, setPreferredSlot] = useState(SLOTS[0].key);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async (targetPage = page, targetFilterDate = filterDate) => {
    setLoading(true);
    setError('');
    try {
      const [listRes, todayRes] = await Promise.all([
        api.getReadings({
          page: targetPage,
          limit: PAGE_LIMIT,
          date: targetFilterDate || undefined,
        }),
        api.getReadings({ page: 1, limit: 4, date: todayStr }),
      ]);
      setReadings(listRes.readings);
      setPagination(listRes.pagination);
      setTodayReadings(todayRes.readings);

      const filledKeys = new Set(todayRes.readings.map((r) => r.slot));
      const firstEmpty = SLOTS.find((s) => !filledKeys.has(s.key));
      if (firstEmpty) {
        setPreferredSlot(firstEmpty.key);
      }
    } catch (err) {
      setError(err.message || 'Could not load readings.');
    } finally {
      setLoading(false);
    }
  }, [page, filterDate, todayStr]);

  useEffect(() => {
    loadData(page, filterDate);
  }, [loadData, page, filterDate]);

  const todayBySlot = Object.fromEntries(todayReadings.map((r) => [r.slot, r]));

  function scrollToForm() {
    if (formWrapRef.current && typeof formWrapRef.current.scrollIntoView === 'function') {
      formWrapRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  async function handleSaveReading(payload) {
    setSubmitting(true);
    try {
      if (editingReading) {
        await api.updateReading(editingReading.id, payload);
        setEditingReading(null);
      } else {
        await api.createReading(payload);
      }
      setPage(1);
      await loadData(1, filterDate);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteReading(id) {
    setError('');
    try {
      await api.deleteReading(id);
      if (editingReading?.id === id) {
        setEditingReading(null);
      }
      const nextPage = readings.length === 1 && page > 1 ? page - 1 : page;
      setPage(nextPage);
      await loadData(nextPage, filterDate);
    } catch (err) {
      setError(err.message || 'Could not delete reading.');
    }
  }

  function handleSlotClick(slotKey) {
    const existing = todayBySlot[slotKey];
    if (existing) {
      setEditingReading(existing);
    } else {
      setEditingReading(null);
      setPreferredSlot(slotKey);
    }
    scrollToForm();
  }

  function handleEditReading(reading) {
    setEditingReading(reading);
    scrollToForm();
  }

  function handleFilterChange(nextDate) {
    setFilterDate(nextDate);
    setPage(1);
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Daily log</h1>
          <p className="page-subtitle">
            {formatDisplayDate(todayStr)} · {user?.name?.split(' ')[0]} · {todayReadings.length} of 4 recorded today
          </p>
        </div>
      </header>

      {error ? (
        <div className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>
          <span>{error}</span>
        </div>
      ) : null}

      <div className="slot-strip" aria-label="Today's reading slots">
        {SLOTS.map((slot) => {
          const reading = todayBySlot[slot.key];
          const category = reading ? getGlucoseCategory(reading.value, reading.slot) : null;
          return (
            <button
              key={slot.key}
              type="button"
              className="slot-pill"
              onClick={() => handleSlotClick(slot.key)}
            >
              <span className="slot-pill-top">
                <span className="slot-pill-label">{slot.label}</span>
                <span
                  className={`slot-status-dot${category ? ` ${category.key}` : ''}`}
                  aria-hidden="true"
                />
              </span>
              {reading ? (
                <span className="slot-pill-value">
                  {reading.value}
                  <span className="slot-pill-unit">mg/dL</span>
                </span>
              ) : (
                <span className="slot-pill-empty">Not logged</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="dashboard-grid">
        <div ref={formWrapRef}>
          <ReadingForm
            onSubmit={handleSaveReading}
            editingReading={editingReading}
            onCancelEdit={() => setEditingReading(null)}
            selectedDate={todayStr}
            preferredSlot={preferredSlot}
            submitting={submitting}
            todayStr={todayStr}
          />
        </div>

        <ReadingsTable
          readings={readings}
          pagination={pagination}
          filterDate={filterDate}
          onFilterDateChange={handleFilterChange}
          onPageChange={setPage}
          onEdit={handleEditReading}
          onDelete={handleDeleteReading}
          loading={loading}
        />
      </div>
    </div>
  );
}
