import { useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Trash2, X } from 'lucide-react';
import { getGlucoseCategory } from '../utils/constants';
import { formatDisplayDate } from '../utils/dates';
import EmptyState from './EmptyState';

export default function ReadingsTable({
  readings,
  pagination,
  filterDate,
  onFilterDateChange,
  onPageChange,
  onEdit,
  onDelete,
  loading,
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  return (
    <section className="card" aria-label="Reading history">
      <div className="card-header">
        <div>
          <h2 className="card-title">Reading History</h2>
          <p className="card-subtitle">
            {pagination.total} {pagination.total === 1 ? 'reading' : 'readings'} recorded
          </p>
        </div>

        <div className="table-toolbar">
          <input
            type="date"
            aria-label="Filter readings by date"
            className="input input-inline"
            value={filterDate}
            onChange={(e) => onFilterDateChange(e.target.value)}
          />
          {filterDate ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onFilterDateChange('')}
            >
              <X size={14} />
              Clear
            </button>
          ) : null}
        </div>
      </div>

      {loading ? (
        <div className="empty-state">Loading readings…</div>
      ) : readings.length === 0 ? (
        <EmptyState
          title="No readings found"
          description={
            filterDate
              ? `You haven't logged any readings on ${formatDisplayDate(filterDate)}.`
              : 'Use the form to add your first blood glucose reading.'
          }
        />
      ) : (
        <>
          <div className="table-scroll">
            <table className="readings-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Time slot</th>
                  <th>Value</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {readings.map((reading) => {
                  const category = getGlucoseCategory(reading.value, reading.slot);
                  const isConfirming = confirmDeleteId === reading.id;

                  return (
                    <tr key={reading.id}>
                      <td>{formatDisplayDate(reading.date)}</td>
                      <td>{reading.slotLabel}</td>
                      <td className="value-cell">
                        {reading.value}
                        <span className="value-unit">mg/dL</span>
                      </td>
                      <td>
                        <span className={`badge badge-${category.key}`}>{category.label}</span>
                      </td>
                      <td>
                        <div className="row-actions">
                          {isConfirming ? (
                            <>
                              <button
                                type="button"
                                className="btn btn-danger"
                                onClick={async () => {
                                  await onDelete(reading.id);
                                  setConfirmDeleteId(null);
                                }}
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => onEdit(reading)}
                                aria-label={`Edit ${reading.slotLabel} reading on ${reading.date}`}
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger-ghost btn-sm"
                                onClick={() => setConfirmDeleteId(reading.id)}
                                aria-label={`Delete ${reading.slotLabel} reading on ${reading.date}`}
                              >
                                <Trash2 size={15} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="pagination">
            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="pagination-controls">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={pagination.page <= 1}
                onClick={() => onPageChange(pagination.page - 1)}
              >
                <ChevronLeft size={15} />
                Prev
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => onPageChange(pagination.page + 1)}
              >
                Next
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
