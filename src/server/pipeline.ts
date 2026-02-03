/**
 * Professional Image Generation Pipeline
 *
 * Orchestrates the generation of all 4 Amazon listing images:
 * 1. MAIN - Product on white background (no AI generation)
 * 2. LIFESTYLE - AI background with product composite
 * 3. INFOGRAPHIC - Professional notes layout with brand colors
 * 4. MOOD - AI atmospheric scene with product
 *
 * Uses Gemini API when available, falls back to professional
 * gradient-based designs when API is unavailable.
 */

import path from 'path';
import type { ImageJob, GeneratedImage, BrandKit, ProductInput } from '@/types';
import { IMAGE_VARIANT_SPECS } from '@/types';
import { updateJob, updateJobProgress, completeJob, failJob } from './jobs';
import { getJobDirectory } from '@/lib/storage';
import {
  createMainImage,
  compositeProductOnBackground,
  generateFileName,
} from '@/lib/image';
import {
  createLifestyleBackground,
  createInfographicBackground,
  createMoodBackground,
  createNotesInfographicComplete,
} from '@/lib/imageGen';
import { checkMainImageCompliance } from '@/lib/compliance';
import {
  generateImageTextOnly,
  GeminiError,
  type AspectRatio,
} from '@/lib/gemini';
import sharp from 'sharp';

// ============================================================================
// Main Pipeline Entry Point
// ============================================================================

export async function runPipeline(job: ImageJob): Promise<void> {
  const jobId = job.jobId;

  try {
    await updateJob(jobId, { status: 'processing' });

    const jobDir = await getJobDirectory(jobId);
    const images: GeneratedImage[] = [];

    // Step 1: Generate MAIN image (25%)
    await updateJobProgress(jobId, 10, 'Creating MAIN image...');
    const mainImage = await generateMainImage(job, jobDir);
    images.push(mainImage);
    await updateJob(jobId, { images });

    // Step 2: Run compliance check on MAIN image (35%)
    await updateJobProgress(jobId, 30, 'Running compliance checks...');
    const complianceReport = await checkMainImageCompliance(mainImage.filePath);
    await updateJob(jobId, { complianceReport });

    // Step 3-5: Generate secondary images in parallel for speed
    await updateJobProgress(jobId, 40, 'Generating professional images...');

    const [lifestyleImage, infographicImage, moodImage] = await Promise.all([
      generateLifestyleImage(job, jobDir),
      generateInfographicImage(job, jobDir),
      generateMoodImage(job, jobDir),
    ]);

    images.push(lifestyleImage);
    images.push(infographicImage);
    images.push(moodImage);
    await updateJob(jobId, { images });

    // Complete
    await completeJob(jobId);
  } catch (error) {
    console.error(`Pipeline failed for job ${jobId}:`, error);
    await failJob(
      jobId,
      error instanceof Error ? error.message : 'Pipeline failed unexpectedly'
    );
  }
}

// ============================================================================
// MAIN Image Generation
// ============================================================================

async function generateMainImage(job: ImageJob, jobDir: string): Promise<GeneratedImage> {
  const spec = IMAGE_VARIANT_SPECS.MAIN;
  const fileName = generateFileName(job.input.productName, 'MAIN', spec.format);
  const outputPath = path.join(jobDir, fileName);

  const startTime = Date.now();

  const result = await createMainImage(
    job.input.uploadedImagePath,
    outputPath,
    spec.width,
    spec.height
  );

  return {
    variant: 'MAIN',
    filePath: result.filePath,
    fileName,
    fileSize: result.fileSize,
    generatedAt: new Date().toISOString(),
    durationMs: Date.now() - startTime,
    promptUsed: 'Product photo on white background (no AI generation)',
  };
}

// ============================================================================
// LIFESTYLE Image Generation
// ============================================================================

