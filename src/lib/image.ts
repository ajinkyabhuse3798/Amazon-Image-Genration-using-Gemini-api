import sharp from 'sharp';
import { v4 as uuidv4 } from 'uuid';
import type { ImageVariant, BrandKit, ProductInput } from '@/types';

// ============================================================================
// File Naming Utilities
// ============================================================================

export function generateFileName(
  productName: string,
  variant: ImageVariant,
  format: 'png' | 'jpg'
): string {
  const slug = slugify(productName);
  const timestamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0];
  return `${slug}_${variant}_${timestamp}.${format}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
}

export function generateJobId(): string {
  return uuidv4();
}

// ============================================================================
// MAIN Image: White Background with Centered Product
// ============================================================================

export async function createMainImage(
  sourcePath: string,
  outputPath: string,
  width: number,
  height: number
): Promise<{ filePath: string; fileSize: number }> {
  const image = sharp(sourcePath);
  const metadata = await image.metadata();

  // Calculate scaling to fill ~85% of the canvas
  const targetSize = Math.min(width, height) * 0.85;
  const sourceWidth = metadata.width || 100;
  const sourceHeight = metadata.height || 100;
  const sourceSize = Math.max(sourceWidth, sourceHeight);
  const scale = targetSize / sourceSize;

  const resizedWidth = Math.round(sourceWidth * scale);
  const resizedHeight = Math.round(sourceHeight * scale);

  // Create white canvas and composite the resized image centered
  const result = await sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 255, g: 255, b: 255 },
    },
  })
    .composite([
      {
        input: await image
          .resize(resizedWidth, resizedHeight, { fit: 'inside' })
          .toBuffer(),
        gravity: 'center',
      },
    ])
    .png()
    .toFile(outputPath);

  return {
    filePath: outputPath,
    fileSize: result.size,
  };
}

// ============================================================================
// Product Cutout Extraction (MVP: Basic Alpha Mask)
// ============================================================================

/**
 * Extract product from image with basic background removal.
 * For MVP, we use edge detection + thresholding to create a rough mask.
 * This is a stub that can be replaced with a more sophisticated solution.
 */
export async function extractProductCutout(
  sourcePath: string
): Promise<{ buffer: Buffer; width: number; height: number }> {
  const image = sharp(sourcePath);
  const metadata = await image.metadata();

  // For MVP: just return the image with preserved alpha if it has one,
  // otherwise return the image as-is (we'll composite it onto the background)
  // A production solution would use AI-based background removal

  let buffer: Buffer;

  if (metadata.hasAlpha) {
    // Image already has transparency
    buffer = await image.png().toBuffer();
  } else {
    // Attempt basic white background removal
    // This is a simple heuristic - production would use AI segmentation
    buffer = await removeWhiteBackground(image);
  }

  return {
    buffer,
    width: metadata.width || 0,
    height: metadata.height || 0,
  };
}

/**
 * Basic white background removal using color thresholding.
 * This is an MVP solution - production would use proper segmentation.
 */
async function removeWhiteBackground(image: sharp.Sharp): Promise<Buffer> {
  const { data, info } = await image
    .raw()
    .toBuffer({ resolveWithObject: true });

  const width = info.width;
  const height = info.height;
  const channels = info.channels;

  // Create RGBA buffer
  const rgbaBuffer = Buffer.alloc(width * height * 4);

  for (let i = 0; i < width * height; i++) {
    const srcIdx = i * channels;
    const dstIdx = i * 4;

    const r = data[srcIdx];
    const g = data[srcIdx + 1];
    const b = data[srcIdx + 2];

    // Copy RGB values
    rgbaBuffer[dstIdx] = r;
    rgbaBuffer[dstIdx + 1] = g;
    rgbaBuffer[dstIdx + 2] = b;

    // Calculate if pixel is "white-ish" (near white background)
    const brightness = (r + g + b) / 3;
    const isWhite = brightness > 240 && Math.abs(r - g) < 15 && Math.abs(g - b) < 15;

    // Set alpha: transparent for white, opaque for product
    rgbaBuffer[dstIdx + 3] = isWhite ? 0 : 255;
  }

  // Convert raw RGBA back to PNG with transparency
  return sharp(rgbaBuffer, {
    raw: {
      width,
      height,
      channels: 4,
    },
  })
    .png()
    .toBuffer();
}

// ============================================================================
// Composite Product onto Background
// ============================================================================

/**
 * Composite product cutout onto a generated background.
 * Positions the product at a specified location with appropriate sizing.
 */
export async function compositeProductOnBackground(
  productPath: string,
  backgroundBuffer: Buffer,
  outputPath: string,
  width: number,
  height: number,
  options: {
    productScale?: number; // Fraction of height (0.0-1.0)
    position?: 'center' | 'bottom-center' | 'lower-third';
  } = {}
): Promise<{ filePath: string; fileSize: number }> {
  const { productScale = 0.4, position = 'bottom-center' } = options;

  // Get product cutout
  const productCutout = await extractProductCutout(productPath);

  // Calculate product dimensions
  const productHeight = Math.round(height * productScale);
  const aspectRatio = productCutout.width / productCutout.height;
  const productWidth = Math.round(productHeight * aspectRatio);

  // Resize product
  const resizedProduct = await sharp(productCutout.buffer)
    .resize(productWidth, productHeight, { fit: 'inside' })
    .toBuffer();

  // Get actual resized dimensions
  const resizedMeta = await sharp(resizedProduct).metadata();
  const finalWidth = resizedMeta.width || productWidth;
  const finalHeight = resizedMeta.height || productHeight;

  // Calculate position
  let left: number;
  let top: number;

  switch (position) {
    case 'center':
      left = Math.round((width - finalWidth) / 2);
      top = Math.round((height - finalHeight) / 2);
      break;
    case 'lower-third':
      left = Math.round((width - finalWidth) / 2);
      top = Math.round(height * 0.6);
      break;
    case 'bottom-center':
    default:
      left = Math.round((width - finalWidth) / 2);
      top = Math.round(height * 0.55);
      break;
  }

  // Composite
  const result = await sharp(backgroundBuffer)
    .resize(width, height, { fit: 'cover' })
    .composite([
      {
        input: resizedProduct,
        left,
        top,
      },
    ])
    .jpeg({ quality: 90 })
    .toFile(outputPath);

  return {
    filePath: outputPath,
    fileSize: result.size,
  };
}

// ============================================================================
// Infographic: Background with Text Overlay
// ============================================================================

/**
 * Create notes infographic with text overlay.
 * Generates text as SVG and composites onto background.
 */
export async function createNotesInfographic(
  backgroundBuffer: Buffer,
  outputPath: string,
  input: ProductInput,
  brandKit: BrandKit,
  width: number,
  height: number
): Promise<{ filePath: string; fileSize: number }> {
  // Generate text overlay as SVG
  const svgOverlay = generateNotesOverlaySvg(input, brandKit, width, height);

  // Composite text overlay onto background
  const result = await sharp(backgroundBuffer)
    .resize(width, height, { fit: 'cover' })
    .composite([
      {
        input: Buffer.from(svgOverlay),
        top: 0,
        left: 0,
      },
    ])
    .png()
    .toFile(outputPath);

  return {
    filePath: outputPath,
    fileSize: result.size,
  };
}

/**
 * Generate SVG text overlay for fragrance notes.
 */
function generateNotesOverlaySvg(
  input: ProductInput,
  brandKit: BrandKit,
  width: number,
  height: number
): string {
  const primaryColor = brandKit.primaryColor || '#1a1a2e';
  const accentColor = brandKit.accentColor || '#e94560';
  const bgColor = brandKit.safeBackgroundColor || '#f8f9fa';

  // Text styling based on BrandKit
  const fontWeight = brandKit.textStyle?.fontWeight || 400;
  const letterSpacing = brandKit.textStyle?.letterSpacing === 'wide' ? '0.15em' :
                        brandKit.textStyle?.letterSpacing === 'tight' ? '-0.02em' : '0.05em';
  const textTransform = brandKit.textStyle?.textCase === 'uppercase' ? 'uppercase' :
                        brandKit.textStyle?.textCase === 'lowercase' ? 'lowercase' : 'capitalize';

  // Format notes (limit to 3 per section for clean display)
  const topNotes = input.topNotes.slice(0, 3).join(' • ') || 'Fresh Opening';
  const middleNotes = input.middleNotes.slice(0, 3).join(' • ') || 'Floral Heart';
  const baseNotes = input.baseNotes.slice(0, 3).join(' • ') || 'Warm Base';

  // Calculate positions
  const margin = width * 0.15;
  const centerX = width / 2;
  const sectionHeight = height / 4;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500;600&amp;family=Montserrat:wght@300;400;500&amp;display=swap');

      .section-label {
        font-family: 'Montserrat', 'Helvetica Neue', sans-serif;
        font-weight: ${fontWeight};
        font-size: ${width * 0.025}px;
        letter-spacing: ${letterSpacing};
        text-transform: ${textTransform};
        fill: ${accentColor};
      }

      .notes-text {
        font-family: 'Playfair Display', Georgia, serif;
        font-weight: 400;
        font-size: ${width * 0.035}px;
        letter-spacing: 0.02em;
        fill: ${primaryColor};
      }

      .product-name {
        font-family: 'Playfair Display', Georgia, serif;
        font-weight: 600;
        font-size: ${width * 0.045}px;
        letter-spacing: 0.05em;
        fill: ${primaryColor};
      }

      .divider {
        stroke: ${accentColor};
        stroke-width: 1;
        opacity: 0.3;
      }
    </style>
  </defs>

  <!-- Semi-transparent overlay for readability -->
  <rect x="0" y="0" width="${width}" height="${height}" fill="${bgColor}" opacity="0.7"/>

  <!-- Product Name at Top -->
  <text x="${centerX}" y="${sectionHeight * 0.8}" text-anchor="middle" class="product-name">
    ${escapeXml(input.productName)}
  </text>

  <!-- Divider -->
  <line x1="${margin}" y1="${sectionHeight}" x2="${width - margin}" y2="${sectionHeight}" class="divider"/>

  <!-- TOP NOTES Section -->
  <text x="${centerX}" y="${sectionHeight * 1.4}" text-anchor="middle" class="section-label">
    TOP NOTES
  </text>
  <text x="${centerX}" y="${sectionHeight * 1.7}" text-anchor="middle" class="notes-text">
    ${escapeXml(topNotes)}
  </text>

  <!-- HEART NOTES Section -->
  <text x="${centerX}" y="${sectionHeight * 2.2}" text-anchor="middle" class="section-label">
    HEART NOTES
  </text>
  <text x="${centerX}" y="${sectionHeight * 2.5}" text-anchor="middle" class="notes-text">
    ${escapeXml(middleNotes)}
  </text>

  <!-- BASE NOTES Section -->
  <text x="${centerX}" y="${sectionHeight * 3.0}" text-anchor="middle" class="section-label">
    BASE NOTES
  </text>
  <text x="${centerX}" y="${sectionHeight * 3.3}" text-anchor="middle" class="notes-text">
    ${escapeXml(baseNotes)}
  </text>

  <!-- Bottom accent line -->
  <line x1="${margin}" y1="${height - sectionHeight * 0.4}" x2="${width - margin}" y2="${height - sectionHeight * 0.4}" class="divider"/>

  <!-- Size info -->
  <text x="${centerX}" y="${height - sectionHeight * 0.15}" text-anchor="middle" class="section-label">
    ${escapeXml(input.bottleSize)}
  </text>
</svg>`;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// ============================================================================
// Placeholder Image Generation (Fallback)
// ============================================================================

