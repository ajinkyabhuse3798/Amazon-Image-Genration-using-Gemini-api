/**
 * BrandKit Extraction Module
 *
 * Extracts brand identity from product images including:
 * - Dominant colors (3-6) via histogram analysis
 * - Style flags (minimal/ornate, rounded/sharp) via edge/contrast heuristics
 * - Background color detection
 * - Text and layout recommendations
 */

import sharp from 'sharp';
import { promises as fs } from 'fs';
import type { BrandKit, StyleFlag } from '@/types';

// ============================================================================
// Types
// ============================================================================

interface ColorInfo {
  hex: string;
  rgb: { r: number; g: number; b: number };
  frequency: number;
  isBackground: boolean;
}

interface ImageAnalysis {
  dominantColors: ColorInfo[];
  backgroundColor: ColorInfo;
  edgeDensity: number;
  contrastRatio: number;
  hasHighFrequencyDetail: boolean;
  averageBrightness: number;
}

interface ExtractionResult {
  brandKit: BrandKit;
  analysis: ImageAnalysis;
}

// ============================================================================
// Main Extraction Function
// ============================================================================

/**
 * Extract BrandKit from an uploaded product image.
 * Uses image analysis heuristics for MVP (no external API required).
 *
 * @param imageBuffer - Raw image buffer
 * @param mimeType - Image MIME type
 * @param savePath - Optional path to save BrandKit JSON alongside image
 */
export async function extractBrandKit(
  imageBuffer: Buffer,
  mimeType: string,
  savePath?: string
): Promise<BrandKit> {
  try {
    const result = await analyzeImageForBrandKit(imageBuffer);

    // Save BrandKit JSON if path provided
    if (savePath) {
      const brandKitPath = savePath.replace(/\.[^/.]+$/, '.brandkit.json');
      await fs.writeFile(brandKitPath, JSON.stringify(result.brandKit, null, 2));
    }

    return result.brandKit;
  } catch (error) {
    console.error('BrandKit extraction failed:', error);
    return getDefaultBrandKit();
  }
}

/**
 * Full image analysis returning both BrandKit and raw analysis data.
 */
export async function analyzeImageForBrandKit(imageBuffer: Buffer): Promise<ExtractionResult> {
  const image = sharp(imageBuffer);
  const metadata = await image.metadata();

  // Run all analyses in parallel
  const [
    dominantColors,
    edgeAnalysis,
    brightnessStats,
  ] = await Promise.all([
    extractDominantColors(image, metadata),
    analyzeEdges(image, metadata),
    analyzeBrightness(image),
  ]);

  // Identify background color (typically the most frequent color in corners)
  const backgroundColor = dominantColors.find((c) => c.isBackground) || dominantColors[0];

  // Build analysis result
  const analysis: ImageAnalysis = {
    dominantColors,
    backgroundColor,
    edgeDensity: edgeAnalysis.density,
    contrastRatio: edgeAnalysis.contrast,
    hasHighFrequencyDetail: edgeAnalysis.hasHighFrequency,
    averageBrightness: brightnessStats.mean,
  };

  // Derive style flags from analysis
  const styleFlags = deriveStyleFlags(analysis);

  // Build color palette (excluding pure white/black backgrounds)
  const colorPalette = dominantColors
    .filter((c) => !isNearWhite(c.rgb) && !isNearBlack(c.rgb))
    .slice(0, 6)
    .map((c) => c.hex);

  // Ensure we have at least 3 colors
  while (colorPalette.length < 3) {
    colorPalette.push(getDefaultColors()[colorPalette.length]);
  }

  const brandKit: BrandKit = {
    colorPalette,
    primaryColor: colorPalette[0],
    accentColor: colorPalette[1] || colorPalette[0],
    safeBackgroundColor: lightenColor(colorPalette[0]),
    styleFlags,
    textStyle: inferTextStyle(styleFlags, analysis),
    layoutRules: inferLayoutRules(styleFlags, analysis),
    extractedAt: new Date().toISOString(),
  };

  return { brandKit, analysis };
}

// ============================================================================
// Color Extraction
// ============================================================================

