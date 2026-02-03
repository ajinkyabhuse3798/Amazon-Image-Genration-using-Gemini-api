/**
 * Amazon MAIN Image Compliance Validator
 *
 * Validates MAIN listing images against Amazon's requirements:
 * - Pure white background (RGB 255,255,255 with tolerance)
 * - No text/watermarks detected
 * - Product fills >= 85% of frame
 * - Minimum resolution requirements
 * - No borders, props, or additional elements
 */

import sharp from 'sharp';
import type { ComplianceReport, ComplianceCheck, ComplianceStatus } from '@/types';

// ============================================================================
// Configuration
// ============================================================================

const CONFIG = {
  // White background detection
  WHITE_THRESHOLD: 250, // RGB values above this are considered white
  WHITE_TOLERANCE: 5, // Tolerance for near-white detection
  BACKGROUND_SAMPLE_PERCENT: 0.1, // Sample 10% of edges for background

  // Fill ratio detection
  MIN_FILL_RATIO: 85, // Amazon requires >= 85%
  FOREGROUND_THRESHOLD: 240, // Pixels below this are considered foreground

  // Text detection (edge density heuristic)
  TEXT_EDGE_DENSITY_THRESHOLD: 0.15, // High edge density in corners suggests text
  TEXT_SAMPLE_SIZE: 50, // Corner sample size for text detection

  // Resolution requirements
  MIN_RESOLUTION: 1000,
  RECOMMENDED_RESOLUTION: 2000,

  // Border detection
  BORDER_SAMPLE_WIDTH: 5, // Pixels from edge to check for borders
  BORDER_VARIANCE_THRESHOLD: 10, // Low variance = potential border
};

// ============================================================================
// Main Compliance Check Function
// ============================================================================

/**
 * Run full Amazon MAIN image compliance check.
 *
 * @param imagePath - Path to the image file to validate
 * @returns ComplianceReport with pass/fail status and detailed checks
 */
