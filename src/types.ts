/**
 * Amazon Perfume Listing Image Generator - Type Definitions
 */

// ============================================================================
// Enums
// ============================================================================

export type GenderTarget = 'male' | 'female' | 'unisex';

export type ImageVariant = 'MAIN' | 'LIFESTYLE' | 'INFOGRAPHIC' | 'MOOD';

export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export type ComplianceStatus = 'pass' | 'fail' | 'warning';

export type StyleFlag = 'minimal' | 'ornate' | 'rounded' | 'sharp' | 'modern' | 'classic';

// ============================================================================
// ProductInput
// ============================================================================

/**
 * User-provided product information from the input form
 */
export interface ProductInput {
  /** Product name (e.g., "Midnight Rose EDP") */
  productName: string;

  /** Target gender demographic */
  genderTarget: GenderTarget;

  /** Top fragrance notes (e.g., ["bergamot", "pink pepper"]) */
  topNotes: string[];

  /** Middle/heart fragrance notes */
  middleNotes: string[];

  /** Base fragrance notes */
  baseNotes: string[];

  /** Mood/vibe descriptors (3-6 keywords, e.g., ["luxurious", "evening"]) */
  vibeKeywords: string[];

  /** Bottle size with unit (e.g., "100ml", "3.4 fl oz") */
  bottleSize: string;

  /** Optional: Brand name for infographic text */
  brandName?: string;

  /** Optional: Override extracted palette with specific brand colors (hex codes) */
  brandColors?: string[];

  /** Original uploaded image path or data URL */
  uploadedImagePath: string;

  /** Timestamp of input submission */
  submittedAt: string;
}

// ============================================================================
// BrandKit
// ============================================================================

/**
 * Extracted/derived brand identity for consistent styling
 */
export interface BrandKit {
  /** Dominant colors extracted from product image (3-6 hex codes) */
  colorPalette: string[];

  /** Primary brand color (first in palette or user-specified) */
  primaryColor: string;

  /** Secondary/accent color */
  accentColor: string;

  /** Background-safe color (light, won't clash with white) */
  safeBackgroundColor: string;

  /** Visual style characteristics */
  styleFlags: StyleFlag[];

  /** Text styling guidance */
  textStyle: {
    /** Recommended font weight (e.g., 300, 400, 600) */
    fontWeight: number;
    /** Letter spacing recommendation */
    letterSpacing: 'tight' | 'normal' | 'wide';
    /** Text case preference */
    textCase: 'uppercase' | 'titlecase' | 'lowercase';
    /** Max words per text block */
    maxWordsPerBlock: number;
  };

  /** Layout constraints */
  layoutRules: {
    /** Safe margin percentage from edges */
    safeMarginPercent: number;
    /** Preferred alignment */
    alignment: 'left' | 'center' | 'right';
    /** Spacing density */
    spacing: 'compact' | 'balanced' | 'airy';
  };

  /** Extracted from analysis timestamp */
  extractedAt: string;
}

// ============================================================================
// ImageVariantSpec
// ============================================================================

/**
 * Configuration for each image variant type
 */
export interface ImageVariantSpec {
  /** Variant identifier */
  variant: ImageVariant;

  /** Display name */
  displayName: string;

  /** Aspect ratio as string (e.g., "1:1", "4:5") */
  aspectRatio: string;

  /** Width in pixels */
  width: number;

  /** Height in pixels */
  height: number;

  /** Output format */
  format: 'png' | 'jpg';

  /** JPEG quality (1-100), only used for jpg format */
  quality?: number;

  /** Whether this variant requires compliance checks */
  requiresCompliance: boolean;

  /** Gemini prompt template key */
  promptTemplate: string;

  /** Generation strategy */
  strategy: 'cutout-only' | 'generate-background' | 'generate-scene' | 'text-overlay';
}

/**
 * Predefined specs for all variants
 */
export const IMAGE_VARIANT_SPECS: Record<ImageVariant, ImageVariantSpec> = {
  MAIN: {
    variant: 'MAIN',
    displayName: 'Main Product',
    aspectRatio: '1:1',
    width: 2000,
    height: 2000,
    format: 'png',
    requiresCompliance: true,
    promptTemplate: 'main_product',
    strategy: 'cutout-only',
  },
  LIFESTYLE: {
    variant: 'LIFESTYLE',
    displayName: 'Lifestyle with Model',
    aspectRatio: '4:5',
    width: 1600,
    height: 2000,
    format: 'jpg',
    quality: 90,
    requiresCompliance: false,
    promptTemplate: 'lifestyle_scene',
    strategy: 'generate-scene',
  },
  INFOGRAPHIC: {
    variant: 'INFOGRAPHIC',
    displayName: 'Notes Infographic',
    aspectRatio: '1:1',
    width: 2000,
    height: 2000,
    format: 'png',
    requiresCompliance: false,
    promptTemplate: 'notes_background',
    strategy: 'text-overlay',
  },
  MOOD: {
    variant: 'MOOD',
    displayName: 'Brand Mood/Usage',
    aspectRatio: '4:5',
    width: 1600,
    height: 2000,
    format: 'jpg',
    quality: 90,
    requiresCompliance: false,
    promptTemplate: 'mood_scene',
    strategy: 'generate-scene',
  },
};

