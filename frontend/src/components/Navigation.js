import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useMatch } from 'react-router-dom';
import { signout } from '../actions/userActions';
import LoadingBox from './LoadingBox';
import MessageBox from './MessageBox';
import { Heart } from './WishlistButton';
import { useLists } from './ShoppingLists';
import { categoryPath } from '../utils/discovery';
import { DeliveryButton } from './DeliveryLocation';
import { useOffers } from './AccountOffers';
import SearchBox from './SearchBox';

function BrandLink() {
  return <Link className="brand" to="/">amazona</Link>;
}

export default function Navigation({ userInfo }) {
  const signIn = useMatch('/signin');
  const register = useMatch('/register');

  if (signIn || register) {
    return (
      <header className="row auth-header">
        <BrandLink />
      </header>
    );
  }

  return <StoreNavigation userInfo={userInfo} />;
}

function StoreNavigation({ userInfo }) {
  const { unread } = useOffers();
  const { wishlist } = useLists();
  const [sidebarIsOpen, setSidebarIsOpen] = useState(false);
  const opener = useRef(null);
  const closeButton = useRef(null);
  const closeSidebar = () => {
    setSidebarIsOpen(false);
    opener.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!sidebarIsOpen) return;
    closeButton.current?.focus({ preventScroll: true });
    const escape = (event) => {
      if (event.key === 'Escape' && !event.defaultPrevented) closeSidebar();
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [sidebarIsOpen]);
  const { cartItems } = useSelector((state) => state.cart);
  const { loading, error, categories } = useSelector(
    (state) => state.productCategoryList
  );
  const dispatch = useDispatch();
  const signoutHandler = () => dispatch(signout());

  return (
    <>
      <header className="row">
        <div>
          <button
            type="button"
            className="open-sidebar"
            ref={opener}
            aria-label="Open categories"
            aria-expanded={sidebarIsOpen}
            aria-controls="category-sidebar"
            onClick={() => setSidebarIsOpen(true)}
          >
            <i className="fa fa-bars"></i>
          </button>
          <BrandLink />
          <DeliveryButton />
        </div>
        <SearchBox userId={userInfo?._id} />
        <div>
          <Link
            to="/wishlist"
            className={userInfo?.isSeller || userInfo?.isAdmin ? 'wishlist-nav with-role' : 'wishlist-nav'}
            title="Wishlist"
            aria-label="Wishlist"
          >
            <Heart filled={wishlist.length > 0} />
          </Link>
          <Link to="/cart">
            Cart
            {cartItems.length > 0 && (
              <span className="badge">{cartItems.length}</span>
            )}
          </Link>
          {userInfo ? (
            <div className="dropdown">
              <Link to="#">
                {userInfo.name}{unread > 0 && <span className="price-dot" aria-label={unread + ' price drops'} />} <i className="fa fa-caret-down"></i>{' '}
              </Link>
              <ul className="dropdown-content">
                <li>
                  <Link to="/profile">User Profile</Link>
                </li>
                <li>
                  <Link to="/orderhistory">Order History</Link>
                </li>
                <li>
                  <Link to="/addresses">Saved Addresses</Link>
                </li>
                <li>
                  <Link to="/rewards">Rewards &amp; alerts{unread > 0 && ' (' + unread + ')'}</Link>
                </li>
                <li>
                  <Link to="#signout" onClick={signoutHandler}>
                    Sign Out
                  </Link>
                </li>
              </ul>
            </div>
          ) : (
            <Link to="/signin">Sign In</Link>
          )}
          {userInfo && userInfo.isSeller && (
            <div className="dropdown">
              <Link to="#admin">
                Seller <i className="fa fa-caret-down"></i>
              </Link>
              <ul className="dropdown-content">
                <li>
                  <Link to="/dashboard/seller">Dashboard</Link>
                </li>
                <li>
                  <Link to="/productlist/seller">Products</Link>
                </li>
                <li>
                  <Link to="/orderlist/seller">Orders</Link>
                </li>
              </ul>
            </div>
          )}
          {userInfo && userInfo.isAdmin && (
            <div className="dropdown">
              <Link to="#admin">
                Admin <i className="fa fa-caret-down"></i>
              </Link>
              <ul className="dropdown-content">
                <li>
                  <Link to="/dashboard">Dashboard</Link>
                </li>
                <li>
                  <Link to="/productlist">Products</Link>
                </li>
                <li>
                  <Link to="/orderlist">Orders</Link>
                </li>
                <li>
                  <Link to="/coupons">Coupons</Link>
                </li>
                <li>
                  <Link to="/userlist">Users</Link>
                </li>
                <li>
                  <Link to="/support">Support</Link>
                </li>
              </ul>
            </div>
          )}
        </div>
      </header>
      <aside id="category-sidebar" aria-label="Categories" className={sidebarIsOpen ? 'open' : ''}
        inert={sidebarIsOpen ? undefined : ''}>
        <ul className="categories">
          <li>
            <strong>Categories</strong>
            <button
              ref={closeButton}
              aria-label="Close categories"
              onClick={closeSidebar}
              className="close-sidebar"
              type="button"
            >
              <i className="fa fa-close"></i>
            </button>
          </li>
          {loading ? (
            <LoadingBox />
          ) : error ? (
            <MessageBox variant="danger">{error}</MessageBox>
          ) : (
            categories.map((c) => (
              <li key={c}>
                <Link
                  to={categoryPath(c)}
                  onClick={closeSidebar}
                >
                  {c}
                </Link>
              </li>
            ))
          )}
          <li>
            <Link to="/assistant" onClick={closeSidebar}>Shopping assistant</Link>
          </li>
          <li className="delivery-menu">
            <DeliveryButton onOpen={closeSidebar} />
          </li>
          <li className="wishlist-menu">
            <Link to="/wishlist" onClick={closeSidebar}>
              <Heart filled={wishlist.length > 0} /> Wishlist ({wishlist.length})
            </Link>
          </li>
        </ul>
      </aside>
    </>
  );
}