export async function checkMainImageCompliance(imagePath: string): Promise<ComplianceReport> {
  const checks: ComplianceCheck[] = [];
  const blockingIssues: string[] = [];
  const recommendations: string[] = [];

  try {
    const image = sharp(imagePath);
    const metadata = await image.metadata();
    const rawBuffer = await image.raw().toBuffer({ resolveWithObject: true });

    const width = metadata.width || 0;
    const height = metadata.height || 0;
    const channels = metadata.channels || 3;

    if (width === 0 || height === 0) {
      throw new Error('Invalid image dimensions');
    }

    // ========================================================================
    // Check 1: Minimum Resolution
    // ========================================================================
    const minDimension = Math.min(width, height);
    const maxDimension = Math.max(width, height);

    checks.push({
      checkId: 'min_resolution',
      name: 'Minimum Resolution (1000px)',
      status: minDimension >= CONFIG.MIN_RESOLUTION ? 'pass' : 'fail',
      message: minDimension >= CONFIG.MIN_RESOLUTION
        ? `Image is ${width}x${height}px - meets minimum`
        : `Image is ${width}x${height}px - below 1000px minimum`,
      measuredValue: minDimension,
      requiredValue: CONFIG.MIN_RESOLUTION,
      isCritical: true,
    });

    if (minDimension < CONFIG.MIN_RESOLUTION) {
      blockingIssues.push(`Image resolution (${width}x${height}) is below Amazon minimum (1000px)`);
    }

    // ========================================================================
    // Check 2: Recommended Resolution
    // ========================================================================
    checks.push({
      checkId: 'rec_resolution',
      name: 'Recommended Resolution (2000px+)',
      status: maxDimension >= CONFIG.RECOMMENDED_RESOLUTION ? 'pass' : 'warning',
      message: maxDimension >= CONFIG.RECOMMENDED_RESOLUTION
        ? 'Image meets recommended resolution for zoom'
        : 'Consider higher resolution for better zoom experience',
      measuredValue: maxDimension,
      requiredValue: CONFIG.RECOMMENDED_RESOLUTION,
      isCritical: false,
    });

    if (maxDimension < CONFIG.RECOMMENDED_RESOLUTION) {
      recommendations.push('Use 2000px+ resolution for optimal zoom experience on Amazon');
    }

    // ========================================================================
    // Check 3: White Background
    // ========================================================================
    const backgroundResult = await checkWhiteBackground(rawBuffer.data, width, height, channels);

    checks.push({
      checkId: 'white_background',
      name: 'Pure White Background',
      status: backgroundResult.status,
      message: backgroundResult.message,
      measuredValue: `${backgroundResult.whitePercentage.toFixed(1)}% white`,
      requiredValue: '95%+ in background areas',
      isCritical: true,
    });

    if (backgroundResult.status === 'fail') {
      blockingIssues.push('Background is not pure white - Amazon MAIN images require RGB(255,255,255)');
    } else if (backgroundResult.status === 'warning') {
      recommendations.push('Background should be pure white (RGB 255,255,255) - current background has slight color');
    }

    // ========================================================================
    // Check 4: Product Fill Ratio
    // ========================================================================
    const fillResult = await checkFillRatio(rawBuffer.data, width, height, channels);

    checks.push({
      checkId: 'fill_ratio',
      name: 'Product Fill Ratio (≥85%)',
      status: fillResult.status,
      message: fillResult.message,
      measuredValue: `${fillResult.fillPercentage.toFixed(1)}%`,
      requiredValue: `${CONFIG.MIN_FILL_RATIO}%`,
      isCritical: true,
    });

    if (fillResult.status === 'fail') {
      blockingIssues.push(`Product only fills ${fillResult.fillPercentage.toFixed(0)}% of frame - minimum is 85%`);
    } else if (fillResult.status === 'warning') {
      recommendations.push('Product could fill more of the frame - consider tighter cropping');
    }

    // ========================================================================
    // Check 5: Text/Watermark Detection
    // ========================================================================
    const textResult = await checkForText(rawBuffer.data, width, height, channels);

    checks.push({
      checkId: 'no_text',
      name: 'No Text/Watermarks Detected',
      status: textResult.status,
      message: textResult.message,
      measuredValue: textResult.hasText ? 'Possible text detected' : 'No text detected',
      requiredValue: 'No text, logos, or watermarks',
      isCritical: true,
    });

    if (textResult.status === 'fail') {
      blockingIssues.push('Possible text or watermarks detected - MAIN images cannot have any text');
    } else if (textResult.status === 'warning') {
      recommendations.push('Review image corners for any text, logos, or watermarks');
    }

    // ========================================================================
    // Check 6: Border Detection
    // ========================================================================
    const borderResult = await checkForBorders(rawBuffer.data, width, height, channels);

    checks.push({
      checkId: 'no_borders',
      name: 'No Borders or Frames',
      status: borderResult.status,
      message: borderResult.message,
      measuredValue: borderResult.hasBorder ? 'Possible border detected' : 'No border detected',
      requiredValue: 'No borders or frames',
      isCritical: true,
    });

    if (borderResult.status === 'fail') {
      blockingIssues.push('Image appears to have a border or frame - remove before uploading');
    } else if (borderResult.status === 'warning') {
      recommendations.push('Check image edges for any visible borders or frames');
    }

    // ========================================================================
    // Check 7: Color Space
    // ========================================================================
    const colorSpace = metadata.space || 'srgb';
    const isSrgb = colorSpace === 'srgb';

    checks.push({
      checkId: 'srgb',
      name: 'sRGB Color Space',
      status: isSrgb ? 'pass' : 'warning',
      message: isSrgb
        ? 'Image is in sRGB color space'
        : `Image is in ${colorSpace} - should be sRGB`,
      measuredValue: colorSpace,
      requiredValue: 'srgb',
      isCritical: false,
    });

    if (!isSrgb) {
      recommendations.push('Convert to sRGB color space for consistent display across devices');
    }

    // ========================================================================
    // Check 8: Aspect Ratio (should be close to 1:1 for MAIN)
    // ========================================================================
    const aspectRatio = width / height;
    const isSquareish = aspectRatio >= 0.9 && aspectRatio <= 1.1;

    checks.push({
      checkId: 'aspect_ratio',
      name: 'Square Aspect Ratio (1:1)',
      status: isSquareish ? 'pass' : aspectRatio >= 0.8 && aspectRatio <= 1.2 ? 'warning' : 'fail',
      message: isSquareish
        ? 'Image has recommended square aspect ratio'
        : `Aspect ratio is ${aspectRatio.toFixed(2)}:1 - square (1:1) is recommended`,
      measuredValue: `${aspectRatio.toFixed(2)}:1`,
      requiredValue: '1:1',
      isCritical: false,
    });

    if (!isSquareish) {
      recommendations.push('Square images (1:1) display best in Amazon search results');
    }

    // ========================================================================
    // Build Summary
    // ========================================================================
    const summary = {
      totalChecks: checks.length,
      passed: checks.filter((c) => c.status === 'pass').length,
      failed: checks.filter((c) => c.status === 'fail').length,
      warnings: checks.filter((c) => c.status === 'warning').length,
    };

    const criticalFails = checks.filter((c) => c.status === 'fail' && c.isCritical).length;
    const overallStatus: ComplianceStatus =
      criticalFails > 0 ? 'fail' : summary.warnings > 0 ? 'warning' : 'pass';

    return {
      overallStatus,
      generatedAt: new Date().toISOString(),
      imageFile: imagePath,
      checks,
      summary,
      blockingIssues,
      recommendations,
      readyForUpload: criticalFails === 0,
    };
  } catch (error) {
    return createErrorReport(imagePath, error);
  }
}

