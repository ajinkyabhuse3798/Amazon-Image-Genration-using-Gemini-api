'use client';

import { useState, FormEvent } from 'react';
import type { ProductInput, BrandKit, GenderTarget } from '@/types';

interface ProductFormProps {
  previewUrl: string;
  brandKit: BrandKit;
  onSubmit: (input: Omit<ProductInput, 'uploadedImagePath' | 'submittedAt'>) => void;
  onBack: () => void;
}

export default function ProductForm({ previewUrl, brandKit, onSubmit, onBack }: ProductFormProps) {
  const [productName, setProductName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [genderTarget, setGenderTarget] = useState<GenderTarget>('unisex');
  const [bottleSize, setBottleSize] = useState('');
  const [topNotes, setTopNotes] = useState('');
  const [middleNotes, setMiddleNotes] = useState('');
  const [baseNotes, setBaseNotes] = useState('');
  const [vibeKeywords, setVibeKeywords] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const parseCommaList = (value: string): string[] => {
    return value
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    onSubmit({
      productName,
      brandName: brandName || undefined,
      genderTarget,
      bottleSize,
      topNotes: parseCommaList(topNotes),
      middleNotes: parseCommaList(middleNotes),
      baseNotes: parseCommaList(baseNotes),
      vibeKeywords: parseCommaList(vibeKeywords),
    });
  };

  const addVibe = (vibe: string) => {
    const current = vibeKeywords.split(',').map(s => s.trim()).filter(s => s);
    if (!current.includes(vibe)) {
      setVibeKeywords([...current, vibe].join(', '));
    }
  };

  return (
    <form onSubmit={handleSubmit} className="product-form">
      {/* Brand Kit Preview Card */}
      <div className="card brandkit-card">
        <div className="brandkit-preview">
          <div className="brandkit-image-wrapper">
            <img src={previewUrl} alt="Product preview" className="brandkit-image" />
          </div>
          <div className="brandkit-info">
            <div className="brandkit-header">
              <div className="brandkit-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="13.5" cy="6.5" r="0.5" fill="currentColor" />
                  <circle cx="17.5" cy="10.5" r="0.5" fill="currentColor" />
                  <circle cx="8.5" cy="7.5" r="0.5" fill="currentColor" />
                  <circle cx="6.5" cy="12.5" r="0.5" fill="currentColor" />
                  <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.555C21.965 6.012 17.461 2 12 2z" />
                </svg>
              </div>
              <div>
                <h3 className="brandkit-title">AI-Extracted Brand Kit</h3>
                <p className="brandkit-subtitle">Colors and style detected from your product</p>
              </div>
            </div>

            <div className="brandkit-colors">
              <span className="brandkit-label">Color Palette</span>
              <div className="color-swatches">
                {brandKit.colorPalette.map((color, i) => (
                  <div key={i} className="color-swatch-wrapper">
                    <div className="color-swatch" style={{ background: color }} title={color} />
                    <span className="color-hex">{color}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="brandkit-style">
              <span className="brandkit-label">Style Flags</span>
              <div className="style-tags">
                {brandKit.styleFlags.map((flag, i) => (
                  <span key={i} className="style-tag">{flag}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Product Information */}
      <div className="card">
        <div className="card-header">
          <div className="card-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
              <line x1="7" y1="7" x2="7.01" y2="7" />
            </svg>
          </div>
          <div>
            <h2 className="card-title">Product Information</h2>
            <p className="card-subtitle">Enter your fragrance details</p>
          </div>
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label className="form-label" htmlFor="productName">
              Product Name <span className="required">*</span>
            </label>
            <input
              id="productName"
              type="text"
              className="form-input"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="e.g., Midnight Rose EDP"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="brandName">
              Brand Name
            </label>
            <input
              id="brandName"
              type="text"
              className="form-input"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="e.g., Luxe Fragrances"
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="genderTarget">
              Target Audience <span className="required">*</span>
            </label>
            <div className="select-wrapper">
              <select
                id="genderTarget"
                className="form-select"
                value={genderTarget}
                onChange={(e) => setGenderTarget(e.target.value as GenderTarget)}
                required
              >
                <option value="female">For Her</option>
                <option value="male">For Him</option>
                <option value="unisex">Unisex</option>
              </select>
              <svg className="select-arrow" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="6,9 12,15 18,9" />
              </svg>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="bottleSize">
              Bottle Size <span className="required">*</span>
            </label>
            <input
              id="bottleSize"
              type="text"
              className="form-input"
              value={bottleSize}
              onChange={(e) => setBottleSize(e.target.value)}
              placeholder="e.g., 100ml / 3.4 fl oz"
              required
            />
          </div>
        </div>
      </div>

      {/* Fragrance Notes */}
      <div className="card">
        <div className="card-header">
          <div className="card-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>
          <div>
            <h2 className="card-title">Fragrance Notes</h2>
            <p className="card-subtitle">Describe the scent pyramid</p>
          </div>
        </div>

        <div className="notes-section">
          <div className="note-group top-notes">
            <div className="note-header">
              <div className="note-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2L2 7l10 5 10-5-10-5z" />
                  <path d="M2 17l10 5 10-5" />
                  <path d="M2 12l10 5 10-5" />
                </svg>
              </div>
              <span className="note-type">Top Notes</span>
              <span className="note-desc">First impression (0-30 min)</span>
            </div>
            <input
              type="text"
              className="form-input"
              value={topNotes}
              onChange={(e) => setTopNotes(e.target.value)}
              placeholder="bergamot, pink pepper, grapefruit"
              required
            />
          </div>

          <div className="note-group middle-notes">
            <div className="note-header">
              <div className="note-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
              </div>
              <span className="note-type">Heart Notes</span>
              <span className="note-desc">The soul (30 min - 4 hrs)</span>
            </div>
            <input
              type="text"
              className="form-input"
              value={middleNotes}
              onChange={(e) => setMiddleNotes(e.target.value)}
              placeholder="rose, jasmine, peony"
              required
            />
          </div>

          <div className="note-group base-notes">
            <div className="note-header">
              <div className="note-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                </svg>
              </div>
              <span className="note-type">Base Notes</span>
              <span className="note-desc">The foundation (4+ hrs)</span>
            </div>
            <input
              type="text"
              className="form-input"
              value={baseNotes}
              onChange={(e) => setBaseNotes(e.target.value)}
              placeholder="musk, amber, sandalwood"
              required
            />
          </div>
        </div>
      </div>

      {/* Vibe & Style */}
      <div className="card">
        <div className="card-header">
          <div className="card-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" />
            </svg>
          </div>
          <div>
            <h2 className="card-title">Vibe & Mood</h2>
            <p className="card-subtitle">Define the emotional essence</p>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="vibeKeywords">
            Mood Keywords <span className="required">*</span>
          </label>
          <textarea
            id="vibeKeywords"
            className="form-textarea"
            value={vibeKeywords}
            onChange={(e) => setVibeKeywords(e.target.value)}
            placeholder="luxurious, romantic, evening, sophisticated, timeless, mysterious"
            required
          />
          <p className="form-hint">
            3-6 descriptive words that capture the essence of your fragrance, separated by commas
          </p>
        </div>

        <div className="vibe-suggestions">
          <span className="suggestions-label">Popular moods:</span>
          <div className="suggestion-chips">
            {['luxurious', 'romantic', 'fresh', 'mysterious', 'elegant', 'bold', 'sensual', 'modern', 'timeless', 'evening'].map((vibe) => (
              <button key={vibe} type="button" className="suggestion-chip" onClick={() => addVibe(vibe)}>
                {vibe}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12,19 5,12 12,5" />
          </svg>
          Back
        </button>
        <button type="submit" className="btn btn-primary btn-large" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <div className="spinner" />
              Generating...
            </>
          ) : (
            <>
              Generate Images
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="13,2 3,14 12,14 11,22 21,10 12,10" />
              </svg>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
