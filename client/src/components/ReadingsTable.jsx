import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { getGlucoseCategory } from '../utils/constants';
import { formatDisplayDate } from '../utils/dates';
import ConfirmModal from './ConfirmModal';
import EmptyState from './EmptyState';

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50, 100];

function getPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) {
    pages.push('ellipsis-left');
  }

  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }

  if (end < totalPages - 1) {
    pages.push('ellipsis-right');
  }

  pages.push(totalPages);
  return pages;
}

export default function ReadingsTable({
  readings,
  pagination,
  pageSize = pagination?.limit || 10,
  onPageSizeChange,
  filterDate,
  onFilterDateChange,
  onPageChange,
  onEdit,
  onDelete,
  loading,
}) {
  const [readingToDelete, setReadingToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function handleConfirmDelete() {
    if (!readingToDelete) return;
    setDeleting(true);
    try {
      await onDelete(readingToDelete.id);
      setReadingToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="card" aria-label="Reading history">
      <div className="card-header">
        <div>
          <h2 className="card-title">Reading history</h2>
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
                            onClick={() => setReadingToDelete(reading)}
                            aria-label={`Delete ${reading.slotLabel} reading on ${reading.date}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="pagination">
            <div className="pagination-meta">
              <span className="pagination-summary">
                Showing{' '}
                <strong>
                  {pagination.total === 0
                    ? 0
                    : (pagination.page - 1) * (pagination.limit || pageSize) + 1}
                  –
                  {Math.min(
                    pagination.page * (pagination.limit || pageSize),
                    pagination.total
                  )}
                </strong>{' '}
                of <strong>{pagination.total}</strong>
              </span>

              {onPageSizeChange ? (
                <label className="rows-per-page">
                  <span>Rows per page</span>
                  <select
                    className="select rows-per-page-select"
                    aria-label="Rows per page"
                    value={pageSize}
                    onChange={(e) => onPageSizeChange(Number(e.target.value))}
                  >
                    {PAGE_SIZE_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>

            <nav className="pagination-controls" aria-label="Pagination">
              <button
                type="button"
                className="page-btn"
                disabled={pagination.page <= 1}
                onClick={() => onPageChange(1)}
                aria-label="First page"
                title="First page"
              >
                <ChevronsLeft size={15} />
              </button>
              <button
                type="button"
                className="page-btn"
                disabled={pagination.page <= 1}
                onClick={() => onPageChange(pagination.page - 1)}
                aria-label="Previous page"
                title="Previous page"
              >
                <ChevronLeft size={15} />
              </button>

              {getPageNumbers(pagination.page, pagination.totalPages).map((item) =>
                typeof item === 'string' ? (
                  <span key={item} className="page-ellipsis" aria-hidden="true">
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    className={`page-btn page-btn-num${item === pagination.page ? ' active' : ''}`}
                    aria-label={`Page ${item}`}
                    aria-current={item === pagination.page ? 'page' : undefined}
                    onClick={() => onPageChange(item)}
                  >
                    {item}
                  </button>
                )
              )}

              <button
                type="button"
                className="page-btn"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => onPageChange(pagination.page + 1)}
                aria-label="Next page"
                title="Next page"
              >
                <ChevronRight size={15} />
              </button>
              <button
                type="button"
                className="page-btn"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => onPageChange(pagination.totalPages)}
                aria-label="Last page"
                title="Last page"
              >
                <ChevronsRight size={15} />
              </button>
            </nav>
          </div>
        </>
      )}

      <ConfirmModal
        open={Boolean(readingToDelete)}
        title="Delete reading?"
        message={
          readingToDelete
            ? `Remove ${readingToDelete.slotLabel} (${readingToDelete.value} mg/dL) on ${formatDisplayDate(readingToDelete.date)}? This cannot be undone.`
            : ''
        }
        confirmLabel="Yes, delete"
        cancelLabel="Cancel"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!deleting) setReadingToDelete(null);
        }}
      />
    </section>
  );
}