// ============================================================================
// White Background Detection
// ============================================================================

interface BackgroundCheckResult {
  status: ComplianceStatus;
  message: string;
  whitePercentage: number;
  averageBackgroundColor: { r: number; g: number; b: number };
}

async function checkWhiteBackground(
  data: Buffer,
  width: number,
  height: number,
  channels: number
): Promise<BackgroundCheckResult> {
  // Sample pixels from edges (where background should be)
  const edgeSamples: Array<{ r: number; g: number; b: number }> = [];
  const sampleDepth = Math.max(10, Math.floor(Math.min(width, height) * CONFIG.BACKGROUND_SAMPLE_PERCENT));

  // Top edge
  for (let x = 0; x < width; x += 5) {
    for (let y = 0; y < sampleDepth; y += 5) {
      const idx = (y * width + x) * channels;
      edgeSamples.push({ r: data[idx], g: data[idx + 1], b: data[idx + 2] });
    }
  }

  // Bottom edge
  for (let x = 0; x < width; x += 5) {
    for (let y = height - sampleDepth; y < height; y += 5) {
      const idx = (y * width + x) * channels;
      edgeSamples.push({ r: data[idx], g: data[idx + 1], b: data[idx + 2] });
    }
  }

  // Left edge
  for (let y = sampleDepth; y < height - sampleDepth; y += 5) {
    for (let x = 0; x < sampleDepth; x += 5) {
      const idx = (y * width + x) * channels;
      edgeSamples.push({ r: data[idx], g: data[idx + 1], b: data[idx + 2] });
    }
  }

  // Right edge
  for (let y = sampleDepth; y < height - sampleDepth; y += 5) {
    for (let x = width - sampleDepth; x < width; x += 5) {
      const idx = (y * width + x) * channels;
      edgeSamples.push({ r: data[idx], g: data[idx + 1], b: data[idx + 2] });
    }
  }

  // Count white pixels
  let whiteCount = 0;
  let rSum = 0, gSum = 0, bSum = 0;

  for (const pixel of edgeSamples) {
    rSum += pixel.r;
    gSum += pixel.g;
    bSum += pixel.b;

    if (
      pixel.r >= CONFIG.WHITE_THRESHOLD &&
      pixel.g >= CONFIG.WHITE_THRESHOLD &&
      pixel.b >= CONFIG.WHITE_THRESHOLD
    ) {
      whiteCount++;
    }
  }

  const whitePercentage = (whiteCount / edgeSamples.length) * 100;
  const avgColor = {
    r: Math.round(rSum / edgeSamples.length),
    g: Math.round(gSum / edgeSamples.length),
    b: Math.round(bSum / edgeSamples.length),
  };

  let status: ComplianceStatus;
  let message: string;

  if (whitePercentage >= 95) {
    status = 'pass';
    message = 'Background is pure white';
  } else if (whitePercentage >= 80) {
    status = 'warning';
    message = `Background is ${whitePercentage.toFixed(0)}% white - slight adjustment may help`;
  } else if (whitePercentage >= 50) {
    status = 'warning';
    message = `Background is ${whitePercentage.toFixed(0)}% white - needs to be whiter`;
  } else {
    status = 'fail';
    message = `Background is only ${whitePercentage.toFixed(0)}% white - must be pure white`;
  }

  return {
    status,
    message,
    whitePercentage,
    averageBackgroundColor: avgColor,
  };
}

