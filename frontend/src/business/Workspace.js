import React, { useEffect, useState } from 'react';
import { listProductCategories } from '../actions/productActions';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import LoadingBox from '../components/LoadingBox';
import { getErrorMessage } from '../utils/api';
import { business } from './api';
import FlashSales from '../shopping/FlashSales';
import { useSaleRefresh } from '../shopping/SaleClock';
import Analytics from './Analytics';
import { Inventory, Upload } from './Inventory';
import { Approvals, Requests, Reviews, Categories, Banners } from './Management';

const panels = { Approvals, Reviews, Categories, Banners };

export default function Workspace({ seller, children }) {
  const dispatch = useDispatch();
  const { token } = useSelector((state) => state.userSignin.userInfo);
  const [tab, open] = useState(seller ? 'Analytics' : 'Overview');
  const [days, setDays] = useState('0');
  const [result, setResult] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, refresh] = useState(0);
  const scope = seller ? 'seller' : 'admin';
  const Panel = panels[tab];
  const path = Panel ? tab.toLowerCase() :
    ['Analytics', 'Inventory', 'Stock alerts', 'Flash sales'].includes(tab) ? 'analytics?scope=' + scope + '&days=' + days :
    ['Returns', 'Refunds'].includes(tab) ? 'requests?scope=' + scope : '';
  const saleRevision = useSaleRefresh();
  const data = result.path === path && result.revision === revision && result.token === token && result.data;

  useEffect(() => {
    let current = true;
    setError('');
    if (path) business(token, path).then((data) => {
      if (current) setResult({ data, path, revision, token });
    }).catch((e) => { if (current) setError(getErrorMessage(e)); });
    return () => { current = false; };
  }, [token, path, revision, saleRevision]);

  async function save(url, method, body) {
    setBusy(true);
    try {
      await business(token, url, method, body);
      if (url === 'categories' || url.startsWith('approve/product/')) dispatch(listProductCategories());
      refresh((n) => n + 1);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const tabs = seller ? ['Analytics', 'Inventory', 'Bulk upload', 'Returns', 'Flash sales'] :
    ['Overview', 'Analytics', 'Approvals', 'Inventory', 'Bulk upload', 'Categories', 'Banners', 'Reviews', 'Refunds', 'Flash sales'];
  return (
    <>
      <div className="business">
        <div className="biz-group biz-tabs">
          {tabs.map((label) => (
            <button key={label} disabled={busy} aria-pressed={label === (tab === 'Stock alerts' ? 'Inventory' : tab)}
              onClick={() => open(label)}>{label}</button>
          ))}
          {seller ? <Link to="/orderlist/seller">Orders</Link> :
            <><Link to="/coupons">Coupons</Link><Link to="/userlist">Users</Link></>}
        </div>
        {error && <p role="alert">{error} <button onClick={() => refresh((n) => n + 1)}>Reload</button></p>}
        {path && !data && !error && <LoadingBox />}
        {data && (
          <fieldset disabled={busy}>
            {Panel ? <Panel data={data} save={save} /> :
              tab === 'Analytics' ? <Analytics {...{ data, token, path, days, setDays, open }} /> :
              tab === 'Flash sales' ? <FlashSales inventory={data.inventory} token={token} onSaved={() => refresh((n) => n + 1)} /> :
              tab === 'Inventory' || tab === 'Stock alerts' ?
                <Inventory key={tab} inventory={data.inventory} mode={tab} seller={seller} /> :
                <Requests rows={data} seller={seller} />}
          </fieldset>
        )}
        {tab === 'Bulk upload' && <Upload token={token} open={open} />}
      </div>
      {tab === 'Overview' && children}
    </>
  );
}
