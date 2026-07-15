import { beforeEach, expect, test, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { mockFrom } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
}));

vi.mock('./utils/supabase', () => ({
  supabase: {
    from: mockFrom,
  },
}));

import App from './App';

beforeEach(() => {
  vi.stubEnv('VITE_PASSWORD', 'secret');
  window.localStorage.clear();
  mockFrom.mockReset();
  let studentsData = [{ id: 1, name: 'Ada', className: 'Echo', day: 'Wednesday', time: '10:00', level: '1' }];
  let graduatedData = [];

  mockFrom.mockImplementation((table) => {
    if (table === 'students') {
      return {
        select: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({ data: studentsData }),
        }),
        insert: vi.fn().mockImplementation((values) => {
          studentsData = [...studentsData, ...values];
          return Promise.resolve({ data: values });
        }),
        update: vi.fn().mockResolvedValue({ data: [] }),
        delete: vi.fn().mockReturnValue({
          eq: vi.fn().mockImplementation((column, value) => {
            studentsData = studentsData.filter((student) => String(student.id) !== String(value));
            return Promise.resolve({ data: [] });
          }),
        }),
      };
    }

    return {
      select: vi.fn().mockResolvedValue({ data: graduatedData }),
      insert: vi.fn().mockImplementation((values) => {
        graduatedData = [...graduatedData, ...values];
        return Promise.resolve({ data: values });
      }),
      update: vi.fn().mockResolvedValue({ data: [] }),
      delete: vi.fn().mockResolvedValue({ data: [] }),
      eq: vi.fn().mockReturnThis(),
    };
  });
});

test('renders the schedule interface without crashing', async () => {
  render(<App />);

  expect(await screen.findByText(/Schedule \+ Graduate/i)).toBeDefined();
});

test('shows class-level graduate actions', async () => {
  render(<App />);
  const user = userEvent.setup();

  await user.click(await screen.findByRole('button', { name: /edit/i }));
  await user.type(await screen.findByLabelText(/password/i), 'secret');
  await user.click(await screen.findByRole('button', { name: /confirm/i }));

  expect(await screen.findAllByRole('button', { name: /Graduate/i })).toBeDefined();
});

test('shows all student names in the class list', async () => {
  mockFrom.mockImplementation((table) => {
    const studentsData = table === 'students'
      ? [
          { id: 1, name: 'Ada', className: 'Echo', day: 'Wednesday', time: '10:00', level: '1' },
          { id: 2, name: 'Ben', className: 'Echo', day: 'Wednesday', time: '10:00', level: '2' },
        ]
      : [];

    return {
      select: vi.fn().mockImplementation(() => ({
        order: vi.fn().mockResolvedValue({ data: studentsData }),
      })),
      insert: vi.fn().mockResolvedValue({ data: [] }),
      update: vi.fn().mockResolvedValue({ data: [] }),
      delete: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ data: [] }),
      }),
    };
  });

  render(<App />);

  expect(await screen.findByText('Ada')).toBeDefined();
  expect(await screen.findByText('Ben')).toBeDefined();
});

test('hides time columns that have no students in a day section', async () => {
  mockFrom.mockImplementation((table) => {
    const studentsData = table === 'students'
      ? [
          { id: 1, name: 'Ada', className: 'Echo', day: 'Wednesday', time: '10:00', level: '1' },
          { id: 2, name: 'Ben', className: 'Pearl', day: 'Monday', time: '11:00', level: '2' },
        ]
      : [];

    return {
      select: vi.fn().mockImplementation(() => ({
        order: vi.fn().mockResolvedValue({ data: studentsData }),
      })),
      insert: vi.fn().mockResolvedValue({ data: [] }),
      update: vi.fn().mockResolvedValue({ data: [] }),
      delete: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ data: [] }),
      }),
    };
  });

  render(<App />);

  const wednesdaySection = screen.getByText('Wednesday').closest('.App-section');
  expect(await within(wednesdaySection).findByRole('columnheader', { name: '10:00' })).toBeDefined();
  expect(within(wednesdaySection).queryByRole('columnheader', { name: '09:00' })).toBeNull();
});

test('opens a floating user-selection modal with a password prompt', async () => {
  render(<App />);
  const user = userEvent.setup();

  await user.click(await screen.findByRole('button', { name: /edit/i }));

  expect(await screen.findByRole('dialog', { name: /user selection/i })).toBeDefined();
  expect(await screen.findByLabelText(/password/i)).toBeDefined();
});

