import Axios from 'axios';
import { cartItem } from '../utils/cartItem';
import { getErrorMessage } from '../utils/api';
import { guestCheckoutCart, readCart, rememberGuestCart, saveCart } from '../utils/storage';
import {
  CART_ADD_ITEM,
  CART_REMOVE_ITEM,
  CART_SAVE_SHIPPING_ADDRESS,
  CART_SAVE_PAYMENT_METHOD,
  CART_ADD_ITEM_FAIL,
  CART_LOAD_USER_ITEMS,
} from '../constants/cartConstants';

export const addToCart = (productId, qty, fromList = false, variantId) => async (dispatch, getState) => {
  try {
    const { data } = await Axios.get(`/api/products/${productId}`);

    const {
      userSignin: { userInfo },
    } = getState();

    if (fromList && qty > data.countInStock) {
      dispatch({
        type: CART_ADD_ITEM_FAIL,
        payload: 'The selected quantity is no longer available. Check the product for current stock.',
      });
      return false;
    }

    dispatch({ type: CART_ADD_ITEM, payload: cartItem(data, qty, variantId) });
    saveCart(userInfo, getState().cart.cartItems);
    if (!userInfo) rememberGuestCart(getState().cart.cartItems);
    return true;
  } catch (error) {
    dispatch({ type: CART_ADD_ITEM_FAIL, payload: getErrorMessage(error) });
  }
};

export const removeFromCart = (productId) => (dispatch, getState) => {
  const { userInfo } = getState().userSignin;

  dispatch({ type: CART_REMOVE_ITEM, payload: productId });

  saveCart(userInfo, getState().cart.cartItems);
};

export const saveShippingAddress = (data) => (dispatch) => {
  dispatch({ type: CART_SAVE_SHIPPING_ADDRESS, payload: data });

  localStorage.setItem('shippingAddress', JSON.stringify(data));
};

export const savePaymentMethod = (data) => (dispatch) => {
  dispatch({ type: CART_SAVE_PAYMENT_METHOD, payload: data });
  sessionStorage.setItem('checkoutMethod', data);
};

export const loadUserCart = () => (dispatch, getState) => {
  const { userInfo } = getState().userSignin;

  dispatch({
    type: CART_LOAD_USER_ITEMS,
    payload: userInfo && userInfo._id ? readCart(userInfo) : guestCheckoutCart(),
  });
};
