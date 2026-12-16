import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { listUsers } from '../actions/userActions';
import { getErrorMessage } from '../utils/api';
import { business } from './api';

export function Suspension({ user }) {
  const { token } = useSelector((state) => state.userSignin.userInfo);
  const dispatch = useDispatch();
  const [saving, setSaving] = useState(false);
  const action = user.suspended ? 'Reactivate' : 'Suspend';
  async function change() {
    if (!window.confirm(action + ' ' + user.name + '?')) return;
    setSaving(true);
    try {
      await business(token, 'account/' + user._id, 'put', { suspended: !user.suspended });
      dispatch(listUsers());
    } catch (error) {
      window.alert(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }
  return <button disabled={saving} className="user-edit-button" onClick={change}>{action}</button>;
}

export function Application({ token }) {
  const [application, setApplication] = useState();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    business(token, 'application').then(setApplication).catch((e) => setError(getErrorMessage(e)));
  }, [token]);
  async function apply(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = Object.fromEntries(new FormData(event.currentTarget));
      setApplication(await business(token, 'application', 'post', data));
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="profile-info-card business" open={!!application?.status}>
      <summary>Sell on Amazona</summary>
      {error && <p role="alert">{error}</p>}
      {application && (application.status === 'Pending' ? <p>{application.name} · Pending approval</p> :
        <form onSubmit={apply}>
          {application.note && <p>Application declined · {application.note}</p>}
          <label>Store name<input required name="name" maxLength="100" defaultValue={application.name} /></label>
          <label>Store description<textarea required name="description" maxLength="500"
            defaultValue={application.description} /></label>
          <button disabled={busy}>Apply to sell</button>
        </form>)}
    </details>
  );
}
