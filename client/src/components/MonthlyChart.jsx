import { useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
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
        border: '1px solid #e5e2da',
        borderRadius: 8,
        padding: '0.6rem 0.8rem',
        fontSize: '0.82rem',
      }}
    >
      <div style={{ fontWeight: 600, marginBottom: '0.25rem', color: '#1c1917' }}>
        {formatShortDate(point.date)}
      </div>
      <div style={{ color: '#c2410c', fontWeight: 600, fontFamily: 'IBM Plex Mono, monospace' }}>
        {Number(point.average).toFixed(1)} mg/dL avg
      </div>
      <div style={{ color: '#78716c', marginTop: '0.15rem' }}>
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
          <h2 className="card-title">Monthly Trend</h2>
          <p className="card-subtitle">Daily average glucose ({activeReport?.label})</p>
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
              <CartesianGrid strokeDasharray="2 3" stroke="#e9e6de" />
              <XAxis
                dataKey="date"
                tickFormatter={formatShortDate}
                tick={{ fontSize: 11, fill: '#78716c' }}
                axisLine={{ stroke: '#e5e2da' }}
                tickLine={false}
              />
              <YAxis
                domain={['auto', 'auto']}
                tick={{ fontSize: 11, fill: '#78716c' }}
                axisLine={false}
                tickLine={false}
                unit=" "
              />
              <Tooltip content={<ChartTooltip />} />
              <ReferenceLine
                y={140}
                stroke="#a8a29e"
                strokeDasharray="4 4"
                label={{ value: '140', position: 'insideTopRight', fill: '#78716c', fontSize: 11 }}
              />
              <Line
                type="monotone"
                dataKey="average"
                name="Daily avg"
                stroke="#c2410c"
                strokeWidth={2}
                dot={{ r: 3, fill: '#c2410c', strokeWidth: 0 }}
                activeDot={{ r: 5, fill: '#1c1917', stroke: '#fff', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