async function extractDominantColors(
  image: sharp.Sharp,
  metadata: sharp.Metadata
): Promise<ColorInfo[]> {
  // Resize for faster processing
  const sampleSize = 100;
  const resized = image.clone().resize(sampleSize, sampleSize, { fit: 'cover' });

  // Get raw pixel data
  const { data, info } = await resized.raw().toBuffer({ resolveWithObject: true });

  // Build color histogram with quantization
  const colorCounts = new Map<string, { count: number; r: number; g: number; b: number }>();
  const quantizationLevel = 32; // Reduce color space for clustering

  for (let i = 0; i < data.length; i += info.channels) {
    const r = Math.floor(data[i] / quantizationLevel) * quantizationLevel;
    const g = Math.floor(data[i + 1] / quantizationLevel) * quantizationLevel;
    const b = Math.floor(data[i + 2] / quantizationLevel) * quantizationLevel;

    const key = `${r},${g},${b}`;
    const existing = colorCounts.get(key);
    if (existing) {
      existing.count++;
    } else {
      colorCounts.set(key, { count: 1, r, g, b });
    }
  }

  // Sort by frequency
  const sortedColors = Array.from(colorCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const totalPixels = (info.width * info.height);

  // Also sample corners to identify background
  const cornerColors = await sampleCornerColors(image, metadata);

  // Convert to ColorInfo
  const colors: ColorInfo[] = sortedColors.map((c) => {
    const hex = rgbToHex(c.r, c.g, c.b);
    const isBackground = cornerColors.some((cc) =>
      Math.abs(cc.r - c.r) < 40 &&
      Math.abs(cc.g - c.g) < 40 &&
      Math.abs(cc.b - c.b) < 40
    );

    return {
      hex,
      rgb: { r: c.r, g: c.g, b: c.b },
      frequency: c.count / totalPixels,
      isBackground,
    };
  });

  return colors;
}

async function sampleCornerColors(
  image: sharp.Sharp,
  metadata: sharp.Metadata
): Promise<Array<{ r: number; g: number; b: number }>> {
  const width = metadata.width || 100;
  const height = metadata.height || 100;
  const cornerSize = Math.min(20, Math.floor(Math.min(width, height) * 0.05));

  if (cornerSize < 5) {
    return [{ r: 255, g: 255, b: 255 }];
  }

  const corners: Array<{ r: number; g: number; b: number }> = [];

  const positions = [
    { left: 0, top: 0 },
    { left: width - cornerSize, top: 0 },
    { left: 0, top: height - cornerSize },
    { left: width - cornerSize, top: height - cornerSize },
  ];

  for (const pos of positions) {
    try {
      const { data, info } = await image
        .clone()
        .extract({ ...pos, width: cornerSize, height: cornerSize })
        .raw()
        .toBuffer({ resolveWithObject: true });

      // Average color in this corner
      let rSum = 0, gSum = 0, bSum = 0;
      const pixelCount = info.width * info.height;

      for (let i = 0; i < data.length; i += info.channels) {
        rSum += data[i];
        gSum += data[i + 1];
        bSum += data[i + 2];
      }

      corners.push({
        r: Math.round(rSum / pixelCount),
        g: Math.round(gSum / pixelCount),
        b: Math.round(bSum / pixelCount),
      });
    } catch {
      // Skip this corner if extraction fails
    }
  }

  return corners.length > 0 ? corners : [{ r: 255, g: 255, b: 255 }];
}

// ============================================================================
// Edge and Contrast Analysis
// ============================================================================

interface EdgeAnalysisResult {
  density: number;
  contrast: number;
  hasHighFrequency: boolean;
}

async function analyzeEdges(
  image: sharp.Sharp,
  _metadata: sharp.Metadata
): Promise<EdgeAnalysisResult> {
  try {
    // Apply Sobel-like edge detection via convolution
    const edgeImage = await image
      .clone()
      .greyscale()
      .resize(200, 200, { fit: 'cover' })
      .convolve({
        width: 3,
        height: 3,
        kernel: [-1, -1, -1, -1, 8, -1, -1, -1, -1], // Laplacian edge detection
      })
      .raw()
      .toBuffer({ resolveWithObject: true });

    const { data } = edgeImage;

    // Calculate edge density (percentage of strong edges)
    let strongEdges = 0;
    let totalIntensity = 0;
    const threshold = 30;

    for (let i = 0; i < data.length; i++) {
      const intensity = data[i];
      totalIntensity += intensity;
      if (intensity > threshold) {
        strongEdges++;
      }
    }

    const density = (strongEdges / data.length) * 100;
    const averageIntensity = totalIntensity / data.length;

    // High frequency detail detection (many small edges)
    const hasHighFrequency = density > 15 && averageIntensity < 100;

    // Estimate contrast from edge intensity distribution
    let variance = 0;
    for (let i = 0; i < data.length; i++) {
      variance += Math.pow(data[i] - averageIntensity, 2);
    }
    const stdDev = Math.sqrt(variance / data.length);
    const contrast = Math.min(100, stdDev / 2);

    return {
      density,
      contrast,
      hasHighFrequency,
    };
  } catch {
    return { density: 10, contrast: 50, hasHighFrequency: false };
  }
}

// ============================================================================
// Brightness Analysis
// ============================================================================

async function analyzeBrightness(image: sharp.Sharp): Promise<{ mean: number; std: number }> {
  try {
    const stats = await image.clone().greyscale().stats();
    return {
      mean: stats.channels[0].mean,
      std: stats.channels[0].stdev,
    };
  } catch {
    return { mean: 128, std: 50 };
  }
}

// ============================================================================
// Style Flag Derivation
// ============================================================================

function deriveStyleFlags(analysis: ImageAnalysis): StyleFlag[] {
  const flags: StyleFlag[] = [];

  // Minimal vs Ornate: Based on edge density and color count
  const significantColors = analysis.dominantColors.filter((c) => c.frequency > 0.05).length;
  if (analysis.edgeDensity < 10 && significantColors <= 4) {
    flags.push('minimal');
  } else if (analysis.edgeDensity > 25 || significantColors > 6) {
    flags.push('ornate');
  }

  // Rounded vs Sharp: Based on edge characteristics
  // High contrast edges = sharp, softer edges = rounded
  if (analysis.contrastRatio > 60) {
    flags.push('sharp');
  } else if (analysis.contrastRatio < 40) {
    flags.push('rounded');
  }

  // Modern vs Classic: Based on color palette and brightness
  const hasVibrantColors = analysis.dominantColors.some((c) => {
    const saturation = calculateSaturation(c.rgb);
    return saturation > 0.5;
  });

  if (hasVibrantColors && analysis.averageBrightness > 120) {
    flags.push('modern');
  } else if (!hasVibrantColors && analysis.averageBrightness < 150) {
    flags.push('classic');
  }

  // Ensure we have at least one flag from each pair
  if (!flags.includes('minimal') && !flags.includes('ornate')) {
    flags.push('minimal');
  }
  if (!flags.includes('modern') && !flags.includes('classic')) {
    flags.push('modern');
  }

  return flags;
}

function calculateSaturation(rgb: { r: number; g: number; b: number }): number {
  const max = Math.max(rgb.r, rgb.g, rgb.b);
  const min = Math.min(rgb.r, rgb.g, rgb.b);
  if (max === 0) return 0;
  return (max - min) / max;
}

// ============================================================================
// Text and Layout Inference
// ============================================================================

function inferTextStyle(
  styleFlags: StyleFlag[],
  _analysis: ImageAnalysis
): BrandKit['textStyle'] {
  const isMinimal = styleFlags.includes('minimal');
  const isModern = styleFlags.includes('modern');
  const isClassic = styleFlags.includes('classic');

  // Font weight: Lighter for minimal, heavier for ornate
  let fontWeight = 400;
  if (isMinimal) fontWeight = 300;
  if (styleFlags.includes('ornate')) fontWeight = 500;

  // Letter spacing: Wide for modern/minimal, normal for classic
  let letterSpacing: 'tight' | 'normal' | 'wide' = 'normal';
  if (isModern || isMinimal) letterSpacing = 'wide';
  if (isClassic) letterSpacing = 'normal';

  // Text case: Uppercase for minimal, titlecase for classic
  let textCase: 'uppercase' | 'titlecase' | 'lowercase' = 'titlecase';
  if (isMinimal) textCase = 'uppercase';

  return {
    fontWeight,
    letterSpacing,
    textCase,
    maxWordsPerBlock: isMinimal ? 4 : 5,
  };
}

function inferLayoutRules(
  styleFlags: StyleFlag[],
  _analysis: ImageAnalysis
): BrandKit['layoutRules'] {
  const isMinimal = styleFlags.includes('minimal');
  const isOrnate = styleFlags.includes('ornate');

  return {
    safeMarginPercent: isMinimal ? 15 : isOrnate ? 8 : 12,
    alignment: 'center',
    spacing: isMinimal ? 'airy' : isOrnate ? 'compact' : 'balanced',
  };
}

// ============================================================================
// Utility Functions
// ============================================================================

function rgbToHex(r: number, g: number, b: number): string {
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function isNearWhite(rgb: { r: number; g: number; b: number }): boolean {
  return rgb.r > 240 && rgb.g > 240 && rgb.b > 240;
}

function isNearBlack(rgb: { r: number; g: number; b: number }): boolean {
  return rgb.r < 20 && rgb.g < 20 && rgb.b < 20;
}

function lightenColor(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);

  const lightenAmount = 0.85;
  const newR = Math.round(r + (255 - r) * lightenAmount);
  const newG = Math.round(g + (255 - g) * lightenAmount);
  const newB = Math.round(b + (255 - b) * lightenAmount);

  return rgbToHex(newR, newG, newB);
}

function getDefaultColors(): string[] {
  return ['#2C3E50', '#E74C3C', '#3498DB', '#F39C12', '#1ABC9C', '#9B59B6'];
}

function getDefaultBrandKit(): BrandKit {
  const colors = getDefaultColors();
  return {
    colorPalette: colors.slice(0, 5),
    primaryColor: colors[0],
    accentColor: colors[1],
    safeBackgroundColor: '#F8F9FA',
    styleFlags: ['modern', 'minimal'],
    textStyle: {
      fontWeight: 400,
      letterSpacing: 'normal',
      textCase: 'titlecase',
      maxWordsPerBlock: 5,
    },
    layoutRules: {
      safeMarginPercent: 12,
      alignment: 'center',
      spacing: 'balanced',
    },
    extractedAt: new Date().toISOString(),
  };
}

// ============================================================================
// Exports for Testing
// ============================================================================

export {
  extractDominantColors,
  analyzeEdges,
  deriveStyleFlags,
  getDefaultBrandKit,
  rgbToHex,
  lightenColor,
};
