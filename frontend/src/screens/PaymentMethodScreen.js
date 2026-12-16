import React, { useEffect, useState } from 'react';
import Axios from 'axios';
import { authConfig } from '../utils/api';
import { cash } from '../utils/checkout';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { savePaymentMethod } from '../actions/cartActions';
import CheckoutSteps from '../components/CheckoutSteps';

export default function PaymentMethodScreen() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const dispatch = useDispatch();

  const cart = useSelector((state) => state.cart);
  const { shippingAddress } = cart;

  const user = useSelector((state) => state.userSignin.userInfo);
  const [available, setAvailable] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('');

  useEffect(() => {
    if (!user || !shippingAddress.address) {
      navigate('/shipping' + search);
      return;
    }
    let active = true;
    Axios.get('/api/orders/methods', authConfig(user.token))
      .then(({ data }) => {
        if (!active) return;
        setAvailable(data);
        setPaymentMethod(data[cart.paymentMethod] ? cart.paymentMethod : Object.keys(data).find((key) => data[key]));
      })
      .catch(() => {
        if (!active) return;
        setAvailable({ [cash]: true });
        setPaymentMethod(cash);
      });
    return () => { active = false; };
  }, [cart.paymentMethod, navigate, search, shippingAddress.address, user]);

  const options = [
    ['paypal', 'PayPal', 'P', 'Pay securely using your PayPal account'],
    ['stripe', 'Stripe', 'S', 'Pay securely with your debit or credit card'],
    ['cod', cash, '$', 'Pay when your order arrives'],
  ];

  const submitHandler = (e) => {
    e.preventDefault();
    if (!available?.[paymentMethod]) return;
    dispatch(savePaymentMethod(paymentMethod));
    navigate('/placeorder' + search);
  };

  return (
    <div className="checkout-page">
      <CheckoutSteps step1 step2 step3 />
      <div className="checkout-header">
        <span className="section-label">CHECKOUT</span>
        <h1>Payment Method</h1>
        <p>Choose how you'd like to pay for your order.</p>
      </div>
      <div className="payment-card">
        <div className="payment-card-header">
          <div>
            <h2 id="payment-heading">Choose Payment Method</h2>
            <p>Select your preferred payment option.</p>
          </div>
          <div className="secure-badge">🔒 Secure Payment</div>
        </div>
        <form onSubmit={submitHandler}>
          <div role="radiogroup" aria-labelledby="payment-heading">
            {options.map(([id, method, icon, description]) => (
              <label key={id} className={'payment-option' + (paymentMethod === method ? ' selected' : '')}>
                <input type="radio" id={id} value={method} name="paymentMethod"
                  disabled={!available?.[method]} checked={paymentMethod === method}
                  onChange={() => setPaymentMethod(method)} />
                <div aria-hidden="true" className={'payment-icon ' + id + '-icon'}>{icon}</div>
                <div className="payment-info">
                  <strong>{method}</strong>
                  <span>{available && !available[method] ? 'Currently unavailable' : description}</span>
                </div>
                <div className="payment-check" aria-hidden="true">✓</div>
              </label>
            ))}
          </div>
          <button className="continue-button" type="submit" disabled={!available?.[paymentMethod]}>
            Continue to Place Order →
          </button>
        </form>
      </div>
      <div className="checkout-trust">
        🔒 Your payment information is protected with secure encryption.
      </div>
    </div>
  );
}
