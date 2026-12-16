import Workspace from '../business/Workspace';
import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import GoogleChart from 'react-google-charts';
import ExternalWidget from '../components/ExternalWidget';
import { summaryOrder } from '../actions/orderActions';
import LoadingBox from '../components/LoadingBox';
import MessageBox from '../components/MessageBox';

function Chart(props) {
  // The script loader caches download errors for the lifetime of the document.
  const fallback = (
    <MessageBox>
      <span role="alert">This chart couldn’t load.</span>{' '}
      <button className="list-link" type="button" onClick={() => window.location.reload()}>
        Reload dashboard
      </button>
    </MessageBox>
  );
  return (
    <ExternalWidget fallback={fallback}>
      {(ready, fail) => (
        <GoogleChart {...props} errorElement={fallback} chartEvents={[
          { eventName: 'ready', callback: ready },
          { eventName: 'error', callback: fail },
        ]} />
      )}
    </ExternalWidget>
  );
}

export default function DashboardScreen({ seller = false }) {
  const orderSummary = useSelector((state) => state.orderSummary);
  const { loading, summary, error } = orderSummary;

  const dispatch = useDispatch();

  useEffect(() => {
    if (!seller) dispatch(summaryOrder());
  }, [dispatch, seller]);

  if (seller) return (
    <div className="admin-dashboard">
      <div className="dashboard-header">
        <div>
          <div className="dashboard-eyebrow">SELLER PANEL</div>
          <h1>Dashboard</h1>
          <p>Sales, inventory and customer returns for your store.</p>
        </div>
      </div>
      <Workspace seller />
    </div>
  );

  return (
    <div className="admin-dashboard">
      <div className="dashboard-header">
        <div>
          <div className="dashboard-eyebrow">ADMIN PANEL</div>
          <h1>Dashboard</h1>
          <p>Overview of your store performance and activity.</p>
        </div>

        <div className="dashboard-badge">
          <i className="fa fa-bar-chart"></i>
          Store Overview
        </div>
      </div>
      <Workspace>
      {loading ? (
        <LoadingBox />
      ) : error ? (
        <MessageBox variant="danger">{error}</MessageBox>
      ) : (
        <>
          <div className="dashboard-summary">
            <div className="dashboard-card">
              <div className="dashboard-card-top">
                <div>
                  <p className="dashboard-card-label">TOTAL USERS</p>
                  <h2>
                    {summary.users && summary.users[0]
                      ? summary.users[0].numUsers
                      : 0}
                  </h2>
                </div>
                <div className="dashboard-icon users-icon">
                  <i className="fa fa-users"></i>
                </div>
              </div>

              <div className="dashboard-card-footer">
                <span>Registered customers</span>
              </div>
            </div>

            <div className="dashboard-card">
              <div className="dashboard-card-top">
                <div>
                  <p className="dashboard-card-label">TOTAL ORDERS</p>
                  <h2>
                    {summary.orders && summary.orders[0]
                      ? summary.orders[0].numOrders
                      : 0}
                  </h2>
                </div>
                <div className="dashboard-icon orders-icon">
                  <i className="fa fa-shopping-cart"></i>
                </div>
              </div>

              <div className="dashboard-card-footer">
                <span>Total orders placed</span>
              </div>
            </div>

            <div className="dashboard-card">
              <div className="dashboard-card-top">
                <div>
                  <p className="dashboard-card-label">TOTAL SALES</p>
                  <h2>
                    $
                    {summary.orders && summary.orders[0]
                      ? summary.orders[0].totalSales.toFixed(2)
                      : '0.00'}
                  </h2>
                </div>
                <div className="dashboard-icon sales-icon">
                  <i className="fa fa-money"></i>
                </div>
              </div>

              <div className="dashboard-card-footer">
                <span>Total revenue generated</span>
              </div>
            </div>
          </div>

          <div className="dashboard-section">
            <div className="dashboard-section-header">
              <div>
                <div className="dashboard-section-eyebrow">PERFORMANCE</div>
                <h2>Sales Overview</h2>
                <p>Daily sales performance of your store.</p>
              </div>

              <div className="section-icon">
                <i className="fa fa-line-chart"></i>
              </div>
            </div>

            <div className="chart-container">
              {summary.dailyOrders &&
              summary.dailyOrders.length === 0 ? (
                <MessageBox>No Sale</MessageBox>
              ) : (
                <Chart
                  width="100%"
                  height="400px"
                  chartType="AreaChart"
                  loader={<div>Loading Chart...</div>}
                  data={[
                    ['Date', 'Sales'],
                    ...(summary.dailyOrders || []).map((x) => [
                      x._id,
                      x.sales,
                    ]),
                  ]}
                  options={{
                    legend: { position: 'none' },
                    chartArea: {
                      left: 60,
                      top: 30,
                      right: 30,
                      bottom: 60,
                      width: '90%',
                      height: '80%',
                    },
                    hAxis: {
                      title: 'Date',
                    },
                    vAxis: {
                      title: 'Sales ($)',
                      minValue: 0,
                    },
                    areaOpacity: 0.15,
                    lineWidth: 3,
                  }}
                />
              )}
            </div>
          </div>

          <div className="dashboard-section">
            <div className="dashboard-section-header">
              <div>
                <div className="dashboard-section-eyebrow">INVENTORY</div>
                <h2>Product Categories</h2>
                <p>Distribution of products across categories.</p>
              </div>

              <div className="section-icon">
                <i className="fa fa-pie-chart"></i>
              </div>
            </div>

            <div className="chart-container category-chart">
              {summary.productCategories &&
              summary.productCategories.length === 0 ? (
                <MessageBox>No Category</MessageBox>
              ) : (
                <Chart
                  width="100%"
                  height="400px"
                  chartType="PieChart"
                  loader={<div>Loading Chart...</div>}
                  data={[
                    ['Category', 'Products'],
                    ...(summary.productCategories || []).map((x) => [
                      x._id,
                      x.count,
                    ]),
                  ]}
                  options={{
                    pieHole: 0.35,
                    legend: {
                      position: 'right',
                    },
                    chartArea: {
                      left: 20,
                      top: 20,
                      right: 20,
                      bottom: 20,
                      width: '90%',
                      height: '90%',
                    },
                  }}
                />
              )}
            </div>
          </div>
        </>
      )}
      </Workspace>
    </div>
  );
}
