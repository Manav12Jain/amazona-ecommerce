import React, { useState } from 'react';
import Axios from 'axios';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { cartItem, itemKey } from '../utils/cartItem';
import { saveCart } from '../utils/storage';
import { CART_LOAD_USER_ITEMS } from '../constants/cartConstants';

export function reorder(items) {
  return async (dispatch, getState) => {
    const user = getState().userSignin.userInfo;
    const ids = [...new Set(items.map((line) => line.product))];
    const fetched = await Promise.all(ids.map(async (id) => {
      const { data } = await Axios.get('/api/products/' + id);
      return [id, data];
    }));
    const catalog = new Map(fetched);
    if (getState().userSignin.userInfo?._id !== user?._id) throw new Error();
    const cart = new Map(getState().cart.cartItems.map((line) => [itemKey(line), line]));
    for (const item of items) {
      const key = itemKey(item);
      const product = catalog.get(item.product);
      if (!product?.seller?._id) throw new Error();
      const quantity = (cart.get(key)?.qty || 0) + item.qty;
      cart.set(key, cartItem(product, quantity, item.variantId));
    }
    const next = [...cart.values()];
    saveCart(user, next);
    dispatch({ type: CART_LOAD_USER_ITEMS, payload: next });
  };
}

export default function BuyAgain({ items }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const buy = async () => {
    setBusy(true);
    try {
      await dispatch(reorder(items));
      navigate('/cart');
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };
  return (
    <>
      <button type="button" className="list-link buy-again" disabled={busy} onClick={buy}>
        {busy ? 'Checking stock…' : 'Buy Again'}
      </button>
      {failed && <small role="alert" className="request-label">Check current options and stock. Your cart is unchanged.</small>}
    </>
  );
}
