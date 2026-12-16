import { itemKey } from '../utils/cartItem';
import { readCart, readStoredValue } from '../utils/storage';
import {
  CART_ADD_ITEM,
  CART_ADD_ITEM_FAIL,
  CART_EMPTY,
  CART_REMOVE_ITEM,
  CART_SAVE_PAYMENT_METHOD,
  CART_SAVE_SHIPPING_ADDRESS,
  CART_LOAD_USER_ITEMS,
} from '../constants/cartConstants';

const getInitialCartItems = () => {
  try {
    const user = readStoredValue('userInfo', null);
    return user && user._id ? readCart(user) : [];
  } catch (error) {
    console.error('Error loading cart:', error);
    return [];
  }
};

const initialState = {
  cartItems: getInitialCartItems(),
};

export const cartReducer = (state = initialState, action) => {
  switch (action.type) {
    case CART_LOAD_USER_ITEMS:
      return {
        ...state,
        loaded: true,
        error: '',
        cartItems: action.payload || [],
      };

    case CART_ADD_ITEM: {
      const item = action.payload;

      const matches = (entry) => itemKey(entry) === itemKey(item);
      const exists = state.cartItems.some(matches);
      return {
        ...state,
        error: '',
        cartItems: exists
          ? state.cartItems.map((x) => (matches(x) ? item : x))
          : [...state.cartItems, item],
      };
    }

    case CART_REMOVE_ITEM:
      return {
        ...state,
        error: '',
        cartItems: state.cartItems.filter((x) => itemKey(x) !== action.payload),
      };

    case CART_SAVE_SHIPPING_ADDRESS:
      return {
        ...state,
        shippingAddress: action.payload,
      };

    case CART_SAVE_PAYMENT_METHOD:
      return {
        ...state,
        paymentMethod: action.payload,
      };

    case CART_ADD_ITEM_FAIL:
      return {
        ...state,
        error: action.payload,
      };

    case CART_EMPTY:
      return {
        ...state,
        error: '',
        cartItems: [],
      };

    default:
      return state;
  }
};
