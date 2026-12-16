import React from 'react';

export default function ShippingDetails({ address }) {
  return (
    <>
      <strong>{address.fullName}</strong>
      <p>
        {address.address}
        <br />
        {address.city},{' '}
        {address.postalCode}
        <br />
        {address.country}
      </p>
    </>
  );
}
