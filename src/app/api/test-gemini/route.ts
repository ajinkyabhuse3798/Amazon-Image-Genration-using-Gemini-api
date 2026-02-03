import { NextRequest, NextResponse } from 'next/server';
import { generateImageTextOnly, testGeminiConnection, GeminiError } from '@/lib/gemini';

/**
 * Test endpoint for Gemini image generation.
 * GET: Test connection
 * POST: Generate a test image from a prompt
 */

export async function GET(): Promise<NextResponse> {
  try {
    const result = await testGeminiConnection();
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : 'Connection test failed',
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();
    const prompt = body.prompt || 'A beautiful luxury perfume bottle on an elegant marble surface with soft lighting';
    const aspectRatio = body.aspectRatio || '1:1';

    // Log prompt for debugging (only first 100 chars)

    const result = await generateImageTextOnly(prompt, {
      aspectRatio: aspectRatio as '1:1' | '4:5',
    });

    return NextResponse.json({
      success: true,
      image: {
        base64: result.base64,
        mimeType: result.mimeType,
        aspectRatio: result.aspectRatio,
        bufferSize: result.buffer.length,
      },
    });
  } catch (error) {
    console.error('Test image generation error:', error);

    if (error instanceof GeminiError) {
      return NextResponse.json(
        {
          success: false,
          error: error.message,
          code: error.code,
          retryable: error.retryable,
        },
        { status: error.code === 'RATE_LIMITED' ? 429 : 500 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Image generation failed',
      },
      { status: 500 }
    );
  }
}
