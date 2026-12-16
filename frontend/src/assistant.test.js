import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Axios from 'axios';
import Assistant from './screens/AssistantScreen';
import { Voice } from './components/SearchTools';
import { remaining } from './shopping/SaleClock';

test('sale countdown does not wrap after 24 hours or show negative time', () => {
  expect(remaining(90061000)).toBe('25:01:01');
  expect(remaining(1)).toBe('00:00:01');
  expect(remaining(-1000)).toBe('00:00:00');
});

test('unsupported voice search gives a keyboard fallback', () => {
  render(<Voice onResult={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Voice search' }));
  expect(screen.getByRole('status').textContent).toContain('Type your search');
});

test('a sale boundary updates the current comparison without replacing a draft or adding history', async () => {
  vi.useFakeTimers();
  const end = new Date(Date.now() + 4000).toISOString();
  const shirt = { _id: 'a', name: 'Shirt', price: 100 };
  const pants = { _id: 'b', name: 'Pants', price: 120 };
  const sale = { ...shirt, price: 75, originalPrice: 100, discount: 25, flash: { active: true, changeAt: end } };
  const post = vi.spyOn(Axios, 'post')
    .mockResolvedValueOnce({ data: { items: [sale, pants], message: 'Top match at $75.' } })
    .mockResolvedValueOnce({ data: { items: [sale, pants], message: 'Save $45.' } })
    .mockResolvedValueOnce({ data: { items: [shirt, pants], message: 'Save $20.' } });
  try {
    render(<MemoryRouter><Assistant search="" /></MemoryRouter>);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'show me deals' } });
    await act(async () => fireEvent.click(screen.getByText('Ask')));
    await act(async () => fireEvent.click(screen.getByText('Compare these')));
    fireEvent.change(input, { target: { value: 'new draft' } });
    expect(screen.getByText('Save $45.')).toBeTruthy();
    await act(async () => { await vi.advanceTimersByTimeAsync(4500); });
    expect(post).toHaveBeenCalledTimes(3);
    expect(post).toHaveBeenLastCalledWith('/api/shopping/assistant', { question: 'Compare these', context: ['a', 'b'] });
    expect(screen.getByText('Save $20.')).toBeTruthy();
    expect(screen.queryByText(/\$75|25% off|Save \$45/)).toBeNull();
    expect(screen.getByText('Earlier questions').parentNode.querySelectorAll('p')).toHaveLength(1);
    expect(input.value).toBe('new draft');
  } finally {
    post.mockRestore();
    vi.useRealTimers();
  }
});