// ============================================================================
// ImageJob
// ============================================================================

/**
 * Individual image generation result
 */
export interface GeneratedImage {
  /** Variant type */
  variant: ImageVariant;

  /** Output file path */
  filePath: string;

  /** File name for export */
  fileName: string;

  /** File size in bytes */
  fileSize: number;

  /** Generation timestamp */
  generatedAt: string;

  /** Gemini prompt used (for debugging/auditing) */
  promptUsed?: string;

  /** Generation duration in milliseconds */
  durationMs: number;
}

/**
 * Image generation job state and metadata
 */
export interface ImageJob {
  /** Unique job identifier */
  jobId: string;

  /** Current job status */
  status: JobStatus;

  /** Original product input */
  input: ProductInput;

  /** Extracted brand kit */
  brandKit: BrandKit;

  /** Progress percentage (0-100) */
  progress: number;

  /** Current step description */
  currentStep: string;

  /** Generated images (populated as each completes) */
  images: GeneratedImage[];

  /** Compliance report for MAIN image */
  complianceReport?: ComplianceReport;

  /** Job creation timestamp */
  createdAt: string;

  /** Job completion timestamp */
  completedAt?: string;

  /** Error message if status is 'failed' */
  errorMessage?: string;

  /** Error details for debugging */
  errorDetails?: Record<string, unknown>;
}

// ============================================================================
// ComplianceReport
// ============================================================================

/**
 * Individual compliance check result
 */
export interface ComplianceCheck {
  /** Check identifier */
  checkId: string;

  /** Human-readable check name */
  name: string;

  /** Check result */
  status: ComplianceStatus;

  /** Detailed message */
  message: string;

  /** Measured value if applicable (e.g., fill percentage) */
  measuredValue?: number | string;

  /** Required value for comparison */
  requiredValue?: number | string;

  /** Is this check critical for Amazon compliance? */
  isCritical: boolean;
}

/**
 * MAIN image compliance validation results
 */
export interface ComplianceReport {
  /** Overall pass/fail status */
  overallStatus: ComplianceStatus;

  /** Report generation timestamp */
  generatedAt: string;

  /** Image file this report applies to */
  imageFile: string;

  /** Individual check results */
  checks: ComplianceCheck[];

  /** Summary counts */
  summary: {
    totalChecks: number;
    passed: number;
    failed: number;
    warnings: number;
  };

  /** Blocking issues that must be resolved */
  blockingIssues: string[];

  /** Recommendations for improvement */
  recommendations: string[];

  /** Whether the image is safe to upload to Amazon */
  readyForUpload: boolean;
}

/**
 * Standard compliance checks for MAIN image
 */
export const COMPLIANCE_CHECKS = {
  WHITE_BACKGROUND: {
    checkId: 'white_background',
    name: 'Pure White Background',
    isCritical: true,
  },
  FILL_RATIO: {
    checkId: 'fill_ratio',
    name: 'Product Fill Ratio (≥85%)',
    isCritical: true,
  },
  NO_TEXT_DETECTED: {
    checkId: 'no_text',
    name: 'No Text/Watermarks Detected',
    isCritical: true,
  },
  NO_BORDERS: {
    checkId: 'no_borders',
    name: 'No Borders or Frames',
    isCritical: true,
  },
  MINIMUM_RESOLUTION: {
    checkId: 'min_resolution',
    name: 'Minimum Resolution (1000px)',
    isCritical: true,
  },
  RECOMMENDED_RESOLUTION: {
    checkId: 'rec_resolution',
    name: 'Recommended Resolution (2000px+)',
    isCritical: false,
  },
  SINGLE_PRODUCT: {
    checkId: 'single_product',
    name: 'Single Product Only',
    isCritical: true,
  },
  SRGB_COLORSPACE: {
    checkId: 'srgb',
    name: 'sRGB Color Space',
    isCritical: false,
  },
} as const;

// ============================================================================
// Export Package Types
// ============================================================================

/**
 * Metadata included in export ZIP
 */
export interface ExportMetadata {
  /** Export timestamp */
  exportedAt: string;

  /** Job ID reference */
  jobId: string;

  /** Product slug used in file names */
  productSlug: string;

  /** List of included files */
  files: string[];

  /** App version */
  appVersion: string;
}

/**
 * File naming utility type
 */
export interface FileNameParts {
  productSlug: string;
  variant: ImageVariant;
  timestamp: string;
  extension: 'png' | 'jpg';
}

// ============================================================================
// API Types
// ============================================================================

/**
 * POST /api/analyze request
 */
export interface AnalyzeRequest {
  /** Base64 encoded image or form data key */
  image: string;
}

/**
 * POST /api/analyze response
 */
export interface AnalyzeResponse {
  success: boolean;
  brandKit?: BrandKit;
  uploadedImagePath?: string;
  error?: string;
}

/**
 * POST /api/generate request
 */
export interface GenerateRequest {
  input: ProductInput;
  brandKit: BrandKit;
}

/**
 * POST /api/generate response
 */
export interface GenerateResponse {
  success: boolean;
  jobId?: string;
  error?: string;
}

/**
 * GET /api/status/:jobId response
 */
export interface StatusResponse {
  success: boolean;
  job?: ImageJob;
  error?: string;
}

/**
 * GET /api/export/:jobId response is a binary ZIP file
 */
