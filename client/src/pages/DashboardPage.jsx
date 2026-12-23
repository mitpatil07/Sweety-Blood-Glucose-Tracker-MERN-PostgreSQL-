import { useCallback, useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { SLOTS } from '../utils/constants';
import { formatDisplayDate, getTodayString } from '../utils/dates';
import ReadingForm from '../components/ReadingForm';
import ReadingsTable from '../components/ReadingsTable';

const PAGE_LIMIT = 20;

export default function DashboardPage() {
  const { user } = useAuth();
  const todayStr = getTodayString();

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

      // Default the form to the first empty slot for today if not editing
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
  }

  function handleFilterChange(nextDate) {
    setFilterDate(nextDate);
    setPage(1);
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Hello, {user?.name?.split(' ')[0] || 'there'}</h1>
          <p className="page-subtitle">
            {formatDisplayDate(todayStr)} · {todayReadings.length} of 4 readings logged today
          </p>
        </div>
      </header>

      {error ? (
        <div className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="slot-strip" aria-label="Today's reading slots">
        {SLOTS.map((slot) => {
          const reading = todayBySlot[slot.key];
          return (
            <button
              key={slot.key}
              type="button"
              className={`slot-pill${reading ? ' filled' : ''}`}
              onClick={() => handleSlotClick(slot.key)}
            >
              <span className="slot-pill-label">{slot.label}</span>
              {reading ? (
                <span className="slot-pill-value">
                  {reading.value}
                  <span className="slot-pill-unit">mg/dL</span>
                </span>
              ) : (
                <span className="slot-pill-empty">+ Add reading</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="dashboard-grid">
        <ReadingForm
          onSubmit={handleSaveReading}
          editingReading={editingReading}
          onCancelEdit={() => setEditingReading(null)}
          selectedDate={todayStr}
          preferredSlot={preferredSlot}
          submitting={submitting}
          todayStr={todayStr}
        />

        <ReadingsTable
          readings={readings}
          pagination={pagination}
          filterDate={filterDate}
          onFilterDateChange={handleFilterChange}
          onPageChange={setPage}
          onEdit={(reading) => setEditingReading(reading)}
          onDelete={handleDeleteReading}
          loading={loading}
        />
      </div>
    </div>
  );
}
