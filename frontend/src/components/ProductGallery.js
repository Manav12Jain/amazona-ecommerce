import React, { useRef, useState } from 'react';

export default function ProductGallery({ product, selectedImage }) {
  const images = [product.image, ...(product.images || [])];
  const [index, setIndex] = useState(() => Math.max(0, images.indexOf(selectedImage)));
  const [zoom, setZoom] = useState(false);
  const dialog = useRef(null);
  const viewport = useRef(null);
  const multiple = images.length > 1;

  const show = (next) => {
    setIndex((next + images.length) % images.length);
    setZoom(false);
  };

  const toggleZoom = (event) => {
    const panel = viewport.current;
    const rect = panel.getBoundingClientRect();
    const clicked = event.currentTarget === panel && event.detail;
    const x = clicked ? (event.clientX - rect.left) / rect.width : 0.5;
    const y = clicked ? (event.clientY - rect.top) / rect.height : 0.5;
    setZoom(!zoom);
    if (!zoom) {
      requestAnimationFrame(() => {
        panel.scrollLeft = x * panel.scrollWidth - panel.clientWidth / 2;
        panel.scrollTop = y * panel.scrollHeight - panel.clientHeight / 2;
      });
    }
  };

  const keys = (event) => {
    if (zoom || !multiple) return;
    if (event.key === 'ArrowRight') show(index + 1);
    if (event.key === 'ArrowLeft') show(index - 1);
  };

  return (
    <div className="product-image-section product-gallery">
      <button type="button" className="product-image-wrapper gallery-main"
        aria-label="Enlarge product image" onClick={() => dialog.current.showModal()}>
        <img src={images[index]} alt={product.name} className="product-detail-image" />
        <i className="fa fa-search-plus" aria-hidden="true" />
      </button>
      {multiple && (
        <div className="gallery-thumbnails" aria-label="Product images">
          {images.map((url, i) => (
            <button type="button" key={url} aria-label={`Show image ${i + 1}`}
              aria-pressed={i === index} onClick={() => show(i)}>
              <img src={url} alt="" />
            </button>
          ))}
        </div>
      )}
      <dialog ref={dialog} className="gallery-dialog" aria-label={product.name}
        onKeyDown={keys} onClose={() => setZoom(false)}>
        <div className="gallery-toolbar">
          {multiple && (
            <>
              <button type="button" aria-label="Previous image" onClick={() => show(index - 1)}>‹</button>
              <span aria-live="polite">{index + 1} / {images.length}</span>
              <button type="button" aria-label="Next image" onClick={() => show(index + 1)}>›</button>
            </>
          )}
          <button type="button" className="gallery-zoom" onClick={toggleZoom}>
            {zoom ? 'Zoom out' : 'Zoom in'}
          </button>
          <button type="button" aria-label="Close gallery" onClick={() => dialog.current.close()}>×</button>
        </div>
        <button ref={viewport} type="button" className="gallery-viewport"
          aria-label={zoom ? 'Show full image' : 'Magnify image'} aria-pressed={zoom}
          onClick={toggleZoom}>
          <img src={images[index]} alt={product.name} draggable="false" />
        </button>
      </dialog>
    </div>
  );
}