// ============================================================================
// Fill Ratio Detection
// ============================================================================

interface FillCheckResult {
  status: ComplianceStatus;
  message: string;
  fillPercentage: number;
  boundingBox: { x: number; y: number; width: number; height: number };
}

async function checkFillRatio(
  data: Buffer,
  width: number,
  height: number,
  channels: number
): Promise<FillCheckResult> {
  // Create foreground mask based on non-white pixels
  let minX = width, maxX = 0;
  let minY = height, maxY = 0;
  let foregroundPixels = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * channels;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      // Check if this pixel is NOT white (i.e., part of the product)
      if (r < CONFIG.FOREGROUND_THRESHOLD ||
          g < CONFIG.FOREGROUND_THRESHOLD ||
          b < CONFIG.FOREGROUND_THRESHOLD) {
        foregroundPixels++;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
  }

  // Calculate bounding box fill
  const boundingWidth = maxX - minX + 1;
  const boundingHeight = maxY - minY + 1;

  // Fill is based on bounding box size relative to image size
  const boundingBoxArea = boundingWidth * boundingHeight;
  const imageArea = width * height;
  const fillPercentage = (boundingBoxArea / imageArea) * 100;

  // Also consider the density of foreground within bounding box
  const foregroundDensity = foregroundPixels / boundingBoxArea;

  // Adjust fill percentage based on density (sparse products shouldn't count as filling)
  const adjustedFill = fillPercentage * Math.min(1, foregroundDensity * 2);

  let status: ComplianceStatus;
  let message: string;

  if (adjustedFill >= CONFIG.MIN_FILL_RATIO) {
    status = 'pass';
    message = `Product fills ${adjustedFill.toFixed(0)}% of frame - meets requirement`;
  } else if (adjustedFill >= 70) {
    status = 'warning';
    message = `Product fills ${adjustedFill.toFixed(0)}% of frame - consider tighter crop`;
  } else {
    status = 'fail';
    message = `Product only fills ${adjustedFill.toFixed(0)}% of frame - minimum is 85%`;
  }

  return {
    status,
    message,
    fillPercentage: adjustedFill,
    boundingBox: {
      x: minX,
      y: minY,
      width: boundingWidth,
      height: boundingHeight,
    },
  };
}

// ============================================================================
// Text/Watermark Detection (Edge Density Heuristic)
// ============================================================================

interface TextCheckResult {
  status: ComplianceStatus;
  message: string;
  hasText: boolean;
  cornerDensities: number[];
}

