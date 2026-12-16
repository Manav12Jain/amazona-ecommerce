import React from 'react';
import SaleClock from '../shopping/SaleClock';

export function Price({ item }) {
  const discounted = item.discount > 0 && item.originalPrice > item.price;
  return (
    <>
      ${discounted ? item.price.toFixed(2) : item.price}
      {discounted && (
        <span className="offer-details">
          <del>${item.originalPrice.toFixed(2)}</del>
          <span>{item.discount}% off</span>
        </span>
      )}
      {item.flash && <SaleClock sale={item.flash} />}
    </>
  );
}

export function Specifications({ rows }) {
  if (!rows?.length) return null;
  return (
    <table className="product-specifications">
      <caption>Product specifications</caption>
      <tbody>
        {rows.map(({ name, value }) => (
          <tr key={name}><th scope="row">{name}</th><td>{value}</td></tr>
        ))}
      </tbody>
    </table>
  );
}

const dimensions = ['size', 'color', 'storage'];

export function VariantPicker({ variants, selected, onSelect }) {
  if (!selected) return null;
  return (
    <div className="variant-picker">
      {dimensions.map((field) => {
        const values = [...new Set(variants.map((row) => row[field]).filter(Boolean))];
        if (!values.length) return null;
        return (
          <fieldset key={field}>
            <legend>{field[0].toUpperCase() + field.slice(1)}</legend>
            {values.map((value) => {
              const matches = variants.filter((row) => row[field] === value);
              const exact = matches.find((row) => dimensions.every((key) =>
                key === field || row[key] === selected[key]
              ));
              const next = exact || matches.find((row) => row.countInStock) || matches[0];
              return (
                <button type="button" key={value}
                  aria-pressed={selected[field] === value}
                  title={next.countInStock ? next.label : next.label + ' · Out of stock'}
                  className={next.countInStock ? '' : 'variant-sold-out'}
                  onClick={() => onSelect(next)}>
                  {value}
                </button>
              );
            })}
          </fieldset>
        );
      })}
    </div>
  );
}