test('moves a student into the graduated list when a class selection is confirmed', async () => {
  render(<App />);
  const user = userEvent.setup();

  await user.click(await screen.findByRole('button', { name: /edit/i }));
  await user.type(await screen.findByLabelText(/password/i), 'secret');
  await user.click(await screen.findByRole('button', { name: /confirm/i }));
  await user.click((await screen.findAllByRole('button', { name: /Graduate/i }))[0]);
  await user.selectOptions(await screen.findByLabelText(/Select student to graduate/i), '1');
  await user.click(await screen.findByRole('button', { name: /Confirm graduation/i }));

  await waitFor(() => {
    expect(screen.queryByText(/Ada \(Lv 1\)/)).toBeNull();
  });

  const graduatedSection = screen.getByText('Moved 👋 students').closest('.App-section');
  expect(await within(graduatedSection).findByText('Ada')).toBeDefined();
  expect(await within(graduatedSection).findByText('Echo')).toBeDefined();
});

test('keeps the student in the graduated list even when Supabase rejects the insert', async () => {
  mockFrom.mockImplementation((table) => {
    if (table === 'students') {
      return {
        select: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({ data: [{ id: 1, name: 'Ada', className: 'Echo', day: 'Wednesday', time: '10:00', level: '1' }] }),
        }),
        insert: vi.fn().mockResolvedValue({ data: [] }),
        update: vi.fn().mockResolvedValue({ data: [] }),
        delete: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({ data: [] }),
        }),
      };
    }

    return {
      select: vi.fn().mockResolvedValue({ data: [] }),
      insert: vi.fn().mockResolvedValue({ error: { message: 'policy denied' } }),
      update: vi.fn().mockResolvedValue({ data: [] }),
      delete: vi.fn().mockResolvedValue({ data: [] }),
      eq: vi.fn().mockReturnThis(),
    };
  });

  render(<App />);
  const user = userEvent.setup();

  await user.click(await screen.findByRole('button', { name: /edit/i }));
  await user.type(await screen.findByLabelText(/password/i), 'secret');
  await user.click(await screen.findByRole('button', { name: /confirm/i }));
  await user.click((await screen.findAllByRole('button', { name: /Graduate/i }))[0]);
  await user.selectOptions(await screen.findByLabelText(/Select student to graduate/i), '1');
  await user.click(await screen.findByRole('button', { name: /Confirm graduation/i }));

  await waitFor(() => {
    expect(screen.getByText('Moved 👋 students')).toBeDefined();
  });

  const graduatedSection = screen.getByText('Moved 👋 students').closest('.App-section');
  expect(await within(graduatedSection).findByText('Ada')).toBeDefined();
  expect(screen.queryByText(/Saved locally/i)).toBeNull();
});

test('keeps a newly graduated student visible when an older graduated fetch resolves later', async () => {
  let resolveGraduatedFetch;
  const pendingGraduatedFetch = new Promise((resolve) => {
    resolveGraduatedFetch = resolve;
  });

  mockFrom.mockImplementation((table) => {
    if (table === 'students') {
      return {
        select: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({ data: [{ id: 1, name: 'Ada', className: 'Echo', day: 'Wednesday', time: '10:00', level: '1' }] }),
        }),
        insert: vi.fn().mockResolvedValue({ data: [] }),
        update: vi.fn().mockResolvedValue({ data: [] }),
        delete: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({ data: [] }),
        }),
      };
    }

    return {
      select: vi.fn().mockReturnValue(pendingGraduatedFetch),
      insert: vi.fn().mockResolvedValue({ data: [] }),
      update: vi.fn().mockResolvedValue({ data: [] }),
      delete: vi.fn().mockResolvedValue({ data: [] }),
      eq: vi.fn().mockReturnThis(),
    };
  });

  render(<App />);
  const user = userEvent.setup();

  await user.click(await screen.findByRole('button', { name: /edit/i }));
  await user.type(await screen.findByLabelText(/password/i), 'secret');
  await user.click(await screen.findByRole('button', { name: /confirm/i }));
  await user.click((await screen.findAllByRole('button', { name: /Graduate/i }))[0]);
  await user.selectOptions(await screen.findByLabelText(/Select student to graduate/i), '1');
  await user.click(await screen.findByRole('button', { name: /Confirm graduation/i }));

  const graduatedSection = screen.getByText('Moved 👋 students').closest('.App-section');
  expect(await within(graduatedSection).findByText('Ada')).toBeDefined();

  resolveGraduatedFetch({ data: [] });
  await waitFor(() => {
    expect(within(graduatedSection).getByText('Ada')).toBeDefined();
  });
});
