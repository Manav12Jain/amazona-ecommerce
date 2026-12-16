import Axios from 'axios';
import { authConfig, getErrorMessage } from '../utils/api';
import {
  PRODUCT_CREATE_FAIL,
  PRODUCT_CREATE_REQUEST,
  PRODUCT_CREATE_SUCCESS,
  PRODUCT_DETAILS_FAIL,
  PRODUCT_DETAILS_REQUEST,
  PRODUCT_DETAILS_SUCCESS,
  PRODUCT_LIST_FAIL,
  PRODUCT_LIST_REQUEST,
  PRODUCT_LIST_SUCCESS,
  PRODUCT_UPDATE_REQUEST,
  PRODUCT_UPDATE_SUCCESS,
  PRODUCT_UPDATE_FAIL,
  PRODUCT_DELETE_REQUEST,
  PRODUCT_DELETE_FAIL,
  PRODUCT_DELETE_SUCCESS,
  PRODUCT_CATEGORY_LIST_SUCCESS,
  PRODUCT_CATEGORY_LIST_REQUEST,
  PRODUCT_CATEGORY_LIST_FAIL,
  PRODUCT_REVIEW_CREATE_REQUEST,
  PRODUCT_REVIEW_CREATE_SUCCESS,
  PRODUCT_REVIEW_CREATE_FAIL,
} from '../constants/productConstants';

let lastListRequest = 0;

export const listProducts =
  ({
    manage = false,
    brand = '',
    size = '',
    discount = '',
    availability = '',
    pageNumber = '',
    seller = '',
    name = '',
    category = '',
    order = '',
    min = 0,
    max = 0,
    rating = 0,
  }) =>
  async (dispatch, getState) => {
    const requestId = ++lastListRequest;
    dispatch({ type: PRODUCT_LIST_REQUEST, requestId });
    try {
      const path = manage ? '/api/products/manage' : '/api/products';
      const config = manage
        ? authConfig(getState().userSignin.userInfo.token)
        : undefined;
      const { data } = await Axios.get(path, {
        ...config,
        params: { pageNumber, seller, name, category, min, max, rating, order,
          brand, size, discount, availability },
      });
      dispatch({ type: PRODUCT_LIST_SUCCESS, requestId, payload: data });
    } catch (error) {
      dispatch({ type: PRODUCT_LIST_FAIL, requestId, payload: error.message });
    }
  };

export const listProductCategories = () => async (dispatch) => {
  dispatch({ type: PRODUCT_CATEGORY_LIST_REQUEST });
  try {
    const { data } = await Axios.get(`/api/products/categories`);
    dispatch({ type: PRODUCT_CATEGORY_LIST_SUCCESS, payload: data });
  } catch (error) {
    dispatch({ type: PRODUCT_CATEGORY_LIST_FAIL, payload: error.message });
  }
};

export const detailsProduct = (productId, manage = false) => async (dispatch, getState) => {
  dispatch({ type: PRODUCT_DETAILS_REQUEST, payload: productId });
  try {
    const { data } = await Axios.get(
      '/api/products/' + (manage ? 'manage/' : '') + productId,
      manage ? authConfig(getState().userSignin.userInfo.token) : undefined
    );
    dispatch({ type: PRODUCT_DETAILS_SUCCESS, payload: data });
  } catch (error) {
    dispatch({ type: PRODUCT_DETAILS_FAIL, payload: getErrorMessage(error) });
  }
};

export const createProduct = () => async (dispatch, getState) => {
  dispatch({ type: PRODUCT_CREATE_REQUEST });
  const { userInfo } = getState().userSignin;
  try {
    const { data } = await Axios.post(
      '/api/products',
      {},
      authConfig(userInfo.token)
    );
    dispatch({ type: PRODUCT_CREATE_SUCCESS, payload: data.product });
  } catch (error) {
    dispatch({ type: PRODUCT_CREATE_FAIL, payload: getErrorMessage(error) });
  }
};

export const updateProduct = (product) => async (dispatch, getState) => {
  dispatch({ type: PRODUCT_UPDATE_REQUEST, payload: product });
  const { userInfo } = getState().userSignin;
  try {
    const { data } = await Axios.put(
      `/api/products/${product._id}`,
      product,
      authConfig(userInfo.token)
    );
    dispatch({ type: PRODUCT_UPDATE_SUCCESS, payload: data });
  } catch (error) {
    dispatch({ type: PRODUCT_UPDATE_FAIL, payload: getErrorMessage(error) });
  }
};

export const deleteProduct = (productId) => async (dispatch, getState) => {
  dispatch({ type: PRODUCT_DELETE_REQUEST, payload: productId });
  const { userInfo } = getState().userSignin;
  try {
    await Axios.delete(
      `/api/products/${productId}`,
      authConfig(userInfo.token)
    );
    dispatch({ type: PRODUCT_DELETE_SUCCESS });
  } catch (error) {
    dispatch({ type: PRODUCT_DELETE_FAIL, payload: getErrorMessage(error) });
  }
};

export const createReview =
  (productId, review) => async (dispatch, getState) => {
    dispatch({ type: PRODUCT_REVIEW_CREATE_REQUEST });
    const { userInfo } = getState().userSignin;
    try {
      const { data } = await Axios.post(
        `/api/products/${productId}/reviews`,
        review,
        authConfig(userInfo.token)
      );
      dispatch({ type: PRODUCT_REVIEW_CREATE_SUCCESS, payload: data.review });
    } catch (error) {
      dispatch({
        type: PRODUCT_REVIEW_CREATE_FAIL,
        payload: getErrorMessage(error),
      });
    }
  };
