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
import { TrendingUp } from 'lucide-react';
import { formatShortDate } from '../utils/dates';
import EmptyState from './EmptyState';

function ChartTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;

  return (
    <div
      style={{
        background: '#fff',
        border: '1px solid #dfe7e3',
        borderRadius: 10,
        padding: '0.65rem 0.85rem',
        boxShadow: '0 6px 18px rgba(16, 36, 30, 0.08)',
        fontSize: '0.84rem',
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: '0.3rem', color: '#16221e' }}>
        {formatShortDate(point.date)}
      </div>
      <div style={{ color: '#0f766e', fontWeight: 600 }}>
        Average: {Number(point.average).toFixed(1)} mg/dL
      </div>
      <div style={{ color: '#52665f', marginTop: '0.2rem' }}>
        Range: {point.lowest} – {point.highest} mg/dL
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
          icon={TrendingUp}
          title="No trend data yet"
          description="Log readings in this period to see your daily average trend."
        />
      ) : (
        <div className="chart-container">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5ece9" />
              <XAxis
                dataKey="date"
                tickFormatter={formatShortDate}
                tick={{ fontSize: 12, fill: '#52665f' }}
                axisLine={{ stroke: '#dfe7e3' }}
                tickLine={false}
              />
              <YAxis
                domain={['auto', 'auto']}
                tick={{ fontSize: 12, fill: '#52665f' }}
                axisLine={false}
                tickLine={false}
                unit=" "
              />
              <Tooltip content={<ChartTooltip />} />
              <ReferenceLine
                y={140}
                stroke="#94a3b8"
                strokeDasharray="4 4"
                label={{ value: '140', position: 'insideTopRight', fill: '#6e827b', fontSize: 11 }}
              />
              <Line
                type="monotone"
                dataKey="average"
                name="Daily avg"
                stroke="#0f766e"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: '#0f766e', strokeWidth: 0 }}
                activeDot={{ r: 6, fill: '#14b8a6', stroke: '#fff', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
