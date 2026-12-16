import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { itemKey, productLink } from '../utils/cartItem';
import useBuyNow from '../utils/useBuyNow';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { createOrder } from '../actions/orderActions';
import CheckoutSteps from '../components/CheckoutSteps';
import { ORDER_CREATE_RESET } from '../constants/orderConstants';
import LoadingBox from '../components/LoadingBox';
import MessageBox from '../components/MessageBox';
import CheckoutOptions from '../components/CheckoutOptions';
import { cash, mixedCart, paymentIcon } from '../utils/checkout';
import ShippingDetails from '../components/ShippingDetails';

export default function PlaceOrderScreen() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const dispatch = useDispatch();

  const cart = useSelector((state) => state.cart);
  const { shippingAddress, paymentMethod } = cart;
  const user = useSelector((state) => state.userSignin.userInfo);
  const buyNow = useBuyNow(search);
  const cartItems = buyNow ? buyNow.items : cart.cartItems;

  const orderCreate = useSelector((state) => state.orderCreate);
  const { loading, success, error, order } = orderCreate;

  useEffect(() => {
    if (!user || !shippingAddress.address) {
      navigate('/shipping' + search);
    } else if (!paymentMethod) {
      navigate('/payment' + search);
    }
  }, [user, shippingAddress.address, paymentMethod, navigate, search]);

  const placeOrderHandler = (prices) => {
    dispatch(
      createOrder(
        {
          shippingAddress,
          paymentMethod,
          ...prices,
          orderItems: cartItems,
        },
        { preserveCart: Boolean(buyNow) }
      )
    );
  };

  useEffect(() => {
    if (success) {
      navigate(`/order/${order._id}`);
      // Keep success set until navigation commits so the cleared cart cannot
      // redirect the customer away from their new order.
      return () => { dispatch({ type: ORDER_CREATE_RESET }); };
    }
  }, [dispatch, navigate, order, success]);

  if (success || buyNow?.loading) return <LoadingBox />;
  if (buyNow?.error) {
    return (
      <MessageBox variant="danger">
        {buyNow.error} <Link to="/">Return to products</Link>
      </MessageBox>
    );
  }

  return (
    <div className="checkout-page">
      <CheckoutSteps step1 step2 step3 step4 />
      <div className="checkout-header">
        <span className="section-label">FINAL REVIEW</span>
        <h1>Place Your Order</h1>
        <p>Review your order details before placing your order.</p>
      </div>

      <div className="place-order-layout">
        <div className="place-order-details">
          <div className="review-card">
            <div className="review-card-header">
              <div>
                <div className="review-number">01</div>
                <div>
                  <h2>Shipping Address</h2>
                  <p>Delivery information</p>
                </div>
              </div>
            </div>

            <div className="review-content">
              <ShippingDetails address={shippingAddress} />
            </div>
          </div>

          <div className="review-card">
            <div className="review-card-header">
              <div>
                <div className="review-number">02</div>
                <div>
                  <h2>Payment Method</h2>
                  <p>Selected payment option</p>
                </div>
              </div>
            </div>

            <div className="payment-review">
              <div className="payment-review-icon">
                {paymentIcon(paymentMethod)}
              </div>
              <div>
                <strong>{paymentMethod}</strong>
                <p>{paymentMethod === cash ? 'Pay on arrival' : 'Secure payment'}</p>
              </div>
            </div>
          </div>

          <div className="review-card">
            <div className="review-card-header">
              <div>
                <div className="review-number">03</div>
                <div>
                  <h2>Order Items</h2>
                  <p>
                    {cartItems.length}{' '}
                    {cartItems.length === 1
                      ? 'product'
                      : 'products'}
                  </p>
                </div>
              </div>
            </div>

            <div className="order-items-list">
              {cartItems.map((item) => (
                <div className="review-item" key={itemKey(item)}>
                  <img src={item.image} alt={item.name} />
                  <div className="review-item-info">
                    <Link to={productLink(item)}>
                      {item.name}
                    </Link>
                    {mixedCart(cartItems) && <span>Sold by {item.seller?.seller?.name}</span>}
                    {item.variantLabel && <span>{item.variantLabel}</span>}
                    <span>{item.qty} × ${item.price}</span>
                  </div>
                  <strong>${(item.qty * item.price).toFixed(2)}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="place-order-summary">
          <div className="summary-title">
            <span className="section-label">YOUR ORDER</span>
            <h2>Order Summary</h2>
          </div>

          <CheckoutOptions items={cartItems} onSubmit={placeOrderHandler} loading={loading} />

          <div className="order-security">
            🔒 Secure & encrypted checkout
          </div>
          {loading && <LoadingBox />}
          {error && (
            <MessageBox variant="danger">{error}</MessageBox>
          )}
        </div>
      </div>
    </div>
  );
}
