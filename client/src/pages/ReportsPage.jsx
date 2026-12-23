import { useEffect, useState } from 'react';
import { AlertCircle, ClipboardList } from 'lucide-react';
import { api } from '../api/client';
import { getGlucoseCategory } from '../utils/constants';
import { formatDisplayDate, getTodayString } from '../utils/dates';
import ReportCard from '../components/ReportCard';
import MonthlyChart from '../components/MonthlyChart';
import EmptyState from '../components/EmptyState';

export default function ReportsPage() {
  const todayStr = getTodayString();
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    api
      .getReports(selectedDate)
      .then((data) => {
        if (!cancelled) setReports(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load reports.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedDate]);

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="page-subtitle">
            Daily, month-to-date, and previous month blood glucose summaries.
          </p>
        </div>

        <div className="date-control">
          <label htmlFor="report-date">Selected date</label>
          <input
            id="report-date"
            type="date"
            className="input input-inline"
            max={todayStr}
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
          />
        </div>
      </header>

      {error ? (
        <div className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{error}</span>
        </div>
      ) : null}

      {loading ? (
        <div className="card">
          <div className="empty-state">Loading reports…</div>
        </div>
      ) : reports ? (
        <>
          <div className="reports-grid">
            <ReportCard title="Daily" report={reports.daily} />
            <ReportCard title="Month-to-date" report={reports.monthToDate} />
            <ReportCard title="Monthly (Previous Month)" report={reports.monthly} />
          </div>

          <div className="reports-detail-grid">
            <section className="card" aria-label="Daily readings breakdown">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Daily Readings</h2>
                  <p className="card-subtitle">{formatDisplayDate(selectedDate)}</p>
                </div>
              </div>

              {reports.daily.readings.length === 0 ? (
                <EmptyState
                  icon={ClipboardList}
                  title="No readings on this day"
                  description="Choose another date or log a reading from the Readings page."
                />
              ) : (
                <ul className="daily-list">
                  {reports.daily.readings.map((reading) => {
                    const category = getGlucoseCategory(reading.value, reading.slot);
                    return (
                      <li key={reading.id} className="daily-list-item">
                        <span className="daily-list-slot">{reading.slotLabel}</span>
                        <span className="daily-list-right">
                          <span className="value-cell">
                            {reading.value}
                            <span className="value-unit">mg/dL</span>
                          </span>
                          <span className={`badge badge-${category.key}`}>{category.label}</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <MonthlyChart
              monthToDate={reports.monthToDate}
              monthly={reports.monthly}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}
