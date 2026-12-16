import Axios from 'axios';
import { authConfig, getErrorMessage } from '../utils/api';
import { cartOnSignIn } from '../utils/storage';
import { CART_EMPTY, CART_LOAD_USER_ITEMS } from '../constants/cartConstants';
import {
  USER_DETAILS_FAIL,
  USER_DETAILS_RESET,
  USER_DETAILS_REQUEST,
  USER_DETAILS_SUCCESS,
  USER_REGISTER_FAIL,
  USER_REGISTER_REQUEST,
  USER_REGISTER_SUCCESS,
  USER_SIGNIN_FAIL,
  USER_SIGNIN_REQUEST,
  USER_SIGNIN_SUCCESS,
  USER_SIGNOUT,
  USER_UPDATE_PROFILE_FAIL,
  USER_UPDATE_PROFILE_REQUEST,
  USER_UPDATE_PROFILE_SUCCESS,
  USER_LIST_REQUEST,
  USER_LIST_SUCCESS,
  USER_LIST_FAIL,
  USER_DELETE_REQUEST,
  USER_DELETE_SUCCESS,
  USER_DELETE_FAIL,
  USER_UPDATE_SUCCESS,
  USER_UPDATE_FAIL,
  USER_TOPSELLERS_LIST_REQUEST,
  USER_TOPSELLERS_LIST_SUCCESS,
  USER_TOPSELLERS_LIST_FAIL,
} from '../constants/userConstants';

function saveSession(dispatch, user) {
  dispatch({ type: USER_SIGNIN_SUCCESS, payload: user });
  localStorage.setItem('userInfo', JSON.stringify(user));
}

export const refreshAccount = () => async (dispatch, getState) => {
  const { userInfo } = getState().userSignin;
  if (!userInfo) return;
  try {
    const { data } = await Axios.get('/api/users/session', authConfig(userInfo.token));
    if (getState().userSignin.userInfo === userInfo &&
      (data.isSeller !== userInfo.isSeller || data.isAdmin !== userInfo.isAdmin)) {
      dispatch({ type: USER_DETAILS_RESET });
      saveSession(dispatch, { ...userInfo, isSeller: data.isSeller, isAdmin: data.isAdmin });
    }
  } catch (error) {
    if (getState().userSignin.userInfo === userInfo && [401, 403].includes(error.response?.status)) {
      dispatch(signout());
    }
  }
};

function signInWithCart(dispatch, user) {
  const items = cartOnSignIn(user);
  saveSession(dispatch, user);
  dispatch({ type: CART_LOAD_USER_ITEMS, payload: items });
}

export const register = (name, email, password) => async (dispatch) => {
  dispatch({ type: USER_REGISTER_REQUEST, payload: { email, password } });

  try {
    const { data } = await Axios.post('/api/users/register', {
      name,
      email,
      password,
    });

    dispatch({ type: USER_REGISTER_SUCCESS, payload: data });
    signInWithCart(dispatch, data);
  } catch (error) {
    dispatch({ type: USER_REGISTER_FAIL, payload: getErrorMessage(error) });
  }
};

export const signin = (email, password) => async (dispatch) => {
  dispatch({ type: USER_SIGNIN_REQUEST, payload: { email, password } });

  try {
    const { data } = await Axios.post('/api/users/signin', {
      email,
      password,
    });
    signInWithCart(dispatch, data);
  } catch (error) {
    dispatch({ type: USER_SIGNIN_FAIL, payload: getErrorMessage(error) });
  }
};

export const signout = () => (dispatch) => {
  // Keep each user's saved cart for their next sign-in.
  localStorage.removeItem('userInfo');
  localStorage.removeItem('shippingAddress');
  sessionStorage.removeItem('checkoutMethod');

  dispatch({ type: USER_SIGNOUT });
  dispatch({ type: CART_EMPTY });

  document.location.href = '/signin';
};

export const detailsUser = (userId) => async (dispatch, getState) => {
  dispatch({ type: USER_DETAILS_REQUEST, payload: userId });

  const { userInfo } = getState().userSignin;

  try {
    const { data } = await Axios.get(
      `/api/users/${userId}`,
      userInfo ? authConfig(userInfo.token) : undefined
    );

    dispatch({ type: USER_DETAILS_SUCCESS, payload: data });
  } catch (error) {
    dispatch({ type: USER_DETAILS_FAIL, payload: getErrorMessage(error) });
  }
};

export const updateUserProfile = (user) => async (dispatch, getState) => {
  dispatch({ type: USER_UPDATE_PROFILE_REQUEST, payload: user });

  const { userInfo } = getState().userSignin;

  try {
    const { data } = await Axios.put(
      `/api/users/profile`,
      user,
      authConfig(userInfo.token)
    );

    dispatch({ type: USER_UPDATE_PROFILE_SUCCESS, payload: data });
    saveSession(dispatch, data);
  } catch (error) {
    dispatch({ type: USER_UPDATE_PROFILE_FAIL, payload: getErrorMessage(error) });
  }
};

export const updateUser = (user) => async (dispatch, getState) => {
  dispatch({ type: USER_UPDATE_PROFILE_REQUEST, payload: user });

  const { userInfo } = getState().userSignin;

  try {
    const { data } = await Axios.put(
      `/api/users/${user._id}`,
      user,
      authConfig(userInfo.token)
    );

    dispatch({ type: USER_UPDATE_SUCCESS, payload: data });
  } catch (error) {
    dispatch({ type: USER_UPDATE_FAIL, payload: getErrorMessage(error) });
  }
};

export const listUsers = () => async (dispatch, getState) => {
  dispatch({ type: USER_LIST_REQUEST });

  try {
    const { userInfo } = getState().userSignin;

    const { data } = await Axios.get('/api/users', authConfig(userInfo.token));

    dispatch({ type: USER_LIST_SUCCESS, payload: data });
  } catch (error) {
    dispatch({ type: USER_LIST_FAIL, payload: getErrorMessage(error) });
  }
};

export const deleteUser = (userId) => async (dispatch, getState) => {
  dispatch({ type: USER_DELETE_REQUEST, payload: userId });

  const { userInfo } = getState().userSignin;

  try {
    const { data } = await Axios.delete(
      `/api/users/${userId}`,
      authConfig(userInfo.token)
    );

    dispatch({ type: USER_DELETE_SUCCESS, payload: data });
  } catch (error) {
    dispatch({ type: USER_DELETE_FAIL, payload: getErrorMessage(error) });
  }
};

export const listTopSellers = () => async (dispatch) => {
  dispatch({ type: USER_TOPSELLERS_LIST_REQUEST });

  try {
    const { data } = await Axios.get('/api/users/top-sellers');

    dispatch({ type: USER_TOPSELLERS_LIST_SUCCESS, payload: data });
  } catch (error) {
    dispatch({ type: USER_TOPSELLERS_LIST_FAIL, payload: getErrorMessage(error) });
  }
};
