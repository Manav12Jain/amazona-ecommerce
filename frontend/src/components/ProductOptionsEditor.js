import React from 'react';

function Rows({ title, hint, label, rows, onChange, children }) {
  return (
    <div className="product-edit-section option-editor">
      <div className="product-section-heading">
        <div>
          <h2>{title}</h2>
          <p>{hint}</p>
        </div>
      </div>
      {rows.map((row, index) => (
        <div key={row._id || index} className="option-row">
          {children(row, (changes) => onChange(
            rows.map((entry, i) => i === index ? { ...entry, ...changes } : entry)
          ))}
          <button type="button" className="delete-button"
            aria-label={`Remove ${label} ${index + 1}`}
            onClick={() => onChange(rows.filter((_, i) => i !== index))}>
            Remove
          </button>
        </div>
      ))}
      <button type="button" className="back-product-button"
        onClick={() => onChange([...rows, {}])}>
        + Add {label}
      </button>
    </div>
  );
}

function Field({ label, value, change, ...props }) {
  return (
    <div className="product-input-group">
      <label>
        {label}
        <input {...props} value={value ?? ''} onChange={(e) => change(e.target.value)} />
      </label>
    </div>
  );
}

export default function ProductOptionsEditor({ options, setOptions, uploading, upload }) {
  const { images, variants, specifications } = options;
  const update = (key) => (rows) => setOptions((prev) => ({ ...prev, [key]: rows }));

  return (
    <>
      <div className="product-edit-section option-editor">
        <div className="product-section-heading">
          <div>
            <h2>Additional images</h2>
            <p>The main product image appears first. Add more views by URL or upload.</p>
          </div>
        </div>
        {images.map((url, index) => (
          <div className="extra-image" key={index}>
            {url && <img src={url} alt={`Preview ${index + 1}`} />}
            <Field label={`Image URL ${index + 2}`} value={url}
              change={(value) => setOptions((prev) => ({
                ...prev,
                images: prev.images.map((entry, i) => i === index ? value : entry),
                variants: prev.variants.map((row) =>
                  url && row.image === url ? { ...row, image: value } : row
                ),
              }))} />
            <button type="button" className="delete-button"
              aria-label={`Remove image ${index + 2}`}
              onClick={() => update('images')(images.filter((_, i) => i !== index))}>
              Remove
            </button>
          </div>
        ))}
        <button type="button" className="back-product-button"
          onClick={() => update('images')([...images, ''])}>
          + Add image URL
        </button>
        <div className="product-input-group gallery-upload">
          <label htmlFor="galleryFiles">Upload additional images</label>
          <input type="file" multiple accept="image/*" id="galleryFiles"
            disabled={uploading} onChange={(e) => upload(e, true)} />
        </div>
      </div>

      <Rows title="Variants" label="variant" rows={variants} onChange={update('variants')}
        hint="Add one row per combination. Use the same fields in each row. Leave price blank to use the product price.">
        {(row, set) => (
          <>
            <Field label="Size" value={row.size} placeholder="M" change={(size) => set({ size })} />
            <Field label="Color" value={row.color} placeholder="Navy" change={(color) => set({ color })} />
            <Field label="Storage" value={row.storage} placeholder="128 GB" change={(storage) => set({ storage })} />
            <Field label="Price ($)" type="number" min="0" step="0.01"
              value={row.regularPrice} change={(regularPrice) => set({ regularPrice })} />
            <Field label="Stock" type="number" min="0" required
              value={row.countInStock} change={(countInStock) => set({ countInStock })} />
            <div className="product-input-group">
              <label>
                Image
                <select value={images.includes(row.image) ? row.image : ''}
                  onChange={(e) => set({ image: e.target.value })}>
                  <option value="">Main image</option>
                  {images.map((url, i) => url && (
                    <option key={i} value={url}>Image {i + 2}</option>
                  ))}
                </select>
              </label>
            </div>
          </>
        )}
      </Rows>

      <Rows title="Specifications" label="specification" rows={specifications}
        onChange={update('specifications')} hint="Add product details for the specifications table.">
        {(row, set) => (
          <>
            <Field label="Specification" required placeholder="Material" value={row.name}
              change={(name) => set({ name })} />
            <Field label="Value" required placeholder="Cotton" value={row.value}
              change={(value) => set({ value })} />
          </>
        )}
      </Rows>
    </>
  );
}
