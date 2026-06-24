import { beforeEach, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';

const {
  insertMock,
  studentsSelectMock,
  graduatedSelectMock,
  signInWithPasswordMock,
  signUpMock,
} = vi.hoisted(() => ({
  insertMock: vi.fn(),
  studentsSelectMock: vi.fn(),
  graduatedSelectMock: vi.fn(),
  signInWithPasswordMock: vi.fn(),
  signUpMock: vi.fn(),
}));

vi.mock('./utils/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: signInWithPasswordMock,
      signUp: signUpMock,
    },
    from: vi.fn((table) => {
      if (table === 'students') {
        return {
          select: studentsSelectMock,
          insert: insertMock,
        };
      }

      if (table === 'graduated') {
        return {
          select: graduatedSelectMock,
        };
      }

      return {};
    }),
  },
}));

beforeEach(() => {
  localStorage.clear();
  insertMock.mockReset();
  studentsSelectMock.mockReset();
  graduatedSelectMock.mockReset();
  signInWithPasswordMock.mockReset();
  signUpMock.mockReset();

  signInWithPasswordMock.mockResolvedValue({ error: null });
  signUpMock.mockResolvedValue({ error: null });
  studentsSelectMock.mockResolvedValue({ data: [] });
  graduatedSelectMock.mockResolvedValue({ data: [] });
  insertMock.mockReturnValue({
    select: vi.fn().mockResolvedValue({
      data: [{ id: 1, name: 'Ava', className: 'Echo', day: 'Wednesday', time: '10:00', level: '1' }],
      error: null,
    }),
  });
});

test('adds a student to Supabase when the form is submitted', async () => {
  render(<App />);

  fireEvent.change(screen.getByPlaceholderText(/name/i), {
    target: { name: 'name', value: 'Ava' },
  });

  fireEvent.click(screen.getByRole('button', { name: /add/i }));

  await waitFor(() => expect(signInWithPasswordMock).toHaveBeenCalled());
  await waitFor(() => expect(insertMock).toHaveBeenCalled());
  expect(insertMock).toHaveBeenCalledWith([
    expect.objectContaining({
      name: 'Ava',
      className: 'Echo',
      day: 'Wednesday',
      time: '10:00',
    }),
  ]);
});

test('keeps the student visible locally when Supabase blocks the insert due to RLS', async () => {
  insertMock.mockReturnValue({
    select: vi.fn().mockResolvedValue({
      data: null,
      error: { message: "new row violates row-level security policy for table \"students\"" },
    }),
  });

  render(<App />);

  fireEvent.change(screen.getByPlaceholderText(/name/i), {
    target: { name: 'name', value: 'RLS Test' },
  });

  fireEvent.click(screen.getByRole('button', { name: /add/i }));

  await waitFor(() => expect(screen.getByText(/saved locally/i)).toBeDefined());
  expect(localStorage.getItem('students-fallback')).toContain('RLS Test');
});
