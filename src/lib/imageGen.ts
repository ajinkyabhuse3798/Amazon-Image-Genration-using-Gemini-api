/**
 * Professional Image Generation Module
 *
 * Creates eye-catching, professional Amazon listing images with:
 * - Consistent branding across all images
 * - Smart color selection based on product analysis
 * - Professional layouts and typography
 * - High-quality 1000x1000px minimum output
 */

import sharp from 'sharp';
import type { ProductInput, BrandKit, ImageVariant } from '@/types';

// ============================================================================
// Color Utilities
// ============================================================================

interface RGB {
  r: number;
  g: number;
  b: number;
}

/**
 * Parse hex color to RGB
 */
export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16) || 0,
    g: parseInt(clean.slice(2, 4), 16) || 0,
    b: parseInt(clean.slice(4, 6), 16) || 0,
  };
}

/**
 * Convert RGB to hex
 */
export function rgbToHex(r: number, g: number, b: number): string {
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

/**
 * Calculate relative luminance for contrast
 */
function getLuminance(rgb: RGB): number {
  const [r, g, b] = [rgb.r, rgb.g, rgb.b].map((c) => {
    const sRGB = c / 255;
    return sRGB <= 0.03928 ? sRGB / 12.92 : Math.pow((sRGB + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Calculate contrast ratio between two colors
 */
export function getContrastRatio(color1: string, color2: string): number {
  const lum1 = getLuminance(hexToRgb(color1));
  const lum2 = getLuminance(hexToRgb(color2));
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Get best text color (black or white) for a background
 */
export function getTextColorForBackground(bgColor: string): string {
  const rgb = hexToRgb(bgColor);
  const luminance = getLuminance(rgb);
  return luminance > 0.5 ? '#1a1a1a' : '#ffffff';
}

/**
 * Create a complementary/contrasting background color
 */
export function getContrastingBackground(productColor: string): string {
  const rgb = hexToRgb(productColor);
  const luminance = getLuminance(rgb);

  if (luminance > 0.6) {
    // Light product - use dark elegant background
    return '#1a1a2e';
  } else if (luminance < 0.3) {
    // Dark product - use light elegant background
    return '#f5f5f0';
  } else {
    // Medium - use subtle complementary
    const comp = {
      r: Math.min(255, Math.max(0, 255 - rgb.r)),
      g: Math.min(255, Math.max(0, 255 - rgb.g)),
      b: Math.min(255, Math.max(0, 255 - rgb.b)),
    };
    // Desaturate for elegance
    const avg = (comp.r + comp.g + comp.b) / 3;
    return rgbToHex(
      Math.round(comp.r * 0.3 + avg * 0.7),
      Math.round(comp.g * 0.3 + avg * 0.7),
      Math.round(comp.b * 0.3 + avg * 0.7)
    );
  }
}

/**
 * Lighten a color by a percentage
 */
export function lightenColor(hex: string, percent: number): string {
  const rgb = hexToRgb(hex);
  return rgbToHex(
    Math.min(255, Math.round(rgb.r + (255 - rgb.r) * percent)),
    Math.min(255, Math.round(rgb.g + (255 - rgb.g) * percent)),
    Math.min(255, Math.round(rgb.b + (255 - rgb.b) * percent))
  );
}

/**
 * Darken a color by a percentage
 */
export function darkenColor(hex: string, percent: number): string {
  const rgb = hexToRgb(hex);
  return rgbToHex(
    Math.round(rgb.r * (1 - percent)),
    Math.round(rgb.g * (1 - percent)),
    Math.round(rgb.b * (1 - percent))
  );
}

// ============================================================================
// Professional Background Generation
// ============================================================================

/**
 * Create a professional gradient background
 */
export async function createGradientBackground(
  width: number,
  height: number,
  color1: string,
  color2: string,
  direction: 'vertical' | 'horizontal' | 'diagonal' = 'vertical'
): Promise<Buffer> {
  const rgb1 = hexToRgb(color1);
  const rgb2 = hexToRgb(color2);

  // Create raw pixel data for gradient
  const pixels = Buffer.alloc(width * height * 3);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let t: number;
      switch (direction) {
        case 'horizontal':
          t = x / width;
          break;
        case 'diagonal':
          t = (x / width + y / height) / 2;
          break;
        case 'vertical':
        default:
          t = y / height;
          break;
      }

      const idx = (y * width + x) * 3;
      pixels[idx] = Math.round(rgb1.r + (rgb2.r - rgb1.r) * t);
      pixels[idx + 1] = Math.round(rgb1.g + (rgb2.g - rgb1.g) * t);
      pixels[idx + 2] = Math.round(rgb1.b + (rgb2.b - rgb1.b) * t);
    }
  }

  return sharp(pixels, { raw: { width, height, channels: 3 } })
    .png()
    .toBuffer();
}

/**
 * Create elegant vignette overlay
 */
export async function createVignetteOverlay(
  width: number,
  height: number,
  intensity: number = 0.3
): Promise<Buffer> {
  const pixels = Buffer.alloc(width * height * 4);
  const centerX = width / 2;
  const centerY = height / 2;
  const maxDist = Math.sqrt(centerX * centerX + centerY * centerY);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x - centerX;
      const dy = y - centerY;
      const dist = Math.sqrt(dx * dx + dy * dy) / maxDist;
      const vignette = Math.pow(dist, 2) * intensity;

      const idx = (y * width + x) * 4;
      pixels[idx] = 0; // R
      pixels[idx + 1] = 0; // G
      pixels[idx + 2] = 0; // B
      pixels[idx + 3] = Math.round(vignette * 255); // A
    }
  }

  return sharp(pixels, { raw: { width, height, channels: 4 } })
    .png()
    .toBuffer();
}

// ============================================================================
// Professional Image Templates
// ============================================================================

/**
 * Create a professional lifestyle background
 */
export async function createLifestyleBackground(
  width: number,
  height: number,
  brandKit: BrandKit,
  input: ProductInput
): Promise<Buffer> {
  const primaryColor = brandKit.primaryColor || '#1a1a2e';
  const accentColor = brandKit.accentColor || '#e94560';

  // Determine mood from vibe keywords
  const vibes = input.vibeKeywords.join(' ').toLowerCase();
  const isEvening = vibes.includes('evening') || vibes.includes('night') || vibes.includes('dark');
  const isLuxury = vibes.includes('luxury') || vibes.includes('premium') || vibes.includes('elegant');

  let bgColor1: string;
  let bgColor2: string;

  if (isEvening) {
    bgColor1 = darkenColor(primaryColor, 0.7);
    bgColor2 = darkenColor(primaryColor, 0.9);
  } else if (isLuxury) {
    bgColor1 = lightenColor(primaryColor, 0.8);
    bgColor2 = lightenColor(primaryColor, 0.6);
  } else {
    bgColor1 = lightenColor(primaryColor, 0.85);
    bgColor2 = lightenColor(accentColor, 0.7);
  }

  // Create gradient background
  const gradient = await createGradientBackground(width, height, bgColor1, bgColor2, 'diagonal');

  // Add vignette for depth
  const vignette = await createVignetteOverlay(width, height, 0.25);

  // Composite
  return sharp(gradient)
    .composite([{ input: vignette, blend: 'multiply' }])
    .png()
    .toBuffer();
}

/**
 * Create professional infographic background with layout zones
 */
export async function createInfographicBackground(
  width: number,
  height: number,
  brandKit: BrandKit
): Promise<Buffer> {
  const primaryColor = brandKit.primaryColor || '#1a1a2e';
  const bgColor = brandKit.safeBackgroundColor || '#f8f9fa';

  // Create elegant gradient
  const bg1 = lightenColor(bgColor, 0.3);
  const bg2 = bgColor;

  const gradient = await createGradientBackground(width, height, bg1, bg2, 'vertical');

  // Create accent bar SVG
  const accentHeight = Math.round(height * 0.15);
  const accentSvg = `
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <!-- Top accent bar -->
      <rect x="0" y="0" width="${width}" height="${accentHeight}" fill="${primaryColor}" opacity="0.9"/>

      <!-- Bottom accent bar -->
      <rect x="0" y="${height - accentHeight}" width="${width}" height="${accentHeight}" fill="${primaryColor}" opacity="0.9"/>

      <!-- Decorative lines -->
      <line x1="${width * 0.1}" y1="${height * 0.35}" x2="${width * 0.9}" y2="${height * 0.35}"
            stroke="${primaryColor}" stroke-width="1" opacity="0.2"/>
      <line x1="${width * 0.1}" y1="${height * 0.65}" x2="${width * 0.9}" y2="${height * 0.65}"
            stroke="${primaryColor}" stroke-width="1" opacity="0.2"/>
    </svg>
  `;

  return sharp(gradient)
    .composite([{ input: Buffer.from(accentSvg), top: 0, left: 0 }])
    .png()
    .toBuffer();
}

/**
 * Create professional mood/atmosphere background
 */
export async function createMoodBackground(
  width: number,
  height: number,
  brandKit: BrandKit,
  input: ProductInput
): Promise<Buffer> {
  const primaryColor = brandKit.primaryColor || '#1a1a2e';
  const accentColor = brandKit.accentColor || '#e94560';

  // Create atmospheric gradient based on vibe
  const vibes = input.vibeKeywords.join(' ').toLowerCase();

  let colors: [string, string];
  if (vibes.includes('romantic') || vibes.includes('sensual')) {
    colors = [darkenColor(accentColor, 0.3), darkenColor(primaryColor, 0.5)];
  } else if (vibes.includes('fresh') || vibes.includes('light')) {
    colors = [lightenColor(primaryColor, 0.9), lightenColor(accentColor, 0.8)];
  } else if (vibes.includes('mysterious') || vibes.includes('dark')) {
    colors = ['#0a0a15', darkenColor(primaryColor, 0.8)];
  } else {
    colors = [lightenColor(primaryColor, 0.7), darkenColor(primaryColor, 0.2)];
  }

  const gradient = await createGradientBackground(width, height, colors[0], colors[1], 'diagonal');
  const vignette = await createVignetteOverlay(width, height, 0.4);

  return sharp(gradient)
    .composite([{ input: vignette, blend: 'multiply' }])
    .png()
    .toBuffer();
}

// ============================================================================
// Professional Text Rendering
// ============================================================================

/**
 * Create professional notes infographic with text
 */
export async function createNotesInfographicComplete(
  backgroundBuffer: Buffer,
  width: number,
  height: number,
  input: ProductInput,
  brandKit: BrandKit
): Promise<Buffer> {
  const primaryColor = brandKit.primaryColor || '#1a1a2e';
  const accentColor = brandKit.accentColor || '#e94560';
  const bgColor = brandKit.safeBackgroundColor || '#f8f9fa';

  // Determine text color based on background
  const textColor = getTextColorForBackground(bgColor);
  const headerTextColor = getTextColorForBackground(primaryColor);

  // Format notes
  const formatNotes = (notes: string[]): string =>
    notes.slice(0, 3).map(n => n.charAt(0).toUpperCase() + n.slice(1)).join(' • ');

  const topNotes = formatNotes(input.topNotes) || 'Citrus • Fresh • Bright';
  const middleNotes = formatNotes(input.middleNotes) || 'Floral • Jasmine • Rose';
  const baseNotes = formatNotes(input.baseNotes) || 'Musk • Amber • Sandalwood';

  const margin = width * 0.1;
  const sectionHeight = height / 5;
  const centerX = width / 2;

  // Professional typography SVG
  const textOverlay = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <style>
      .product-name {
        font-family: 'Georgia', 'Times New Roman', serif;
        font-size: ${width * 0.04}px;
        font-weight: 600;
        letter-spacing: 0.1em;
        fill: ${headerTextColor};
      }
      .section-header {
        font-family: 'Arial', 'Helvetica', sans-serif;
        font-size: ${width * 0.018}px;
        font-weight: 600;
        letter-spacing: 0.25em;
        text-transform: uppercase;
        fill: ${accentColor};
      }
      .notes-text {
        font-family: 'Georgia', 'Times New Roman', serif;
        font-size: ${width * 0.028}px;
        font-weight: 400;
        letter-spacing: 0.05em;
        fill: ${textColor};
      }
      .size-text {
        font-family: 'Arial', 'Helvetica', sans-serif;
        font-size: ${width * 0.016}px;
        font-weight: 400;
        letter-spacing: 0.15em;
        text-transform: uppercase;
        fill: ${headerTextColor};
      }
    </style>
  </defs>

  <!-- Product Name Header -->
  <text x="${centerX}" y="${sectionHeight * 0.7}" text-anchor="middle" class="product-name">
    ${escapeXml(input.productName.toUpperCase())}
  </text>

  <!-- TOP NOTES -->
  <text x="${centerX}" y="${sectionHeight * 1.5}" text-anchor="middle" class="section-header">TOP NOTES</text>
  <text x="${centerX}" y="${sectionHeight * 1.8}" text-anchor="middle" class="notes-text">${escapeXml(topNotes)}</text>

  <!-- HEART NOTES -->
  <text x="${centerX}" y="${sectionHeight * 2.5}" text-anchor="middle" class="section-header">HEART NOTES</text>
  <text x="${centerX}" y="${sectionHeight * 2.8}" text-anchor="middle" class="notes-text">${escapeXml(middleNotes)}</text>

  <!-- BASE NOTES -->
  <text x="${centerX}" y="${sectionHeight * 3.5}" text-anchor="middle" class="section-header">BASE NOTES</text>
  <text x="${centerX}" y="${sectionHeight * 3.8}" text-anchor="middle" class="notes-text">${escapeXml(baseNotes)}</text>

  <!-- Size Footer -->
  <text x="${centerX}" y="${height - sectionHeight * 0.4}" text-anchor="middle" class="size-text">
    ${escapeXml(input.bottleSize)}
  </text>
</svg>`;

  return sharp(backgroundBuffer)
    .composite([{ input: Buffer.from(textOverlay), top: 0, left: 0 }])
    .png()
    .toBuffer();
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

