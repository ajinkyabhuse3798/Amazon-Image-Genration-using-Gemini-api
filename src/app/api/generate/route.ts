import { NextRequest, NextResponse } from 'next/server';
import type { ProductInput, BrandKit } from '@/types';
import { createJob } from '@/server/jobs';
import { runPipeline } from '@/server/pipeline';
import { saveUpload } from '@/lib/storage';
import { extractBrandKit } from '@/lib/brandkit';
import { v4 as uuidv4 } from 'uuid';

// ============================================================================
// Types
// ============================================================================

interface GenerateApiResponse {
  success: boolean;
  jobId?: string;
  error?: string;
  details?: string;
}

// ============================================================================
// Route Handler
// ============================================================================

export async function POST(request: NextRequest): Promise<NextResponse<GenerateApiResponse>> {
  try {
    const contentType = request.headers.get('content-type') || '';

    // Handle multipart form data (with file upload)
    if (contentType.includes('multipart/form-data')) {
      return handleMultipartRequest(request);
    }

    // Handle JSON request (uses previously uploaded image path)
    if (contentType.includes('application/json')) {
      return handleJsonRequest(request);
    }

    return NextResponse.json(
      {
        success: false,
        error: 'Unsupported content type. Use multipart/form-data or application/json.',
      },
      { status: 400 }
    );
  } catch (error) {
    console.error('Generate error:', error);

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to generate images',
      },
      { status: 500 }
    );
  }
}

// ============================================================================
// Multipart Form Data Handler
// ============================================================================

async function handleMultipartRequest(
  request: NextRequest
): Promise<NextResponse<GenerateApiResponse>> {
  const formData = await request.formData();

  // Extract product photo
  const productPhoto = formData.get('productPhoto') as File | null;
  if (!productPhoto) {
    return NextResponse.json(
      { success: false, error: 'Missing productPhoto in form data' },
      { status: 400 }
    );
  }

  // Extract and parse input JSON
  const inputJson = formData.get('input') as string | null;
  if (!inputJson) {
    return NextResponse.json(
      { success: false, error: 'Missing input JSON in form data' },
      { status: 400 }
    );
  }

  let input: ProductInput;
  let brandKit: BrandKit | undefined;

  try {
    const parsed = JSON.parse(inputJson);
    input = parsed.input || parsed;
    brandKit = parsed.brandKit;
  } catch {
    return NextResponse.json(
      { success: false, error: 'Invalid input JSON format' },
      { status: 400 }
    );
  }

  // Save uploaded image
  const photoBuffer = Buffer.from(await productPhoto.arrayBuffer());
  const photoExtension = productPhoto.type.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg';
  const photoFileName = `${uuidv4()}.${photoExtension}`;
  const uploadedImagePath = await saveUpload(photoFileName, photoBuffer);

  // Update input with uploaded path
  input.uploadedImagePath = uploadedImagePath;
  input.submittedAt = new Date().toISOString();

  // Extract or use provided brandKit
  if (!brandKit) {
    brandKit = await extractBrandKit(photoBuffer, productPhoto.type, uploadedImagePath);
  }

  // Create job and run pipeline
  const job = await createJob(input, brandKit);

  // Run pipeline asynchronously (don't await - let it run in background)
  runPipeline(job).catch((err) => {
    console.error(`Pipeline error for job ${job.jobId}:`, err);
  });

  return NextResponse.json({
    success: true,
    jobId: job.jobId,
  });
}

// ============================================================================
// JSON Request Handler
// ============================================================================

async function handleJsonRequest(
  request: NextRequest
): Promise<NextResponse<GenerateApiResponse>> {
  const body = await request.json();

  if (!body.input) {
    return NextResponse.json(
      { success: false, error: 'Missing input in request' },
      { status: 400 }
    );
  }

  const input: ProductInput = body.input;
  let brandKit: BrandKit = body.brandKit;

  // Validate that we have an uploaded image path
  if (!input.uploadedImagePath) {
    return NextResponse.json(
      { success: false, error: 'Missing uploadedImagePath in input. Upload an image first via /api/analyze.' },
      { status: 400 }
    );
  }

  // If no brandKit provided, create a default one
  if (!brandKit) {
    brandKit = createDefaultBrandKit();
  }

  // Create job
  const job = await createJob(input, brandKit);

  // Run pipeline asynchronously
  runPipeline(job).catch((err) => {
    console.error(`Pipeline error for job ${job.jobId}:`, err);
  });

  return NextResponse.json({
    success: true,
    jobId: job.jobId,
  });
}

// ============================================================================
// Helpers
// ============================================================================

function createDefaultBrandKit(): BrandKit {
  return {
    colorPalette: ['#1a1a2e', '#16213e', '#e94560', '#f8f9fa', '#6c757d'],
    primaryColor: '#1a1a2e',
    accentColor: '#e94560',
    safeBackgroundColor: '#f8f9fa',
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
