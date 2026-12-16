import React from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import AccountOffers from './components/AccountOffers';
import Assistant from './screens/AssistantScreen';
import PrivateRoute from './components/PrivateRoute';
import WishlistScreen from './screens/WishlistScreen';
import CartScreen from './screens/CartScreen';
import DashboardScreen from './screens/DashboardScreen';
import HomeScreen from './screens/HomeScreen';
import LoadingBox from './components/LoadingBox';
import ExternalWidget from './components/ExternalWidget';
import MessageBox from './components/MessageBox';
import OrderHistoryScreen from './screens/OrderHistoryScreen';
import OrderListScreen from './screens/OrderListScreen';
import OrderScreen from './screens/OrderScreen';
import PaymentMethodScreen from './screens/PaymentMethodScreen';
import PlaceOrderScreen from './screens/PlaceOrderScreen';
import ProductEditScreen from './screens/ProductEditScreen';
import CouponScreen from './screens/CouponScreen';
import ProductListScreen from './screens/ProductListScreen';
import ProductScreen from './screens/ProductScreen';
import ProfileScreen from './screens/ProfileScreen';
import RegisterScreen from './screens/RegisterScreen';
import SearchScreen from './screens/SearchScreen';
import SellerScreen from './screens/SellerScreen';
import ShippingAddressScreen from './screens/ShippingAddressScreen';
import SigninScreen from './screens/SigninScreen';
import SupportScreen from './screens/SupportScreen';
import UserEditScreen from './screens/UserEditScreen';
import UserListScreen from './screens/UserListScreen';

const MapScreen = React.lazy(() => import('./screens/MapScreen'));

function Page({ title, children }) {
  React.useEffect(() => {
    document.title = title + ' | Amazona';
  }, [title]);
  return children;
}

function NotFound() {
  return (
    <div className="cart-page">
      <div className="orders-empty checkout-header">
        <span className="section-label">404</span>
        <h1>Page not found</h1>
        <p>The link may be out of date.</p>
        <Link className="primary cart-shop-button" to="/">Back to store</Link>
      </div>
    </div>
  );
}

function DeliveryMap() {
  const { search } = useLocation();
  const [attempt, retry] = React.useReducer((n) => n + 1, 0);
  const fallback = (
    <MessageBox>
      <div role="alert">The delivery map couldn’t load. You can still enter your address manually.</div>
      <Link className="list-link" to={'/shipping' + search} replace>Enter address manually</Link>
      {' · '}
      <button className="list-link" type="button" onClick={retry}>Retry map</button>
    </MessageBox>
  );
  return (
    <ExternalWidget key={attempt} fallback={fallback}>
      {(ready, fail) => (
        <React.Suspense fallback={<LoadingBox />}>
          <MapScreen onReady={ready} onError={fail} />
        </React.Suspense>
      )}
    </ExternalWidget>
  );
}

function CheckoutRoute() {
  const { search } = useLocation();
  const { cartItems, loaded } = useSelector((state) => state.cart);
  const user = useSelector((state) => state.userSignin.userInfo);
  const placed = useSelector((state) => state.orderCreate.success);
  // Buy Now supplies its own items. A successful order clears the cart before
  // the review screen navigates to the new order.
  if (user && !placed && !new URLSearchParams(search).has('buyNow')) {
    if (!loaded) return <LoadingBox />;
    if (!cartItems.length) return <Navigate to="/cart" replace />;
  }
  return <Outlet />;
}

