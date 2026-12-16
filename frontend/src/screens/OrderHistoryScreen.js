import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { listOrderMine } from '../actions/orderActions';
import { useOrderFilters, RequestLabel } from '../components/OrderFilters';
import { orderStatus, paymentStatus } from '../utils/orders';
import BuyAgain from '../components/BuyAgain';
import LoadingBox from '../components/LoadingBox';
import MessageBox from '../components/MessageBox';

export default function OrderHistoryScreen() {
  const navigate = useNavigate();

  const orderMineList = useSelector((state) => state.orderMineList);
  const { loading, error, orders } = orderMineList;

  const dispatch = useDispatch();
  const { controls, visible } = useOrderFilters(orders);

  useEffect(() => {
    dispatch(listOrderMine());
  }, [dispatch]);

  return (
    <div className="order-history-page">
      <div className="order-history-header">
        <div>
          <span className="section-label">YOUR ACCOUNT</span>
          <h1>My Orders</h1>
          <p>Track and manage your recent orders.</p>
        </div>

        <div className="order-count">
          <strong>{visible.length}</strong>
          <span>Orders</span>
        </div>
      </div>
      {controls}
      {loading ? (
        <LoadingBox />
      ) : error ? (
        <MessageBox variant="danger">{error}</MessageBox>
      ) : orders.length === 0 ? (
        /* EMPTY STATE */
        <div className="order-history-empty">
          <div className="empty-order-icon">📦</div>
          <h2>No orders yet</h2>
          <p>You haven't placed any orders yet.</p>
          <button
            type="button"
            className="primary"
            onClick={() => navigate('/')}
          >
            Start Shopping →
          </button>
        </div>
      ) : (
        /* ORDERS */
        <div className="order-history-card">
          <div className="order-history-table-header">
            <div>ORDER</div>
            <div>DATE</div>
            <div>TOTAL</div>
            <div>PAYMENT</div>
            <div>DELIVERY</div>
            <div>ACTION</div>
          </div>
          {visible.map((order) => (
            <div className="order-history-row" key={order._id}>
              <div className="history-order-id">
                <div className="history-order-icon">#</div>
                <div>
                  <strong>{order._id.slice(-8)}</strong>
                  <span>Order ID</span>
                </div>
              </div>

              <div className="history-date">
                <strong>
                  {new Date(
                    order.createdAt
                  ).toLocaleDateString()}
                </strong>
                <span>
                  {new Date(
                    order.createdAt
                  ).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              <div className="history-total">${order.totalPrice.toFixed(2)}</div>
              <div>
                <span className={order.isPaid ? 'history-status paid' : 'history-status unpaid'}>
                  {order.isPaid ? '✓ ' : '• '}{paymentStatus(order)}
                </span>
              </div>
              <div>
                <span className={order.isDelivered ? 'history-status delivered' : 'history-status processing'}>
                  {order.isDelivered ? '✓ ' : '• '}{orderStatus(order)}
                </span>
                <RequestLabel order={order} />
              </div>
              <div>
                <button
                  type="button"
                  className="history-details-button"
                  onClick={() => navigate(`/order/${order._id}`)}
                >
                  View Details →
                </button>
                <BuyAgain items={order.orderItems} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
