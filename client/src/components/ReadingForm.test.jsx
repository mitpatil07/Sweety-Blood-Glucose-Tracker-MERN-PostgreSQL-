import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ReadingForm from './ReadingForm';

const TODAY = '2026-10-15';

describe('ReadingForm', () => {
  it('shows validation error when glucose value is empty', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <ReadingForm
        onSubmit={onSubmit}
        selectedDate={TODAY}
        todayStr={TODAY}
      />
    );

    await user.click(screen.getByRole('button', { name: /add reading/i }));

    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a glucose value.');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows validation error when value is outside 40–600 or not a whole number', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <ReadingForm
        onSubmit={onSubmit}
        selectedDate={TODAY}
        todayStr={TODAY}
      />
    );

    const valueInput = screen.getByLabelText(/glucose value/i);

    await user.type(valueInput, '30');
    await user.click(screen.getByRole('button', { name: /add reading/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Value must be between 40 and 600 mg/dl.');

    await user.clear(valueInput);
    await user.type(valueInput, '650');
    await user.click(screen.getByRole('button', { name: /add reading/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Value must be between 40 and 600 mg/dl.');

    await user.clear(valueInput);
    await user.type(valueInput, '125.5');
    await user.click(screen.getByRole('button', { name: /add reading/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Value must be between 40 and 600 mg/dl.');

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows validation error when date is in the future', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <ReadingForm
        onSubmit={onSubmit}
        selectedDate={TODAY}
        todayStr={TODAY}
      />
    );

    const dateInput = screen.getByLabelText(/date/i);
    await user.clear(dateInput);
    await user.type(dateInput, '2026-10-16');
    await user.type(screen.getByLabelText(/glucose value/i), '110');
    await user.click(screen.getByRole('button', { name: /add reading/i }));

    expect(screen.getByRole('alert')).toHaveTextContent('Date cannot be in the future.');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits a valid reading and clears the value field', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue({});

    render(
      <ReadingForm
        onSubmit={onSubmit}
        selectedDate={TODAY}
        todayStr={TODAY}
      />
    );

    await user.selectOptions(screen.getByLabelText(/time slot/i), 'after_lunch');
    await user.type(screen.getByLabelText(/glucose value/i), '142');
    await user.click(screen.getByRole('button', { name: /add reading/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        date: TODAY,
        slot: 'after_lunch',
        value: 142,
      });
    });

    expect(screen.getByRole('status')).toHaveTextContent('Reading saved.');
    expect(screen.getByLabelText(/glucose value/i)).toHaveValue('');
  });

  it('displays server-side errors such as duplicate slot', async () => {
    const user = userEvent.setup();
    const onSubmit = vi
      .fn()
      .mockRejectedValue(new Error('You already have an After lunch reading for this date.'));

    render(
      <ReadingForm
        onSubmit={onSubmit}
        selectedDate={TODAY}
        todayStr={TODAY}
      />
    );

    await user.selectOptions(screen.getByLabelText(/time slot/i), 'after_lunch');
    await user.type(screen.getByLabelText(/glucose value/i), '135');
    await user.click(screen.getByRole('button', { name: /add reading/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'You already have an After lunch reading for this date.'
      );
    });
  });

  it('populates fields when editing an existing reading', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue({});

    render(
      <ReadingForm
        onSubmit={onSubmit}
        editingReading={{
          id: 7,
          date: '2026-10-14',
          slot: 'after_dinner',
          value: 128,
        }}
        onCancelEdit={vi.fn()}
        todayStr={TODAY}
      />
    );

    expect(screen.getByLabelText(/date/i)).toHaveValue('2026-10-14');
    expect(screen.getByLabelText(/time slot/i)).toHaveValue('after_dinner');
    expect(screen.getByLabelText(/glucose value/i)).toHaveValue('128');

    const valueInput = screen.getByLabelText(/glucose value/i);
    await user.clear(valueInput);
    await user.type(valueInput, '118');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        date: '2026-10-14',
        slot: 'after_dinner',
        value: 118,
      });
    });
  });
});
