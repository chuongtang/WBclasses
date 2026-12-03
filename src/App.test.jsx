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

test('fetches and displays certificate rows in a modal', async () => {
  const certificateSelect = vi.fn().mockResolvedValue({
    data: [
      {
        id: 1,
        student_name: 'Ada, Ben',
        Certificate: 'Well done Toddler certificate',
        date: '2026-12-03',
        notes: 'Awarded after class',
      },
    ],
  });
  mockFrom.mockImplementation((table) => ({
    select: table === 'certificates'
      ? certificateSelect
      : vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({ data: [] }),
        }),
  }));

  render(<App />);
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Certificates' }));

  const dialog = await screen.findByRole('dialog', { name: 'Certificates' });
  expect(certificateSelect).toHaveBeenCalledWith('*');
  expect(await within(dialog).findByText('Ada, Ben')).toBeDefined();
  expect(within(dialog).getByText('Well done Toddler certificate')).toBeDefined();
  expect(within(dialog).getByText('2026-12-03')).toBeDefined();
  expect(within(dialog).getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
    'Certificate',
    'date',
    'student_name',
  ]);
  expect(within(dialog).queryByText('Awarded after class')).toBeNull();
  expect(within(dialog).queryByRole('columnheader', { name: 'id' })).toBeNull();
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

test('fetches a day roster and highlights selected students in that day', async () => {
  const studentsData = [
    { id: 1, name: 'Ada', className: 'Echo', day: 'Wednesday', time: '10:00', level: '1' },
    { id: 2, name: 'Ben', className: 'Pearl', day: 'Wednesday', time: '11:00', level: '2' },
    { id: 3, name: 'Cam', className: 'Echo', day: 'Saturday', time: '10:00', level: '1' },
  ];
  const certificateInsert = vi.fn().mockResolvedValue({ data: [] });

  mockFrom.mockImplementation((table) => {
    if (table === 'students') {
      const query = {
        order: vi.fn().mockResolvedValue({ data: studentsData }),
      };

      return {
        select: vi.fn().mockReturnValue(query),
      };
    }

    if (table === 'certificates') {
      return {
        insert: certificateInsert,
      };
    }

    return {
      select: vi.fn().mockResolvedValue({ data: [] }),
    };
  });

  render(<App />);
  const user = userEvent.setup();

  await user.click(await screen.findByRole('button', { name: 'Highlight names for Wednesday' }));

  const dialog = await screen.findByRole('dialog', { name: 'Highlight students for Wednesday' });
  expect(within(dialog).getByLabelText('Ada')).toBeDefined();
  expect(within(dialog).getByLabelText('Ben')).toBeDefined();
  expect(within(dialog).queryByLabelText('Cam')).toBeNull();
  const certificateSelect = within(dialog).getByLabelText('Certificates');
  const certificates = [
    'I beat the water wobbles certificates',
    'Swimmer of the Month certificates (every Swimvincible available)',
    'Well done Toddler certificate',
    'Well done Baby certificate',
    'I was Swimvincible today certificate',
  ];
  certificates.forEach((certificate) => {
    expect(within(certificateSelect).getByRole('option', { name: certificate })).toBeDefined();
  });

  await user.click(within(dialog).getByLabelText('Ada'));
  await user.selectOptions(certificateSelect, certificates[0]);
  await user.click(within(dialog).getByRole('button', { name: 'Apply highlights' }));

  expect(certificateInsert).toHaveBeenCalledTimes(1);
  const [certificateRows] = certificateInsert.mock.calls[0];
  expect(certificateRows).toHaveLength(1);
  expect(certificateRows[0].student_name).toBe('Ada');
  expect(certificateRows[0].Certificate).toBe(certificates[0]);
  expect(certificateRows[0].date).toMatch(/^\d{4}-\d{2}-\d{2}$/);

  const wednesdaySection = screen.getByText('Wednesday').closest('.App-section');
  expect(within(wednesdaySection).getByText('Ada').closest('li').classList.contains('App-highlightedStudent')).toBe(true);
  expect(within(wednesdaySection).getByText('Ben').closest('li').classList.contains('App-highlightedStudent')).toBe(false);

  await user.click(screen.getByRole('button', { name: 'Highlight names for Wednesday' }));
  const reopenedDialog = await screen.findByRole('dialog', { name: 'Highlight students for Wednesday' });
  expect(within(reopenedDialog).getByLabelText('Certificates').value).toBe(certificates[0]);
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
