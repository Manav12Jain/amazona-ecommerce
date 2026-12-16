import Tracking from '../components/Tracking';
import BuyAgain from '../components/BuyAgain';
import { OrderRequests, Fulfillment, useOrderService } from '../components/OrderService';
import { orderMessage, orderStatus, paymentStatus } from '../utils/orders';
import { downloadInvoice } from '../utils/invoice';
import OnlinePayment from '../components/OnlinePayment';
import { cash, mixedCart, paymentIcon } from '../utils/checkout';
import { itemKey, productLink } from '../utils/cartItem';
import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';

import {
  deliverOrder,
  detailsOrder,
} from '../actions/orderActions';

import LoadingBox from '../components/LoadingBox';
import MessageBox from '../components/MessageBox';
import OrderTotals from '../components/OrderTotals';
import ShippingDetails from '../components/ShippingDetails';

import {
  ORDER_DELIVER_RESET,
  ORDER_PAY_RESET,
} from '../constants/orderConstants';

export default function OrderScreen() {
  const params = useParams();
  const { id: orderId } = params;


  const orderDetails = useSelector((state) => state.orderDetails);
  const { order, loading, error } = orderDetails;
  const service = useOrderService(order);

  const userSignin = useSelector((state) => state.userSignin);
  const { userInfo } = userSignin;

  const successPay = useSelector((state) => state.orderPay.success);

  const orderDeliver = useSelector((state) => state.orderDeliver);
  const {
    loading: loadingDeliver,
    error: errorDeliver,
    success: successDeliver,
  } = orderDeliver;

  const dispatch = useDispatch();

  useEffect(() => {
    dispatch({ type: ORDER_PAY_RESET });
    dispatch({ type: ORDER_DELIVER_RESET });
    dispatch(detailsOrder(orderId));
  }, [dispatch, orderId]);

  useEffect(() => {
    if (successPay || successDeliver) {
      dispatch({ type: ORDER_PAY_RESET });
      dispatch({ type: ORDER_DELIVER_RESET });
      dispatch(detailsOrder(orderId));
    }
  }, [dispatch, orderId, successPay, successDeliver]);

  const deliverHandler = () => {
    dispatch(deliverOrder(order._id));
  };

  if (loading || (!error && order?._id !== orderId)) {
    return <LoadingBox />;
  }

  if (error) {
    return (
      <div className="order-page">
        <MessageBox variant="danger">{error}</MessageBox>
      </div>
    );
  }

  return (
    <div className="order-page">
      <div className="order-header">
        <div>
          <span className="section-label">ORDER DETAILS</span>
          <h1>Order Details</h1>
          <p>Order #{order._id}</p>
        </div>
        <Link to="/" className="continue-shopping-link">
          ← Continue Shopping
        </Link>
      </div>

      <div className={'order-success-banner' + (order.cancelledAt ? ' cancelled' : '')}>
        <div className="success-icon">{order.cancelledAt ? '×' : '✓'}</div>
        <div>
          <h2>{orderStatus(order)}</h2>
          <p>{orderMessage(order)}</p>
        </div>
      </div>

      <div className="order-layout">
        <div className="order-main">
          <div className="order-section-card">
            <div className="order-section-header">
              <div className="order-section-title">
                <div className="order-number">01</div>
                <div>
                  <h2>Shipping Address</h2>
                  <span>Delivery information</span>
                </div>
              </div>
              <span
                className={
                  order.isDelivered
                    ? 'status-badge success'
                    : 'status-badge pending'
                }
              >
                {orderStatus(order)}
              </span>
            </div>

            <div className="order-divider"></div>

            <div className="shipping-details">
              <ShippingDetails address={order.shippingAddress} />
              {order.delivery === 'Express' && <p>Express delivery</p>}
              {order.giftWrap && <p>Gift wrapping requested</p>}
            </div>
            <Tracking order={order} />
            {order.isDelivered ? (
              <div className="order-status success-status">
                ✓ Delivered {new Date(order.deliveredAt).toLocaleString()}
              </div>
            ) : null}
          </div>

          <div className="order-section-card">
            <div className="order-section-header">
              <div className="order-section-title">
                <div className="order-number">02</div>
                <div>
                  <h2>Payment Method</h2>
                  <span>Selected payment option</span>
                </div>
              </div>
              <span
                className={
                  order.isPaid
                    ? 'status-badge success'
                    : 'status-badge pending'
                }
              >
                {paymentStatus(order)}
              </span>
            </div>

            <div className="order-divider"></div>

            <div className="payment-method-display">
              <div className="payment-method-icon">
                {paymentIcon(order.paymentMethod)}
              </div>
              <div>
                <strong>{order.paymentMethod}</strong>
                <span>
                  {order.cancelledAt ? paymentStatus(order) : order.isPaid
                    ? 'Paid ' + new Date(order.paidAt).toLocaleString()
                    : order.paymentMethod === cash ? 'Pay on arrival' : 'Payment required'}
                </span>
              </div>
            </div>
            {!order.cancelledAt && !order.isPaid && order.paymentMethod !== cash && userInfo?._id === order.user && (
              <OnlinePayment key={order._id} order={order} />
            )}
          </div>

          <div className="order-section-card">
            <div className="order-section-header">
              <div className="order-section-title">
                <div className="order-number">03</div>
                <div>
                  <h2>Order Items</h2>
                  <span>
                    {order.orderItems.length}{' '}
                    {order.orderItems.length === 1
                      ? 'product'
                      : 'products'}
                  </span>
                </div>
              </div>
            </div>

            <div className="order-divider"></div>

            <div className="order-items">
              {order.orderItems.map((item) => (
                <div className="order-item" key={itemKey(item)}>
                  <Link to={productLink(item)}>
                    <img src={item.image} alt={item.name} />
                  </Link>
                  <div className="order-item-info">
                    <Link
                      to={productLink(item)}
                      className="order-item-name"
                    >
                      {item.name}
                    </Link>
                    {mixedCart(order.orderItems) && <span>Sold by {item.sellerName}</span>}
                    {item.variantLabel && <span>{item.variantLabel}</span>}
                    <span>Quantity: {item.qty}</span>
                    {service.owner && order.orderItems.length > 1 && <BuyAgain items={[item]} />}
                  </div>
                  <div className="order-item-price">
                    ${(item.qty * item.price).toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
            <OrderRequests service={service} />
          </div>
        </div>

        <aside className="order-summary-card">
          <span className="section-label">YOUR ORDER</span>
          <h2>Order Summary</h2>

          <OrderTotals {...order} />
          {order.refundedPrice > 0 && (
            <div className="summary-row"><span>Refunded</span><strong>${order.refundedPrice.toFixed(2)}</strong></div>
          )}
          {!order.sellerView && (
            <div className="order-tools">
              <button className="list-link invoice-download" type="button"
                onClick={() => downloadInvoice(order)}>Download PDF invoice</button>
              {service.owner && <BuyAgain items={order.orderItems} />}
            </div>
          )}
          <Fulfillment service={service} />

          {userInfo &&
            userInfo.isAdmin &&
            (order.isPaid || order.paymentMethod === cash) &&
            !order.isDelivered && !order.cancelledAt && (
              <div className="admin-delivery-box">
                <span>ADMIN ACTION</span>
                {loadingDeliver && <LoadingBox />}
                {errorDeliver && (
                  <MessageBox variant="danger">{errorDeliver}</MessageBox>
                )}
                <button
                  type="button"
                  className="admin-deliver-button"
                  disabled={service.busy || loadingDeliver}
                  onClick={deliverHandler}
                >
                  {order.isPaid ? '✓ Mark as Delivered' : 'Confirm cash collected and delivered'}
                </button>
              </div>
            )}
          <div className="secure-checkout">
            🔒 Secure & encrypted checkout
          </div>
        </aside>
      </div>
    </div>
  );
}
