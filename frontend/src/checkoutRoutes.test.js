import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter } from 'react-router-dom';
import AppRoutes from './AppRoutes';
import { cartReducer } from './reducers/cartReducers';
import { CART_LOAD_USER_ITEMS } from './constants/cartConstants';
import { ORDER_CREATE_RESET } from './constants/orderConstants';
import ExternalWidget from './components/ExternalWidget';

vi.mock('./screens/CartScreen', () => ({ default: () => 'Cart destination' }));
vi.mock('./screens/OrderScreen', () => ({ default: () => 'Order destination' }));

function openCheckout(path, success = false) {
  const initial = {
    userSignin: { userInfo: { _id: 'buyer', token: 'test' } },
    orderCreate: success ? { success, order: { _id: 'abc' } } : {},
    cart: { cartItems: [], shippingAddress: { address: '1 Main St' }, paymentMethod: 'PayPal' },
  };
  const store = createStore((state = initial, action) => ({
    ...state,
    cart: cartReducer(state.cart, action),
    orderCreate: action.type === ORDER_CREATE_RESET ? {} : state.orderCreate,
  }));
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>
    </Provider>
  );
  return store;
}

test.each(['/payment', '/placeorder'])('%s waits for cart restoration before redirecting an empty cart', async (path) => {
  const store = openCheckout(path);
  expect(screen.queryByText('Cart destination')).toBeNull();
  act(() => { store.dispatch({ type: CART_LOAD_USER_ITEMS, payload: [] }); });
  await screen.findByText('Cart destination');
});

test('successful checkout goes to the new order even when the cart has cleared', async () => {
  const store = openCheckout('/placeorder', true);
  await screen.findByText('Order destination');
  expect(store.getState().orderCreate).toEqual({});
});

test('only stalled external widgets time out', () => {
  vi.useFakeTimers();
  try {
    let finish;
    render(
      <>
        <ExternalWidget fallback={<span>Stalled</span>}>{() => 'Pending'}</ExternalWidget>
        <ExternalWidget fallback="Unexpected">{(ready) => {
          finish = ready;
          return <span>Ready</span>;
        }}</ExternalWidget>
      </>
    );
    finish();
    act(() => { vi.advanceTimersByTime(12000); });
    expect(screen.getByText('Stalled')).toBeTruthy();
    expect(screen.getByText('Ready')).toBeTruthy();
  } finally {
    vi.useRealTimers();
  }
});
