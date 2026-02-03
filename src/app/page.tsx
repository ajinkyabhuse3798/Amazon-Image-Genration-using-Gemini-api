'use client';

import { useState } from 'react';
import ImageUpload from '@/components/ImageUpload';
import ProductForm from '@/components/ProductForm';
import ResultsGrid from '@/components/ResultsGrid';
import DownloadButton from '@/components/DownloadButton';
import type { ProductInput, BrandKit, ImageJob } from '@/types';

type AppState = 'upload' | 'form' | 'generating' | 'results';

const STEPS = [
  { id: 1, label: 'Upload', icon: 'upload' },
  { id: 2, label: 'Details', icon: 'edit' },
  { id: 3, label: 'Generate', icon: 'sparkle' },
  { id: 4, label: 'Download', icon: 'download' },
];

const StepIcon = ({ type, isCompleted }: { type: string; isCompleted: boolean }) => {
  if (isCompleted) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
        <polyline points="20,6 9,17 4,12" />
      </svg>
    );
  }

  switch (type) {
    case 'upload':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17,8 12,3 7,8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
      );
    case 'edit':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
        </svg>
      );
    case 'sparkle':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" />
        </svg>
      );
    case 'download':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7,10 12,15 17,10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
      );
    default:
      return null;
  }
};

export default function Home() {
  const [state, setState] = useState<AppState>('upload');
  const [uploadedImagePath, setUploadedImagePath] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [brandKit, setBrandKit] = useState<BrandKit | null>(null);
  const [job, setJob] = useState<ImageJob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const getCurrentStep = () => {
    switch (state) {
      case 'upload': return 1;
      case 'form': return 2;
      case 'generating': return 3;
      case 'results': return 4;
    }
  };

  const handleUpload = async (file: File) => {
    setError(null);
    setIsAnalyzing(true);

    try {
      const formData = new FormData();
      formData.append('image', file);

      const response = await fetch('/api/analyze', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to analyze image');
      }

      setUploadedImagePath(data.uploadedImagePath);
      setBrandKit(data.brandKit);
      setPreviewUrl(URL.createObjectURL(file));
      setState('form');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGenerate = async (input: Omit<ProductInput, 'uploadedImagePath' | 'submittedAt'>) => {
    if (!uploadedImagePath || !brandKit) return;

    setError(null);
    setState('generating');

    try {
      const fullInput: ProductInput = {
        ...input,
        uploadedImagePath,
        submittedAt: new Date().toISOString(),
      };

      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: fullInput, brandKit }),
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to start generation');
      }

      pollJobStatus(data.jobId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed');
      setState('form');
    }
  };

  const pollJobStatus = async (jobId: string) => {
    const poll = async () => {
      try {
        const response = await fetch(`/api/status?jobId=${jobId}`);
        const data = await response.json();

        if (!data.success) {
          throw new Error(data.error || 'Failed to get job status');
        }

        setJob(data.job);

        if (data.job.status === 'completed') {
          setState('results');
        } else if (data.job.status === 'failed') {
          setError(data.job.errorMessage || 'Generation failed');
          setState('form');
        } else {
          setTimeout(poll, 1500);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Status check failed');
        setState('form');
      }
    };

    poll();
  };

  const handleReset = () => {
    setState('upload');
    setUploadedImagePath(null);
    setPreviewUrl(null);
    setBrandKit(null);
    setJob(null);
    setError(null);
  };

  const currentStep = getCurrentStep();

  return (
    <div className="app-container">
      {/* Header */}
      <header className="header">
        <div className="header-content">
          <a href="/" className="logo" onClick={(e) => { e.preventDefault(); handleReset(); }}>
            <div className="logo-icon">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" />
              </svg>
            </div>
            <span className="logo-text">AMZIMAGES</span>
          </a>
          <div className="header-badge">Pro</div>
        </div>
      </header>

      <main className="container">
        {/* Hero Section */}
        {state === 'upload' && (
          <div className="hero">
            <div className="hero-badge">
              <span className="hero-badge-dot" />
              AI-Powered Image Generation
            </div>
            <h1 className="hero-title">
              Create Stunning<br />
              <span>Amazon Listing Images</span>
            </h1>
            <p className="hero-subtitle">
              Transform your product photos into professional, Amazon-compliant listing images
              with AI-powered backgrounds, consistent branding, and eye-catching designs.
            </p>
          </div>
        )}

        {/* Step Progress */}
        <div className="steps-wrapper">
          <div className="steps-container">
            {STEPS.map((step, index) => (
              <div key={step.id} className="step-item">
                <div
                  className={`step ${currentStep === step.id ? 'active' : ''} ${currentStep > step.id ? 'completed' : ''}`}
                >
                  <div className="step-circle">
                    <StepIcon type={step.icon} isCompleted={currentStep > step.id} />
                  </div>
                  <span className="step-label">{step.label}</span>
                </div>
                {index < STEPS.length - 1 && (
                  <div className={`step-connector ${currentStep > step.id ? 'completed' : ''}`} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="alert alert-error">
            <span className="alert-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </span>
            <div className="alert-content">
              <div className="alert-title">Something went wrong</div>
              <div className="alert-message">{error}</div>
            </div>
            <button className="alert-dismiss" onClick={() => setError(null)}>×</button>
          </div>
        )}

        {/* Step 1: Upload */}
        {state === 'upload' && (
          <ImageUpload onUpload={handleUpload} isLoading={isAnalyzing} />
        )}

        {/* Step 2: Form */}
        {state === 'form' && previewUrl && brandKit && (
          <ProductForm
            previewUrl={previewUrl}
            brandKit={brandKit}
            onSubmit={handleGenerate}
            onBack={handleReset}
          />
        )}

        {/* Step 3: Generating */}
        {state === 'generating' && (
          <div className="card progress-card">
            <div className="progress-icon">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.5">
                <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" />
              </svg>
            </div>
            <h2 className="progress-title">Creating Your Images</h2>
            <p className="progress-step">{job?.currentStep || 'Initializing AI generation...'}</p>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${job?.progress || 5}%` }} />
            </div>
            <p className="progress-percent">{job?.progress || 0}% complete</p>
          </div>
        )}

        {/* Step 4: Results */}
        {state === 'results' && job && (
          <>
            <ResultsGrid job={job} />
            <div className="actions">
              <DownloadButton jobId={job.jobId} />
              <button className="btn btn-outline" onClick={handleReset}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="1,4 1,10 7,10" />
                  <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                </svg>
                Create New Images
              </button>
            </div>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="footer">
        <p>
          Built for Amazon sellers &bull; Powered by AI &bull;{' '}
          <a href="https://github.com" target="_blank" rel="noopener noreferrer">
            View on GitHub
          </a>
        </p>
      </footer>
    </div>
  );
}
