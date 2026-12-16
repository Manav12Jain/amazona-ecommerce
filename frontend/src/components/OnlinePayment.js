import React, { useEffect, useState } from 'react';
import Axios from 'axios';
import ReactDOM from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { detailsOrder, payOrder } from '../actions/orderActions';
import { authConfig, getErrorMessage } from '../utils/api';
import MessageBox from './MessageBox';
import LoadingBox from './LoadingBox';

function PayPalButton(props) {
  const [Button] = useState(() => window.paypal.Buttons.driver('react', { React, ReactDOM }));
  return <Button {...props} style={{}} />;
}

export default function OnlinePayment({ order }) {
  const { search } = useLocation();
  const dispatch = useDispatch();
  const token = useSelector((state) => state.userSignin.userInfo.token);
  const { loading, error } = useSelector((state) => state.orderPay);
  const [clientId, setClientId] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const stripe = order.paymentMethod === 'Stripe';

  useEffect(() => {
    if (stripe) {
      if (new URLSearchParams(search).get('stripe') === 'success') dispatch(payOrder(order, {}));
      return;
    }
    let active = true;
    let script;
    const handleError = () => {
      if (active) setProblem('PayPal is unavailable. Reload the page to try again.');
    };
    Axios.get('/api/config/paypal').then(({ data }) => {
      if (!active) return;
      if (window.paypal) return setClientId(data);
      script = document.createElement('script');
      script.src = 'https://www.paypal.com/sdk/js?currency=USD&client-id=' + encodeURIComponent(data);
      script.onload = () => {
        if (!window.paypal) return handleError();
        if (active) setClientId(data);
      };
      script.onerror = handleError;
      document.body.appendChild(script);
    }).catch(handleError);
    return () => {
      active = false;
      if (script) script.remove();
    };
  }, [dispatch, order, search, stripe]);

  async function start() {
    setProblem('');
    const { data } = await Axios.post('/api/orders/' + order._id + '/payment-session', {}, authConfig(token));
    return data;
  }
  async function redirect() {
    setBusy(true);
    try {
      const session = await start();
      if (session.paid) dispatch(detailsOrder(order._id));
      else window.location.assign(session.url);
    } catch (err) {
      setProblem(getErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <div className="payment-box">
      <div className="payment-box-title">Complete your payment</div>
      {(problem || error) && <MessageBox variant="danger">{problem || error}</MessageBox>}
      {loading && <LoadingBox />}
      {stripe ? (
        <button type="button" className="save-product-button" disabled={loading || busy} onClick={redirect}>
          Pay with Stripe
        </button>
      ) : clientId && (
        <PayPalButton
          createOrder={async () => (await start()).id}
          onApprove={({ orderID }) => dispatch(payOrder(order, { orderID }))}
          onError={() => setProblem('Unable to complete PayPal payment. Please retry.')} />
      )}
    </div>
  );
}
