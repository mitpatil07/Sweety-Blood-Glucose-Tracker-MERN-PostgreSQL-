import { useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatShortDate } from '../utils/dates';
import EmptyState from './EmptyState';

function ChartTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;

  return (
    <div
      style={{
        background: '#fff',
        border: '1px solid #dfe7ea',
        borderRadius: 10,
        padding: '0.65rem 0.85rem',
        fontSize: '0.82rem',
        boxShadow: '0 10px 24px -10px rgba(15, 37, 46, 0.18)',
      }}
    >
      <div style={{ fontWeight: 600, marginBottom: '0.25rem', color: '#12262e' }}>
        {formatShortDate(point.date)}
      </div>
      <div style={{ color: '#0f6e78', fontWeight: 600, fontFamily: 'inherit' }}>
        {Number(point.average).toFixed(1)} mg/dL avg
      </div>
      <div style={{ color: '#5f7178', marginTop: '0.15rem' }}>
        Range {point.lowest}–{point.highest} mg/dL
      </div>
    </div>
  );
}

export default function MonthlyChart({ monthToDate, monthly }) {
  const [period, setPeriod] = useState('mtd');
  const activeReport = period === 'mtd' ? monthToDate : monthly;
  const series = activeReport?.series || [];

  return (
    <section className="card" aria-label="Glucose trend chart">
      <div className="card-header">
        <div>
          <h2 className="card-title">Daily average trend</h2>
          <p className="card-subtitle">{activeReport?.label}, in mg/dL</p>
        </div>

        <div className="chart-toggle" role="tablist" aria-label="Chart period">
          <button
            type="button"
            role="tab"
            aria-selected={period === 'mtd'}
            className={`chart-toggle-btn${period === 'mtd' ? ' active' : ''}`}
            onClick={() => setPeriod('mtd')}
          >
            Month-to-date
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={period === 'prev'}
            className={`chart-toggle-btn${period === 'prev' ? ' active' : ''}`}
            onClick={() => setPeriod('prev')}
          >
            Previous month
          </button>
        </div>
      </div>

      {series.length === 0 ? (
        <EmptyState
          title="No trend data yet"
          description="Log readings in this period to see your daily average trend."
        />
      ) : (
        <div className="chart-container">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="2 3" stroke="#e6ecee" />
              <XAxis
                dataKey="date"
                tickFormatter={formatShortDate}
                tick={{ fontSize: 11, fill: '#5f7178' }}
                axisLine={{ stroke: '#dbe3e6' }}
                tickLine={false}
              />
              <YAxis
                domain={['auto', 'auto']}
                tick={{ fontSize: 11, fill: '#5f7178' }}
                axisLine={false}
                tickLine={false}
                unit=" "
              />
              <Tooltip content={<ChartTooltip />} />
              <Line
                type="monotone"
                dataKey="average"
                name="Daily avg"
                stroke="#0f6e78"
                strokeWidth={2}
                dot={{ r: 3, fill: '#0f6e78', strokeWidth: 0 }}
                activeDot={{ r: 5, fill: '#12262e', stroke: '#fff', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
