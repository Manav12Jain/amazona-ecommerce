import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';

const welcome = {
  label: 'WELCOME TO AMAZONA',
  title: 'Discover Your', accent: 'Perfect Style',
  text: 'Explore quality products from trusted sellers, all in one place.',
  action: 'Shop Now', target: '#featured-products',
};

export default function PromoBanner({ collections }) {
  const [index, setIndex] = useState(0);
  const touch = useRef(null);
  const slides = [...(collections.banners || []), welcome];
  if (collections.deals?.length) {
    slides.push({
      label: 'TODAY’S DEALS', title: 'Save up to', accent: collections.deals[0].discount + '%',
      text: 'Explore current discounts on in-stock products.',
      action: 'Shop deals', target: '/search/name/all?discount=1&availability=in',
    });
  }
  if (collections.arrivals?.length) {
    slides.push({
      label: 'NEW ARRIVALS', title: 'Just', accent: 'Arrived',
      text: 'Browse the latest additions to our collection.',
      action: 'See new arrivals', target: '#new-arrivals',
    });
  }
  if (collections.categories?.length) {
    slides.push({
      label: 'SHOP BY CATEGORY', title: 'Explore', accent: 'Departments',
      text: 'Go straight to the products you’re looking for.',
      action: 'Browse categories', target: '#shop-categories',
    });
  }
  const slide = slides[index] || welcome;
  const move = (step) => setIndex((index + step + slides.length) % slides.length);

  return (
    <section className="hero-section" aria-label="Store promotions" aria-roledescription="carousel"
      onTouchStart={(e) => { touch.current = e.touches[0]; }}
      onTouchEnd={(e) => {
        if (!touch.current) return;
        const dx = e.changedTouches[0].clientX - touch.current.clientX;
        const dy = e.changedTouches[0].clientY - touch.current.clientY;
        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1);
        touch.current = null;
      }}>
      <div className={slide._id ? 'hero-content custom-promo' : 'hero-content'} aria-live="polite">
        <span className="hero-small-text">{slide.label}</span>
        <h1>{slide.title}<span> {slide.accent}</span></h1>
        <p>{slide.text}</p>
        {slide.target.startsWith('#') ? (
          <a href={slide.target} className="hero-button">{slide.action}</a>
        ) : (
          <Link to={slide.target} className="hero-button">{slide.action}</Link>
        )}
      </div>
      {slides.length > 1 && (
        <div className={slides.length > 8 ? 'promo-controls compact-promos' : 'promo-controls'}>
          <button type="button" aria-label="Previous promotion" onClick={() => move(-1)}>‹</button>
          {slides.map((entry, i) => (
            <button key={entry._id || entry.label} type="button" aria-label={entry.label}
              aria-pressed={index === i} onClick={() => setIndex(i)}><span /></button>
          ))}
          <button type="button" aria-label="Next promotion" onClick={() => move(1)}>›</button>
        </div>
      )}
    </section>
  );
}
