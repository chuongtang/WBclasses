import { beforeEach, expect, test, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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
  mockFrom.mockReset();
  mockFrom.mockImplementation((table) => {
    const data = table === 'students'
      ? [{ id: 1, name: 'Ada', className: 'Echo', day: 'Wednesday', time: '10:00', level: '1' }]
      : [];

    return {
      select: vi.fn().mockResolvedValue({ data }),
      insert: vi.fn().mockResolvedValue({ data: [] }),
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

test('shows a graduate action button next to student names', async () => {
  render(<App />);

  expect(await screen.findAllByRole('button', { name: /Graduate/i })).toBeDefined();
});

test('moves a student into the graduated list when graduate is clicked', async () => {
  render(<App />);
  const user = userEvent.setup();

  await user.click(await screen.findByRole('button', { name: /Graduate/i }));

  await waitFor(() => {
    expect(screen.queryByText(/- Ada \(Lv 1\)/)).toBeNull();
  });

  expect(await screen.findByText(/Ada \(Echo\)/)).toBeDefined();
});
