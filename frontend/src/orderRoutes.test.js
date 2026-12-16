import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { createStore } from 'redux';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import AppRoutes from './AppRoutes';

vi.mock('./actions/orderActions', () => ({
  listOrders: () => ({ type: 'TEST_LIST_ORDERS' }),
}));

function openRoute(path, state = { userSignin: { userInfo: null } }) {
  const store = createStore(() => state);
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </Provider>
  );
}

test.each(['/orderhistory', '/order/abc123?source=email#items', '/profile', '/addresses',
  '/rewards?tab=alerts#offers', '/dashboard/seller', '/userlist'])(
  'signed-out requests for %s show sign-in and retain the destination',
  async (destination) => {
    openRoute(destination);
    const link = await screen.findByRole('link', { name: 'Create your account' });
    expect(link.getAttribute('href')).toBe('/register?redirect=' + encodeURIComponent(destination));
  }
);

test('unknown paths show a way back to the store', () => {
  openRoute('/no-such-page/nested');
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Back to store' }).getAttribute('href')).toBe('/');
  expect(document.title).toBe('Page Not Found | Amazona');
});

test('the tab title follows navigation between account forms', async () => {
  openRoute('/signin', { userSignin: {}, userRegister: {} });
  expect(document.title).toBe('Sign In | Amazona');
  fireEvent.click(screen.getByRole('link', { name: 'Create your account' }));
  await screen.findByLabelText(/confirm password/i);
  expect(document.title).toBe('Create Account | Amazona');
});

test('admin orders identify the customer and retain the order date', () => {
  const order = {
    _id: '12345678', user: { name: 'Test Customer' }, orderItems: [],
    totalPrice: 25, createdAt: '2026-01-15T12:00:00Z',
  };
  openRoute('/orderlist', {
    userSignin: { userInfo: { isAdmin: true } },
    orderList: { orders: [order] },
    orderDelete: {},
  });
  expect(document.title).toBe('Admin Orders | Amazona');
  expect(screen.getByText('ADMIN PANEL')).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Order Management' })).toBeTruthy();
  expect(screen.getByText('Test Customer')).toBeTruthy();
  expect(screen.getByText(/2026 · /)).toBeTruthy();
  expect(screen.queryByText('Delete')).toBeNull();
});