async function checkForText(
  data: Buffer,
  width: number,
  height: number,
  channels: number
): Promise<TextCheckResult> {
  // Sample corners for high-frequency edge patterns (text signature)
  const sampleSize = Math.min(CONFIG.TEXT_SAMPLE_SIZE, Math.floor(Math.min(width, height) * 0.1));

  const corners = [
    { x: 0, y: 0 },
    { x: width - sampleSize, y: 0 },
    { x: 0, y: height - sampleSize },
    { x: width - sampleSize, y: height - sampleSize },
  ];

  const cornerDensities: number[] = [];

  for (const corner of corners) {
    let edgeCount = 0;
    let totalPixels = 0;

    for (let y = corner.y; y < corner.y + sampleSize - 1; y++) {
      for (let x = corner.x; x < corner.x + sampleSize - 1; x++) {
        const idx = (y * width + x) * channels;
        const idxRight = (y * width + x + 1) * channels;
        const idxDown = ((y + 1) * width + x) * channels;

        // Calculate gradient (edge strength)
        const grayHere = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
        const grayRight = (data[idxRight] + data[idxRight + 1] + data[idxRight + 2]) / 3;
        const grayDown = (data[idxDown] + data[idxDown + 1] + data[idxDown + 2]) / 3;

        const gradient = Math.abs(grayHere - grayRight) + Math.abs(grayHere - grayDown);

        if (gradient > 30) {
          edgeCount++;
        }
        totalPixels++;
      }
    }

    const density = edgeCount / totalPixels;
    cornerDensities.push(density);
  }

  // High edge density in corners suggests text/watermarks
  const maxDensity = Math.max(...cornerDensities);

  let status: ComplianceStatus;
  let message: string;
  let hasText = false;

  if (maxDensity > CONFIG.TEXT_EDGE_DENSITY_THRESHOLD * 1.5) {
    status = 'fail';
    message = 'High probability of text or watermarks detected in corners';
    hasText = true;
  } else if (maxDensity > CONFIG.TEXT_EDGE_DENSITY_THRESHOLD) {
    status = 'warning';
    message = 'Possible text or watermarks detected - please verify';
    hasText = true;
  } else {
    status = 'pass';
    message = 'No text or watermarks detected';
    hasText = false;
  }

  return {
    status,
    message,
    hasText,
    cornerDensities,
  };
}

// ============================================================================
// Border Detection
// ============================================================================

interface BorderCheckResult {
  status: ComplianceStatus;
  message: string;
  hasBorder: boolean;
  edgeVariances: { top: number; bottom: number; left: number; right: number };
}

