import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NotificationProvider, useNotification } from '../context/NotificationContext';
import ReadingsTable from './ReadingsTable';

function TriggerButtons() {
  const { notify } = useNotification();
  return (
    <div>
      <button
        type="button"
        onClick={() =>
          notify({
            type: 'success',
            title: 'Reading added',
            message: 'After lunch · 142 mg/dL (15 Oct 2026)',
          })
        }
      >
        Trigger add
      </button>
      <button
        type="button"
        onClick={() =>
          notify({
            type: 'delete',
            title: 'Reading deleted',
            message: 'After lunch · 142 mg/dL (15 Oct 2026)',
          })
        }
      >
        Trigger delete
      </button>
    </div>
  );
}

describe('NotificationProvider', () => {
  it('shows and dismisses add and delete toast notifications', async () => {
    const user = userEvent.setup();
    render(
      <NotificationProvider>
        <TriggerButtons />
      </NotificationProvider>
    );

    await user.click(screen.getByRole('button', { name: /trigger add/i }));
    expect(screen.getByRole('status')).toHaveTextContent('Reading added');
    expect(screen.getByRole('status')).toHaveTextContent('After lunch · 142 mg/dL');

    await user.click(screen.getByRole('button', { name: /dismiss notification/i }));
    await waitFor(() => {
      expect(screen.queryByText('Reading added')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /trigger delete/i }));
    expect(screen.getByRole('status')).toHaveTextContent('Reading deleted');
  });
});

describe('ReadingsTable delete confirmation popup', () => {
  const sampleReadings = [
    {
      id: 42,
      date: '2026-10-15',
      slot: 'after_lunch',
      slotLabel: 'After lunch',
      value: 142,
    },
  ];

  it('opens a confirmation modal and deletes only after confirming', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn().mockResolvedValue(undefined);

    render(
      <ReadingsTable
        readings={sampleReadings}
        pagination={{ page: 1, totalPages: 1, total: 1 }}
        filterDate=""
        onFilterDateChange={vi.fn()}
        onPageChange={vi.fn()}
        onEdit={vi.fn()}
        onDelete={onDelete}
        loading={false}
      />
    );

    await user.click(screen.getByRole('button', { name: /delete after lunch/i }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Delete reading?');
    expect(screen.getByRole('alertdialog')).toHaveTextContent('142 mg/dL');

    await user.click(screen.getByRole('button', { name: /^cancel$/i }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /delete after lunch/i }));
    await user.click(screen.getByRole('button', { name: /yes, delete/i }));

    await waitFor(() => {
      expect(onDelete).toHaveBeenCalledWith(42);
    });
  });
});
