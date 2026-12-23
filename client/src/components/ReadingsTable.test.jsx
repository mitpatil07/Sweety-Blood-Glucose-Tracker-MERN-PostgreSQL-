import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ReadingsTable from './ReadingsTable';

const sampleReadings = Array.from({ length: 10 }, (_, idx) => ({
  id: idx + 1,
  date: '2026-10-15',
  slot: 'after_lunch',
  slotLabel: 'After lunch',
  value: 120 + idx,
}));

describe('ReadingsTable pagination', () => {
  it('shows row range, page numbers with ellipsis, and handles navigation', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();

    render(
      <ReadingsTable
        readings={sampleReadings}
        pagination={{ page: 5, limit: 10, total: 193, totalPages: 20 }}
        pageSize={10}
        onPageSizeChange={vi.fn()}
        filterDate=""
        onFilterDateChange={vi.fn()}
        onPageChange={onPageChange}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        loading={false}
      />
    );

    expect(screen.getByText(/41–50/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Page 5' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Page 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Page 20' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Page 6' }));
    expect(onPageChange).toHaveBeenCalledWith(6);

    await user.click(screen.getByRole('button', { name: 'First page' }));
    expect(onPageChange).toHaveBeenCalledWith(1);

    await user.click(screen.getByRole('button', { name: 'Last page' }));
    expect(onPageChange).toHaveBeenCalledWith(20);
  });

  it('lets the user select rows per page', async () => {
    const user = userEvent.setup();
    const onPageSizeChange = vi.fn();

    render(
      <ReadingsTable
        readings={sampleReadings}
        pagination={{ page: 1, limit: 10, total: 193, totalPages: 20 }}
        pageSize={10}
        onPageSizeChange={onPageSizeChange}
        filterDate=""
        onFilterDateChange={vi.fn()}
        onPageChange={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        loading={false}
      />
    );

    const select = screen.getByLabelText(/rows per page/i);
    expect(select).toHaveValue('10');

    await user.selectOptions(select, '50');
    expect(onPageSizeChange).toHaveBeenCalledWith(50);
  });
});
