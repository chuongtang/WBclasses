import { beforeEach, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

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
