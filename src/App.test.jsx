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
  mockFrom.mockImplementation(() => ({
    select: vi.fn().mockResolvedValue({ data: [] }),
    insert: vi.fn().mockResolvedValue({ data: [] }),
    update: vi.fn().mockResolvedValue({ data: [] }),
    delete: vi.fn().mockResolvedValue({ data: [] }),
    eq: vi.fn().mockReturnThis(),
  }));
});

test('renders the schedule interface without crashing', async () => {
  render(<App />);

  expect(await screen.findByText(/Drag & Drop Schedule \+ Graduate/i)).toBeDefined();
});
