import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useLocation } from 'react-router-dom';
import { deleteOrder, listOrders } from '../actions/orderActions';
import { useOrderFilters, RequestLabel } from '../components/OrderFilters';
import { orderStatus, paymentStatus } from '../utils/orders';
import LoadingBox from '../components/LoadingBox';
import MessageBox from '../components/MessageBox';
import { ORDER_DELETE_RESET } from '../constants/orderConstants';

export default function OrderListScreen() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const sellerMode = pathname.indexOf('/seller') >= 0;

  const orderList = useSelector((state) => state.orderList);
  const { loading, error, orders = [] } = orderList;

  const orderDelete = useSelector((state) => state.orderDelete);
  const {
    loading: loadingDelete,
    error: errorDelete,
    success: successDelete,
  } = orderDelete;

  const userSignin = useSelector((state) => state.userSignin);
  const { userInfo } = userSignin;

  const dispatch = useDispatch();
  const { controls, visible } = useOrderFilters(orders);

  useEffect(() => {
    dispatch({ type: ORDER_DELETE_RESET });

    if (userInfo) {
      dispatch(
        listOrders({
          seller: sellerMode ? userInfo._id : '',
        })
      );
    }
  }, [dispatch, sellerMode, successDelete, userInfo]);

  const deleteHandler = (order) => {
    if (window.confirm('Are you sure you want to delete this order?')) {
      dispatch(deleteOrder(order._id));
    }
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const formatTime = (date) => {
    return new Date(date).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="orders-page">
      <div className="orders-header">
        <div className="orders-header-content">
          <span className="section-label">
            {sellerMode ? 'SELLER CENTER' : 'ADMIN PANEL'}
          </span>
          <h1>Order Management</h1>
          <p>View and manage all customer orders.</p>
        </div>

        <div className="orders-count">
          <strong>{visible.length}</strong>
          <span>Orders</span>
        </div>
      </div>
      {loadingDelete && <LoadingBox />}
      {errorDelete && (
        <MessageBox variant="danger">{errorDelete}</MessageBox>
      )}
      {controls}
      {loading ? (
        <LoadingBox />
      ) : error ? (
        <MessageBox variant="danger">{error}</MessageBox>
      ) : orders.length === 0 ? (
        <div className="orders-empty">
          <div className="orders-empty-icon">📦</div>
          <h2>No orders yet</h2>
          <p>There are no customer orders yet.</p>
          {!sellerMode && (
            <button
              className="primary"
              type="button"
              onClick={() => navigate('/')}
            >
              Start Shopping →
            </button>
          )}
        </div>
      ) : (
        <div className="orders-card">
          <div className="orders-table-header">
            <div>ORDER</div>
            <div>{sellerMode ? 'CUSTOMER' : 'CUSTOMER / DATE'}</div>
            <div>TOTAL</div>
            <div>PAYMENT</div>
            <div>DELIVERY</div>
            <div>ACTION</div>
          </div>
          {visible.map((order) => (
            <div className="order-row" key={order._id}>
              <div className="order-id">
                <span className="order-icon">#</span>
                <div>
                  <strong>{order._id.slice(-8)}</strong>
                  <span>Order ID</span>
                </div>
              </div>

              <div className={sellerMode ? 'order-date' : 'order-date admin-customer'}>
                <strong>{order.user?.name || 'Unknown'}</strong>
                <span>
                  {sellerMode
                    ? order.user?.email || ''
                    : formatDate(order.createdAt) + ' · ' + formatTime(order.createdAt)}
                </span>
              </div>

              <div className="order-total">${order.totalPrice.toFixed(2)}</div>
              <div>
                <span className={order.isPaid ? 'status-badge success' : 'status-badge pending'}>
                  {order.isPaid ? '✓ ' : '• '}{paymentStatus(order)}
                </span>
              </div>
              <div>
                <span className={order.isDelivered ? 'status-badge success' : 'status-badge processing'}>
                  {order.isDelivered ? '✓ ' : '• '}{orderStatus(order)}
                </span>
                <RequestLabel order={order} />
              </div>

              <div className="order-actions">
                <button
                  type="button"
                  className="order-details-button"
                  onClick={() => navigate(`/order/${order._id}`)}
                >
                  View Details →
                </button>
                {userInfo.isAdmin && sellerMode && (
                  <button
                    type="button"
                    className="order-delete-button"
                    onClick={() => deleteHandler(order)}
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
