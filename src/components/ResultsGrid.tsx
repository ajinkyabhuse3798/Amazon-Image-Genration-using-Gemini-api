'use client';

import type { ImageJob, ImageVariant } from '@/types';

interface ResultsGridProps {
  job: ImageJob;
}

const variantConfig: Record<ImageVariant, { label: string; description: string; icon: JSX.Element }> = {
  MAIN: {
    label: 'Main Product',
    description: 'White background, Amazon compliant',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      </svg>
    ),
  },
  LIFESTYLE: {
    label: 'Lifestyle',
    description: 'Elegant scene with product',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  INFOGRAPHIC: {
    label: 'Notes Infographic',
    description: 'Top, Heart & Base notes',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14,2 14,8 20,8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
        <line x1="10" y1="9" x2="8" y2="9" />
      </svg>
    ),
  },
  MOOD: {
    label: 'Brand Mood',
    description: 'Atmospheric brand scene',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <polyline points="21,15 16,10 5,21" />
      </svg>
    ),
  },
};

export default function ResultsGrid({ job }: ResultsGridProps) {
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="results-container">
      {/* Success Header */}
      <div className="card results-header">
        <div className="results-header-content">
          <div className="results-success-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22,4 12,14.01 9,11.01" />
            </svg>
          </div>
          <div className="results-header-text">
            <h2 className="results-title">Images Generated Successfully</h2>
            <p className="results-subtitle">
              {job.input.productName} &bull; {job.images.length} professional images ready
            </p>
          </div>
          <div className="results-badge">
            <span className="badge badge-success">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ marginRight: '0.375rem' }}>
                <polyline points="20,6 9,17 4,12" />
              </svg>
              Completed
            </span>
          </div>
        </div>
      </div>

      {/* Image Grid */}
      <div className="results-grid">
        {job.images.map((image) => {
          const config = variantConfig[image.variant];
          return (
            <div key={image.variant} className="result-card">
              <div className="result-image-wrapper">
                <img
                  src={`/api/image?path=${encodeURIComponent(image.filePath)}`}
                  alt={config.label}
                  className="result-image"
                />
                <div className="result-overlay">
                  <a
                    href={`/api/image?path=${encodeURIComponent(image.filePath)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="result-view-btn"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                    View Full Size
                  </a>
                </div>
                <div className="result-variant-badge">{image.variant}</div>
              </div>
              <div className="result-info">
                <div className="result-info-header">
                  <div className="result-icon">{config.icon}</div>
                  <div>
                    <h3 className="result-title">{config.label}</h3>
                    <p className="result-description">{config.description}</p>
                  </div>
                </div>
                <div className="result-meta">
                  <span className="result-meta-item">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
                      <polyline points="13,2 13,9 20,9" />
                    </svg>
                    {formatFileSize(image.fileSize)}
                  </span>
                  <span className="result-meta-item filename">{image.fileName}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Compliance Report */}
      {job.complianceReport && (
        <div className="card compliance-card">
          <div className="compliance-header">
            <div className="compliance-header-left">
              <div className={`compliance-icon ${job.complianceReport.readyForUpload ? 'success' : 'warning'}`}>
                {job.complianceReport.readyForUpload ? (
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <polyline points="9,12 11,14 15,10" />
                  </svg>
                ) : (
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                )}
              </div>
              <div>
                <h3 className="compliance-title">Amazon Compliance Report</h3>
                <p className="compliance-subtitle">
                  {job.complianceReport.summary.passed} of {job.complianceReport.summary.totalChecks} checks passed
                </p>
              </div>
            </div>
            <span className={`badge ${job.complianceReport.readyForUpload ? 'badge-success' : 'badge-warning'}`}>
              {job.complianceReport.readyForUpload ? 'Ready for Upload' : 'Needs Review'}
            </span>
          </div>

          <div className="compliance-checks">
            {job.complianceReport.checks.map((check) => (
              <div key={check.checkId} className={`compliance-check ${check.status}`}>
                <div className="check-status">
                  {check.status === 'pass' ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5">
                      <polyline points="20,6 9,17 4,12" />
                    </svg>
                  ) : check.status === 'warning' ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2">
                      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                      <line x1="12" y1="9" x2="12" y2="13" />
                      <line x1="12" y1="17" x2="12.01" y2="17" />
                    </svg>
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="15" y1="9" x2="9" y2="15" />
                      <line x1="9" y1="9" x2="15" y2="15" />
                    </svg>
                  )}
                </div>
                <div className="check-content">
                  <div className="check-name">
                    {check.name}
                    {check.isCritical && <span className="critical-badge">Critical</span>}
                  </div>
                  <div className="check-message">{check.message}</div>
                </div>
              </div>
            ))}
          </div>

          {job.complianceReport.recommendations.length > 0 && (
            <div className="compliance-recommendations">
              <h4 className="recommendations-title">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                Recommendations
              </h4>
              <ul className="recommendations-list">
                {job.complianceReport.recommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