async function generateLifestyleImage(job: ImageJob, jobDir: string): Promise<GeneratedImage> {
  const spec = IMAGE_VARIANT_SPECS.LIFESTYLE;
  const fileName = generateFileName(job.input.productName, 'LIFESTYLE', spec.format);
  const outputPath = path.join(jobDir, fileName);

  const startTime = Date.now();
  let promptUsed = '';

  try {
    // Build professional Gemini prompt
    const prompt = buildProfessionalLifestylePrompt(job.input, job.brandKit);
    promptUsed = prompt;

    // Try Gemini API
    const generatedBackground = await generateImageTextOnly(prompt, {
      aspectRatio: spec.aspectRatio as AspectRatio,
    });

    // Composite product onto AI background
    const result = await compositeProductOnBackground(
      job.input.uploadedImagePath,
      generatedBackground.buffer,
      outputPath,
      spec.width,
      spec.height,
      { productScale: 0.35, position: 'bottom-center' }
    );

    return {
      variant: 'LIFESTYLE',
      filePath: result.filePath,
      fileName,
      fileSize: result.fileSize,
      generatedAt: new Date().toISOString(),
      durationMs: Date.now() - startTime,
      promptUsed,
    };
  } catch (error) {
    console.log('Using professional fallback for Lifestyle image');

    // Create professional fallback
    const bgBuffer = await createLifestyleBackground(
      spec.width,
      spec.height,
      job.brandKit,
      job.input
    );

    const result = await compositeProductOnBackground(
      job.input.uploadedImagePath,
      bgBuffer,
      outputPath,
      spec.width,
      spec.height,
      { productScale: 0.45, position: 'center' }
    );

    return {
      variant: 'LIFESTYLE',
      filePath: result.filePath,
      fileName,
      fileSize: result.fileSize,
      generatedAt: new Date().toISOString(),
      durationMs: Date.now() - startTime,
      promptUsed: 'Professional gradient background (API fallback)',
    };
  }
}

// ============================================================================
// INFOGRAPHIC Image Generation
// ============================================================================

async function generateInfographicImage(job: ImageJob, jobDir: string): Promise<GeneratedImage> {
  const spec = IMAGE_VARIANT_SPECS.INFOGRAPHIC;
  const fileName = generateFileName(job.input.productName, 'INFOGRAPHIC', spec.format);
  const outputPath = path.join(jobDir, fileName);

  const startTime = Date.now();
  let promptUsed = '';

  try {
    // Build Gemini prompt for abstract background
    const prompt = buildProfessionalInfographicPrompt(job.input, job.brandKit);
    promptUsed = prompt;

    // Try Gemini API for background
    const generatedBackground = await generateImageTextOnly(prompt, {
      aspectRatio: spec.aspectRatio as AspectRatio,
    });

    // Add text overlay locally for perfect accuracy
    const finalBuffer = await createNotesInfographicComplete(
      generatedBackground.buffer,
      spec.width,
      spec.height,
      job.input,
      job.brandKit
    );

    const result = await sharp(finalBuffer).png().toFile(outputPath);

    return {
      variant: 'INFOGRAPHIC',
      filePath: outputPath,
      fileName,
      fileSize: result.size,
      generatedAt: new Date().toISOString(),
      durationMs: Date.now() - startTime,
      promptUsed,
    };
  } catch (error) {
    console.log('Using professional fallback for Infographic image');

    // Create professional fallback with gradient background
    const bgBuffer = await createInfographicBackground(
      spec.width,
      spec.height,
      job.brandKit
    );

    const finalBuffer = await createNotesInfographicComplete(
      bgBuffer,
      spec.width,
      spec.height,
      job.input,
      job.brandKit
    );

    const result = await sharp(finalBuffer).png().toFile(outputPath);

    return {
      variant: 'INFOGRAPHIC',
      filePath: outputPath,
      fileName,
      fileSize: result.size,
      generatedAt: new Date().toISOString(),
      durationMs: Date.now() - startTime,
      promptUsed: 'Professional branded infographic (API fallback)',
    };
  }
}

// ============================================================================
// MOOD Image Generation
// ============================================================================

async function generateMoodImage(job: ImageJob, jobDir: string): Promise<GeneratedImage> {
  const spec = IMAGE_VARIANT_SPECS.MOOD;
  const fileName = generateFileName(job.input.productName, 'MOOD', spec.format);
  const outputPath = path.join(jobDir, fileName);

  const startTime = Date.now();
  let promptUsed = '';

  try {
    // Build professional Gemini prompt
    const prompt = buildProfessionalMoodPrompt(job.input, job.brandKit);
    promptUsed = prompt;

    // Try Gemini API
    const generatedBackground = await generateImageTextOnly(prompt, {
      aspectRatio: spec.aspectRatio as AspectRatio,
    });

    // Composite product onto AI background
    const result = await compositeProductOnBackground(
      job.input.uploadedImagePath,
      generatedBackground.buffer,
      outputPath,
      spec.width,
      spec.height,
      { productScale: 0.4, position: 'center' }
    );

    return {
      variant: 'MOOD',
      filePath: result.filePath,
      fileName,
      fileSize: result.fileSize,
      generatedAt: new Date().toISOString(),
      durationMs: Date.now() - startTime,
      promptUsed,
    };
  } catch (error) {
    console.log('Using professional fallback for Mood image');

    // Create professional fallback
    const bgBuffer = await createMoodBackground(
      spec.width,
      spec.height,
      job.brandKit,
      job.input
    );

    const result = await compositeProductOnBackground(
      job.input.uploadedImagePath,
      bgBuffer,
      outputPath,
      spec.width,
      spec.height,
      { productScale: 0.5, position: 'center' }
    );

    return {
      variant: 'MOOD',
      filePath: result.filePath,
      fileName,
      fileSize: result.fileSize,
      generatedAt: new Date().toISOString(),
      durationMs: Date.now() - startTime,
      promptUsed: 'Professional atmospheric background (API fallback)',
    };
  }
}