export default function AppRoutes() {
  const { search } = useLocation();
  return (
    <Routes>
      <Route path="/assistant" element={<Page title="Shopping Assistant"><Assistant search={search} /></Page>} />
      <Route path="/seller/:id" element={<Page title="Seller Store"><SellerScreen /></Page>} />
      <Route path="/wishlist" element={<Page title="Wishlist"><WishlistScreen /></Page>} />
      <Route path="/cart" element={<Page title="Shopping Cart"><CartScreen /></Page>} />
      <Route path="/cart/:id" element={<Page title="Shopping Cart"><CartScreen /></Page>} />
      <Route path="/product/:id" element={<Page title="Product Details"><ProductScreen /></Page>} />
      <Route element={<PrivateRoute role={['isAdmin', 'isSeller']} />}>
        <Route path="/product/:id/edit" element={<Page title="Edit Product"><ProductEditScreen /></Page>} />
      </Route>
      <Route path="/signin" element={<Page title="Sign In"><SigninScreen /></Page>} />
      <Route path="/register" element={<Page title="Create Account"><RegisterScreen /></Page>} />
      <Route path="/shipping" element={<Page title="Shipping Address"><ShippingAddressScreen /></Page>} />
      <Route element={<CheckoutRoute />}>
        <Route path="/payment" element={<Page title="Payment Method"><PaymentMethodScreen /></Page>} />
        <Route path="/placeorder" element={<Page title="Review Order"><PlaceOrderScreen /></Page>} />
      </Route>
      <Route path="/search/name" element={<Page title="Search Results"><SearchScreen /></Page>} />
      <Route path="/search/name/:name" element={<Page title="Search Results"><SearchScreen /></Page>} />
      <Route path="/search/category/:category" element={<Page title="Search Results"><SearchScreen /></Page>} />
      <Route
        path="/search/category/:category/name/:name"
        element={<Page title="Search Results"><SearchScreen /></Page>}
      />
      <Route
        path="/search/category/:category/name/:name/min/:min/max/:max/rating/:rating/order/:order/pageNumber/:pageNumber"
        element={<Page title="Search Results"><SearchScreen /></Page>}
      />

      <Route element={<PrivateRoute />}>
        <Route path="/order/:id" element={<Page title="Order Details"><OrderScreen /></Page>} />
        <Route path="/orderhistory" element={<Page title="My Orders"><OrderHistoryScreen /></Page>} />
        <Route path="/rewards" element={<Page title="Rewards & Alerts"><AccountOffers /></Page>} />
        <Route path="/profile" element={<Page title="My Profile"><ProfileScreen /></Page>} />
        <Route path="/addresses" element={<Page title="Saved Addresses"><ShippingAddressScreen /></Page>} />
        <Route path="/map" element={<Page title="Delivery Map"><DeliveryMap /></Page>} />
      </Route>

      <Route element={<PrivateRoute role="isAdmin" />}>
        <Route path="/coupons" element={<Page title="Coupons"><CouponScreen /></Page>} />
        <Route path="/productlist" element={<Page title="Manage Products"><ProductListScreen /></Page>} />
        <Route
          path="/productlist/pageNumber/:pageNumber"
          element={<Page title="Manage Products"><ProductListScreen /></Page>}
        />
        <Route path="/orderlist" element={<Page title="Admin Orders"><OrderListScreen /></Page>} />
        <Route path="/userlist" element={<Page title="Manage Users"><UserListScreen /></Page>} />
        <Route path="/user/:id/edit" element={<Page title="Edit User"><UserEditScreen /></Page>} />
        <Route path="/dashboard" element={<Page title="Admin Dashboard"><DashboardScreen /></Page>} />
        <Route path="/support" element={<Page title="Customer Support"><SupportScreen /></Page>} />
      </Route>

      <Route element={<PrivateRoute role="isSeller" />}>
        <Route path="/dashboard/seller" element={<Page title="Seller Dashboard"><DashboardScreen seller /></Page>} />
        <Route path="/productlist/seller/pageNumber/:pageNumber" element={<Page title="Seller Products"><ProductListScreen /></Page>} />
        <Route path="/productlist/seller" element={<Page title="Seller Products"><ProductListScreen /></Page>} />
        <Route path="/orderlist/seller" element={<Page title="Seller Orders"><OrderListScreen /></Page>} />
      </Route>

      <Route path="/" element={<Page title="Home"><HomeScreen /></Page>} />
      <Route path="*" element={<Page title="Page Not Found"><NotFound /></Page>} />
    </Routes>
  );
}
