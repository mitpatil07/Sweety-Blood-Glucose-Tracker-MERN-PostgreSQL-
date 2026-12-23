import { formatAverage } from '../utils/dates';
import EmptyState from './EmptyState';
import { CalendarDays } from 'lucide-react';

export default function ReportCard({ title, report }) {
  return (
    <section className="card" aria-label={`${title} report`}>
      <div className="report-card-header">
        <div className="report-card-eyebrow">{title}</div>
        <div className="report-card-range">{report.label}</div>
      </div>

      {report.count === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No readings yet"
          description="There are no readings logged for this period."
        />
      ) : (
        <div className="stats-grid">
          <div className="stat-box">
            <div className="stat-label">Average</div>
            <div className="stat-value">
              {formatAverage(report.average)}
              <span className="stat-unit">mg/dL</span>
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Readings</div>
            <div className="stat-value">{report.count}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Highest</div>
            <div className="stat-value">
              {report.highest}
              <span className="stat-unit">mg/dL</span>
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Lowest</div>
            <div className="stat-value">
              {report.lowest}
              <span className="stat-unit">mg/dL</span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