// ============================================================================
// Professional Prompt Builders
// ============================================================================

function buildProfessionalLifestylePrompt(input: ProductInput, brandKit: BrandKit): string {
  const colors = brandKit.colorPalette.slice(0, 3).join(', ');
  const vibes = input.vibeKeywords.slice(0, 4).join(', ');
  const gender = input.genderTarget;

  return `Create a luxury perfume advertisement background image for professional Amazon listing.

STYLE: High-end fashion editorial photography, luxury brand campaign aesthetic
MOOD: ${vibes}
TARGET: ${gender === 'male' ? 'Sophisticated masculine' : gender === 'female' ? 'Elegant feminine' : 'Modern unisex'}

REQUIREMENTS:
- Premium studio lighting with soft shadows
- Elegant, minimalist composition
- Subtle bokeh effect in background
- Color palette harmony: ${colors}
- Leave center-bottom area empty for product placement
- No people, no hands, no text, no logos
- 4:5 portrait aspect ratio
- Ultra high quality, 8K resolution feel

SCENE: Luxurious setting suggesting ${vibes} atmosphere
- Soft fabric textures or marble surfaces
- Subtle golden accents or reflections
- Professional product photography background

DO NOT include: text, watermarks, perfume bottles, people, hands, logos, brands`;
}

function buildProfessionalInfographicPrompt(input: ProductInput, brandKit: BrandKit): string {
  const primaryColor = brandKit.primaryColor;
  const accentColor = brandKit.accentColor;

  return `Create an elegant, abstract background for a perfume fragrance notes infographic.

STYLE: Premium cosmetics brand aesthetic, clean and sophisticated
PURPOSE: Background for text overlay showing TOP, HEART, BASE notes

REQUIREMENTS:
- Abstract, elegant design with flowing shapes
- Subtle gradient from light at top to slightly deeper at bottom
- Color scheme: harmonize with ${primaryColor} and ${accentColor}
- Very minimal, almost solid with subtle texture
- Large clear areas for text placement (top 20%, middle 50%, bottom 20%)
- No text, no typography, no words, no letters
- 1:1 square aspect ratio
- Soft, premium feel like luxury cosmetics packaging

VISUAL ELEMENTS:
- Subtle flowing curves or organic shapes
- Gentle light effects or soft glows
- Muted, sophisticated color transitions
- Hint of metallic or iridescent quality

DO NOT include: any text, words, letters, numbers, perfume bottles, people`;
}

function buildProfessionalMoodPrompt(input: ProductInput, brandKit: BrandKit): string {
  const colors = brandKit.colorPalette.slice(0, 3).join(', ');
  const vibes = input.vibeKeywords.slice(0, 4).join(', ');

  // Determine time/atmosphere from vibes
  const vibeStr = vibes.toLowerCase();
  const isEvening = vibeStr.includes('evening') || vibeStr.includes('night') || vibeStr.includes('romantic');
  const timeOfDay = isEvening ? 'Golden hour to evening, warm dramatic lighting' : 'Soft daylight, bright and fresh';

  return `Create an atmospheric, evocative background for luxury perfume brand imagery.

STYLE: High-end fragrance campaign, editorial mood photography
ATMOSPHERE: ${vibes}
TIME: ${timeOfDay}

REQUIREMENTS:
- Cinematic, atmospheric composition
- Rich depth and dimension
- Color harmony with: ${colors}
- Central area clear for product placement
- No people, no hands, no text
- 4:5 portrait aspect ratio
- Luxury lifestyle aesthetic

SCENE SUGGESTIONS based on "${vibes}":
${vibeStr.includes('romantic') ? '- Soft candlelight, rose petals, silk textures' : ''}
${vibeStr.includes('fresh') ? '- Morning dew, clean surfaces, natural elements' : ''}
${vibeStr.includes('mysterious') ? '- Deep shadows, dramatic lighting, enigmatic atmosphere' : ''}
${vibeStr.includes('luxury') ? '- Marble, gold accents, velvet, crystal' : ''}
- Always premium, never casual

DO NOT include: people, hands, text, logos, perfume bottles, faces`;
}

// ============================================================================
// Exports
// ============================================================================

export {
  generateMainImage,
  generateLifestyleImage,
  generateInfographicImage,
  generateMoodImage,
};
