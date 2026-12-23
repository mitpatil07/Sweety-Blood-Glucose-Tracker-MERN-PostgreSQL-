import { formatAverage } from '../utils/dates';
import EmptyState from './EmptyState';

export default function ReportCard({ title, report }) {
  return (
    <section className="report-pane" aria-label={`${title} report`}>
      <div className="report-card-eyebrow">{title}</div>
      <div className="report-card-range">{report.label}</div>

      {report.count === 0 ? (
        <EmptyState
          title="No readings yet"
          description="Nothing logged for this date range."
        />
      ) : (
        <>
          <div className="report-primary-metric">
            <div className="report-primary-label">Average</div>
            <div className="report-primary-value">
              {formatAverage(report.average)}
              <span className="report-primary-unit">mg/dL</span>
            </div>
          </div>

          <div className="report-meta-row">
            <div>
              <div className="report-meta-label">Highest</div>
              <div className="report-meta-value">{report.highest}</div>
            </div>
            <div>
              <div className="report-meta-label">Lowest</div>
              <div className="report-meta-value">{report.lowest}</div>
            </div>
            <div>
              <div className="report-meta-label">Readings</div>
              <div className="report-meta-value">{report.count}</div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
