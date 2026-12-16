import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { refreshAccount } from './actions/userActions';
import { loadUserCart } from './actions/cartActions';
import { listProductCategories } from './actions/productActions';
import AppRoutes from './AppRoutes';
import ChatBox from './components/ChatBox';
import { ShoppingLists } from './components/ShoppingLists';
import { DeliveryProvider } from './components/DeliveryLocation';
import { OffersProvider } from './components/AccountOffers';
import Navigation from './components/Navigation';

export default function App() {
  const { userInfo } = useSelector((state) => state.userSignin);
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(listProductCategories());
  }, [dispatch]);

  useEffect(() => {
    dispatch(loadUserCart());
    if (!userInfo) return;
    const refresh = () => dispatch(refreshAccount());
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [dispatch, userInfo]);

  return (
    <ShoppingLists key={userInfo?._id || 'guest'} user={userInfo}>
      <DeliveryProvider userId={userInfo?._id}>
        <OffersProvider token={userInfo?.token}>
          <BrowserRouter>
            <div className="grid-container">
              <Navigation userInfo={userInfo} />
              <main>
                <AppRoutes />
              </main>
              <footer className="row center">
                {userInfo && !userInfo.isAdmin && <ChatBox userInfo={userInfo} />}
                <div>All right reserved</div>{' '}
              </footer>
            </div>
          </BrowserRouter>
        </OffersProvider>
      </DeliveryProvider>
    </ShoppingLists>
  );
}