export async function createPlaceholderImage(
  outputPath: string,
  width: number,
  height: number,
  variant: ImageVariant,
  format: 'png' | 'jpg'
): Promise<{ filePath: string; fileSize: number }> {
  const colors: Record<ImageVariant, { r: number; g: number; b: number }> = {
    MAIN: { r: 255, g: 255, b: 255 },
    LIFESTYLE: { r: 240, g: 235, b: 230 },
    INFOGRAPHIC: { r: 245, g: 245, b: 250 },
    MOOD: { r: 235, g: 230, b: 240 },
  };

  const builder = sharp({
    create: {
      width,
      height,
      channels: 3,
      background: colors[variant],
    },
  });

  let result;
  if (format === 'png') {
    result = await builder.png().toFile(outputPath);
  } else {
    result = await builder.jpeg({ quality: 90 }).toFile(outputPath);
  }

  return {
    filePath: outputPath,
    fileSize: result.size,
  };
}

// ============================================================================
// Image Metadata Utilities
// ============================================================================

export async function getImageMetadata(
  imagePath: string
): Promise<{ width: number; height: number; format: string; size: number }> {
  const metadata = await sharp(imagePath).metadata();
  const stats = await sharp(imagePath).toBuffer();

  return {
    width: metadata.width || 0,
    height: metadata.height || 0,
    format: metadata.format || 'unknown',
    size: stats.length,
  };
}

/**
 * Convert a buffer to base64 for API responses.
 */
export function bufferToBase64(buffer: Buffer): string {
  return buffer.toString('base64');
}

/**
 * Get MIME type from file extension or buffer.
 */
export function getMimeType(format: 'png' | 'jpg' | 'jpeg' | 'webp'): string {
  const mimeTypes: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
  };
  return mimeTypes[format] || 'image/png';
}