async function checkForBorders(
  data: Buffer,
  width: number,
  height: number,
  channels: number
): Promise<BorderCheckResult> {
  // Check if edges have uniform color (indicating a border)
  const sampleWidth = CONFIG.BORDER_SAMPLE_WIDTH;

  const edges = {
    top: [] as number[],
    bottom: [] as number[],
    left: [] as number[],
    right: [] as number[],
  };

  // Sample top edge
  for (let x = 0; x < width; x += 3) {
    for (let y = 0; y < sampleWidth; y++) {
      const idx = (y * width + x) * channels;
      const gray = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
      edges.top.push(gray);
    }
  }

  // Sample bottom edge
  for (let x = 0; x < width; x += 3) {
    for (let y = height - sampleWidth; y < height; y++) {
      const idx = (y * width + x) * channels;
      const gray = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
      edges.bottom.push(gray);
    }
  }

  // Sample left edge
  for (let y = 0; y < height; y += 3) {
    for (let x = 0; x < sampleWidth; x++) {
      const idx = (y * width + x) * channels;
      const gray = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
      edges.left.push(gray);
    }
  }

  // Sample right edge
  for (let y = 0; y < height; y += 3) {
    for (let x = width - sampleWidth; x < width; x++) {
      const idx = (y * width + x) * channels;
      const gray = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
      edges.right.push(gray);
    }
  }

  // Calculate variance for each edge
  const calculateVariance = (values: number[]): number => {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
    return Math.sqrt(variance);
  };

  const variances = {
    top: calculateVariance(edges.top),
    bottom: calculateVariance(edges.bottom),
    left: calculateVariance(edges.left),
    right: calculateVariance(edges.right),
  };

  // Low variance on edges (uniform color) but NOT white suggests a border
  const avgTopBottom = (edges.top.reduce((a, b) => a + b, 0) / edges.top.length +
                        edges.bottom.reduce((a, b) => a + b, 0) / edges.bottom.length) / 2;

  const hasBorderPattern =
    (variances.top < CONFIG.BORDER_VARIANCE_THRESHOLD && avgTopBottom < 250) ||
    (variances.bottom < CONFIG.BORDER_VARIANCE_THRESHOLD && avgTopBottom < 250) ||
    (variances.left < CONFIG.BORDER_VARIANCE_THRESHOLD) ||
    (variances.right < CONFIG.BORDER_VARIANCE_THRESHOLD);

  let status: ComplianceStatus;
  let message: string;

  if (hasBorderPattern && Math.min(variances.top, variances.bottom, variances.left, variances.right) < 5) {
    status = 'fail';
    message = 'Image appears to have a border or frame';
  } else if (hasBorderPattern) {
    status = 'warning';
    message = 'Possible border detected - please verify edges are clean';
  } else {
    status = 'pass';
    message = 'No borders or frames detected';
  }

  return {
    status,
    message,
    hasBorder: hasBorderPattern,
    edgeVariances: variances,
  };
}

// ============================================================================
// Error Handling
// ============================================================================

function createErrorReport(imagePath: string, error: unknown): ComplianceReport {
  return {
    overallStatus: 'fail',
    generatedAt: new Date().toISOString(),
    imageFile: imagePath,
    checks: [
      {
        checkId: 'analysis_error',
        name: 'Image Analysis',
        status: 'fail',
        message: `Failed to analyze image: ${error instanceof Error ? error.message : 'Unknown error'}`,
        isCritical: true,
      },
    ],
    summary: { totalChecks: 1, passed: 0, failed: 1, warnings: 0 },
    blockingIssues: ['Image could not be analyzed - file may be corrupt or unsupported format'],
    recommendations: ['Ensure image is a valid JPEG or PNG file'],
    readyForUpload: false,
  };
}

// ============================================================================
// Quick Validation (for UI feedback)
// ============================================================================

/**
 * Quick compliance check for immediate UI feedback.
 * Runs fewer checks but responds faster.
 */
export async function quickComplianceCheck(imagePath: string): Promise<{
  isLikelyCompliant: boolean;
  issues: string[];
}> {
  const issues: string[] = [];

  try {
    const image = sharp(imagePath);
    const metadata = await image.metadata();

    // Quick resolution check
    const minDim = Math.min(metadata.width || 0, metadata.height || 0);
    if (minDim < CONFIG.MIN_RESOLUTION) {
      issues.push(`Resolution too low (${minDim}px < 1000px)`);
    }

    // Quick white background check (just corners)
    const stats = await image.stats();
    const avgBrightness = stats.channels.reduce((sum, ch) => sum + ch.mean, 0) / stats.channels.length;
    if (avgBrightness < 200) {
      issues.push('Background may not be white enough');
    }

    return {
      isLikelyCompliant: issues.length === 0,
      issues,
    };
  } catch (error) {
    return {
      isLikelyCompliant: false,
      issues: ['Could not analyze image'],
    };
  }
}

// ============================================================================
// Exports
// ============================================================================

export {
  CONFIG as COMPLIANCE_CONFIG,
  checkWhiteBackground,
  checkFillRatio,
  checkForText,
  checkForBorders,
};
