import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { SLOTS, SLOT_MAP, getGlucoseCategory } from '../utils/constants';
import { formatDisplayDate, getTodayString } from '../utils/dates';
import { useNotification } from '../context/NotificationContext';
import ReadingForm from '../components/ReadingForm';
import ReadingsTable from '../components/ReadingsTable';

const DEFAULT_PAGE_LIMIT = 10;

export default function DashboardPage() {
  const todayStr = getTodayString();
  const formWrapRef = useRef(null);
  const { notify } = useNotification();

  const [todayReadings, setTodayReadings] = useState([]);
  const [readings, setReadings] = useState([]);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_LIMIT);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: DEFAULT_PAGE_LIMIT,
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

  const loadData = useCallback(async (
    targetPage = page,
    targetFilterDate = filterDate,
    targetLimit = pageSize
  ) => {
    setLoading(true);
    setError('');
    try {
      const [listRes, todayRes] = await Promise.all([
        api.getReadings({
          page: targetPage,
          limit: targetLimit,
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
  }, [page, filterDate, pageSize, todayStr]);

  useEffect(() => {
    loadData(page, filterDate, pageSize);
  }, [loadData, page, filterDate, pageSize]);

  const todayBySlot = Object.fromEntries(todayReadings.map((r) => [r.slot, r]));

  function scrollToForm() {
    if (formWrapRef.current && typeof formWrapRef.current.scrollIntoView === 'function') {
      formWrapRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  async function handleSaveReading(payload) {
    setSubmitting(true);
    try {
      const slotLabel = SLOT_MAP[payload.slot]?.label || payload.slot;
      const summary = `${slotLabel} · ${payload.value} mg/dL (${formatDisplayDate(payload.date)})`;

      if (editingReading) {
        await api.updateReading(editingReading.id, payload);
        setEditingReading(null);
        notify({
          type: 'success',
          title: 'Reading updated',
          message: summary,
        });
      } else {
        await api.createReading(payload);
        notify({
          type: 'success',
          title: 'Reading added',
          message: summary,
        });
      }
      setPage(1);
      await loadData(1, filterDate, pageSize);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteReading(id) {
    setError('');
    const target =
      readings.find((r) => r.id === id) || todayReadings.find((r) => r.id === id);

    try {
      await api.deleteReading(id);
      if (editingReading?.id === id) {
        setEditingReading(null);
      }
      notify({
        type: 'delete',
        title: 'Reading deleted',
        message: target
          ? `${target.slotLabel} · ${target.value} mg/dL (${formatDisplayDate(target.date)})`
          : 'The reading was removed from your log.',
      });
      const nextPage = readings.length === 1 && page > 1 ? page - 1 : page;
      setPage(nextPage);
      await loadData(nextPage, filterDate, pageSize);
    } catch (err) {
      const msg = err.message || 'Could not delete reading.';
      setError(msg);
      notify({
        type: 'error',
        title: 'Could not delete reading',
        message: msg,
      });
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

  function handlePageSizeChange(nextSize) {
    setPageSize(nextSize);
    setPage(1);
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Daily log</h1>
          <p className="page-subtitle">
            {todayReadings.length} of 4 readings recorded today, {formatDisplayDate(todayStr)}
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
          pageSize={pageSize}
          onPageSizeChange={handlePageSizeChange}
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
