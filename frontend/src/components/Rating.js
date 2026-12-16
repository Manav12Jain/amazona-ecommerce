import React from 'react';

function starClass(rating, position) {
  if (rating >= position) return 'fa fa-star';
  if (rating >= position - 0.5) return 'fa fa-star-half-o';
  return 'fa fa-star-o';
}

export default function Rating({ rating, numReviews, caption }) {
  return (
    <div className="rating">
      {[1, 2, 3, 4, 5].map((position) => (
        <span key={position}>
          <i className={starClass(rating, position)} />
        </span>
      ))}
      <span>{caption || numReviews + ' reviews'}</span>
    </div>
  );
}
