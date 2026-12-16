import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { readPreference, savePreference } from '../utils/discovery';

const DeliveryContext = createContext({});
export const useDelivery = () => useContext(DeliveryContext);
const guestKey = 'deliveryLocation_guest';

export function DeliveryProvider({ userId, children }) {
  const key = 'deliveryLocation_' + (userId || 'guest');
  const [destination, setDestination] = useState(() =>
    readPreference(key, null) || readPreference(guestKey, null)
  );
  const dialog = useRef(null);

  useEffect(() => {
    savePreference(key, destination);
    if (userId) savePreference(guestKey, null);
  }, [key, userId, destination]);

  const save = (event) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setDestination({
      city: fields.get('city').trim(),
      postalCode: fields.get('postalCode').trim().toUpperCase(),
    });
    dialog.current.close();
  };

  const open = () => {
    dialog.current.querySelector('form').reset();
    dialog.current.showModal();
  };

  return (
    <DeliveryContext.Provider value={{ destination, open }}>
      {children}
      <dialog className="delivery-dialog" ref={dialog} aria-labelledby="delivery-title">
        <form onSubmit={save} key={JSON.stringify(destination)}>
          <div className="row">
            <h2 id="delivery-title">Delivery location</h2>
            <button className="list-link" type="button" aria-label="Close location"
              onClick={() => dialog.current.close()}>×</button>
          </div>
          <p>We’ll use this location to fill in empty delivery fields at checkout.</p>
          <label htmlFor="delivery-city">City (optional)</label>
          <input id="delivery-city" name="city" autoComplete="address-level2"
            maxLength="80" defaultValue={destination?.city || ''} />
          <label htmlFor="delivery-code">PIN or postal code</label>
          <input id="delivery-code" name="postalCode" autoComplete="postal-code" required
            pattern="[A-Za-z0-9]([A-Za-z0-9 ]|-){1,10}[A-Za-z0-9]"
            title="Enter a 3 to 12 character PIN or postal code"
            maxLength="12" defaultValue={destination?.postalCode || ''} />
          <div className="row">
            {destination && (
              <button type="button" className="list-link"
                onClick={() => { setDestination(null); dialog.current.close(); }}>
                Clear location
              </button>
            )}
            <button type="submit" className="save-product-button">Use location</button>
          </div>
        </form>
      </dialog>
    </DeliveryContext.Provider>
  );
}

export function DeliveryButton({ onOpen }) {
  const { destination, open } = useDelivery();
  const label = destination ? [destination.city, destination.postalCode].filter(Boolean).join(' ') : '';
  return (
    <button className="delivery-button" type="button"
      onClick={() => { onOpen?.(); open(); }} title={label || 'Choose delivery location'}>
      <i className="fa fa-map-marker" aria-hidden="true" />
      <span>{label ? 'Deliver to ' + label : 'Set delivery location'}</span>
    </button>
  );
}
