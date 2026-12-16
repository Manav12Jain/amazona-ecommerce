import React from 'react';
import { useNavigate } from 'react-router-dom';
import useCatalogData from '../utils/useCatalogData';

export default function SearchFilters({ values, url }) {
  const { data } = useCatalogData('facets');
  const navigate = useNavigate();
  const fields = [
    ['brand', 'Brand', data?.brands || []],
    ['size', 'Size', data?.sizes || []],
    ['discount', 'Discount', ['1', '10', '20', '30', '40', '50', '70']],
    ['availability', 'Availability', ['in', 'out']],
  ];
  const label = (key, value) => {
    if (key === 'discount') return value === '1' ? 'All deals' : value + '% off or more';
    if (key === 'availability') return value === 'in' ? 'In stock' : 'Out of stock';
    return value;
  };
  return (
    <div className="extra-filters">
      {fields.map(([key, title, choices]) => (
        <label key={key}>
          {title}
          <select value={values[key]} disabled={!choices.length && !values[key]}
            onChange={(e) => navigate(url({ [key]: e.target.value }))}>
            <option value="">Any</option>
            {[...new Set([...choices, values[key]])].filter(Boolean).map((value) => (
              <option key={value} value={value}>{label(key, value)}</option>
            ))}
          </select>
        </label>
      ))}
      <button type="button" className="list-link"
        onClick={() => navigate(url({
          brand: '', size: '', discount: '', availability: '',
          category: 'all', rating: 0, min: 0, max: 0,
        }))}>
        Clear filters
      </button>
    </div>
  );
}
