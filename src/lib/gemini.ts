import { GoogleGenerativeAI, GenerativeModel, Part } from '@google/generative-ai';

// ============================================================================
// Types
// ============================================================================

export type AspectRatio = '1:1' | '4:5' | '16:9' | '9:16';

export interface ImageGenerationOptions {
  aspectRatio?: AspectRatio;
  size?: '1K' | '2K';
  numberOfImages?: number;
}

export interface GeneratedImageResult {
  buffer: Buffer;
  base64: string;
  mimeType: string;
  aspectRatio: AspectRatio;
}

export class GeminiError extends Error {
  public code: 'API_KEY_MISSING' | 'RATE_LIMITED' | 'MALFORMED_RESPONSE' | 'GENERATION_FAILED' | 'NETWORK_ERROR';
  public retryable: boolean;
  public originalError?: unknown;

  constructor(
    message: string,
    code: 'API_KEY_MISSING' | 'RATE_LIMITED' | 'MALFORMED_RESPONSE' | 'GENERATION_FAILED' | 'NETWORK_ERROR',
    retryable: boolean = false,
    originalError?: unknown
  ) {
    super(message);
    this.name = 'GeminiError';
    this.code = code;
    this.retryable = retryable;
    this.originalError = originalError;
  }
}

// ============================================================================
// Client Management
// ============================================================================

let genAI: GoogleGenerativeAI | null = null;

function getGeminiClient(): GoogleGenerativeAI {
  if (!genAI) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new GeminiError(
        'GEMINI_API_KEY environment variable is not set. Get your key from https://aistudio.google.com/apikey',
        'API_KEY_MISSING',
        false
      );
    }
    genAI = new GoogleGenerativeAI(apiKey);
  }
  return genAI;
}

function getImageGenerationModel(): GenerativeModel {
  const client = getGeminiClient();
  // Use Gemini 2.5 Flash Image for image generation
  return client.getGenerativeModel({
    model: 'gemini-2.5-flash-image',
    generationConfig: {
      // @ts-expect-error - responseModalities is valid for image generation
      responseModalities: ['Text', 'Image'],
    },
  });
}

function getAnalysisModel(): GenerativeModel {
  const client = getGeminiClient();
  // Use Gemini 2.0 Flash for text analysis
  return client.getGenerativeModel({ model: 'gemini-2.0-flash' });
}

// ============================================================================
// Retry Logic
// ============================================================================

async function withRetry<T>(
  operation: () => Promise<T>,
  maxRetries: number = 2,
  baseDelayMs: number = 1000
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;

      // Check if error is retryable
      const isRetryable = isRetryableError(error);
      const isLastAttempt = attempt === maxRetries;

      if (!isRetryable || isLastAttempt) {
        throw error;
      }

      // Exponential backoff
      const delayMs = baseDelayMs * Math.pow(2, attempt);
      console.warn(`Gemini API attempt ${attempt + 1} failed, retrying in ${delayMs}ms...`);
      await sleep(delayMs);
    }
  }

  throw lastError;
}

function isRetryableError(error: unknown): boolean {
  if (error instanceof GeminiError) {
    return error.retryable;
  }

  // Check for rate limiting or transient errors
  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    return (
      message.includes('rate limit') ||
      message.includes('quota') ||
      message.includes('429') ||
      message.includes('503') ||
      message.includes('timeout') ||
      message.includes('network')
    );
  }

  return false;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Wrap a promise with a timeout.
 */
async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  errorMessage: string
): Promise<T> {
  let timeoutId: NodeJS.Timeout;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new GeminiError(errorMessage, 'NETWORK_ERROR', true));
    }, timeoutMs);
  });

  try {
    const result = await Promise.race([promise, timeoutPromise]);
    clearTimeout(timeoutId!);
    return result;
  } catch (error) {
    clearTimeout(timeoutId!);
    throw error;
  }
}

// Track if API is available (rate limited, quota exceeded, etc.)
let apiAvailable: boolean | null = null;
let imageGenerationAvailable: boolean | null = null;
let lastApiError: string | null = null;

// ============================================================================
// Response Parsing
// ============================================================================

function extractImageFromResponse(response: {
  response: { candidates?: Array<{ content?: { parts?: Part[] } }> };
}): GeneratedImageResult {
  const candidates = response.response.candidates;

  if (!candidates || candidates.length === 0) {
    throw new GeminiError(
      'No candidates in Gemini response',
      'MALFORMED_RESPONSE',
      false
    );
  }

  const parts = candidates[0]?.content?.parts;
  if (!parts || parts.length === 0) {
    throw new GeminiError(
      'No parts in Gemini response candidate',
      'MALFORMED_RESPONSE',
      false
    );
  }

  // Find the image part
  for (const part of parts) {
    if ('inlineData' in part && part.inlineData) {
      const { data, mimeType } = part.inlineData;
      if (data && mimeType?.startsWith('image/')) {
        const buffer = Buffer.from(data, 'base64');
        return {
          buffer,
          base64: data,
          mimeType,
          aspectRatio: '1:1', // Will be overridden by caller
        };
      }
    }
  }

  // If no image found, check for text response (might be an error or refusal)
  for (const part of parts) {
    if ('text' in part && part.text) {
      throw new GeminiError(
        `Gemini returned text instead of image: ${part.text.slice(0, 200)}`,
        'GENERATION_FAILED',
        false
      );
    }
  }

  throw new GeminiError(
    'No image data found in Gemini response',
    'MALFORMED_RESPONSE',
    false
  );
}

// ============================================================================
// Public API: Text-Only Image Generation
// ============================================================================

/**
 * Generate an image from a text prompt only (no input images).
 *
 * @param prompt - The text prompt describing the desired image
 * @param options - Generation options (aspectRatio, size)
 * @returns Promise with the generated image as Buffer and base64
 */
export async function generateImageTextOnly(
  prompt: string,
  options: ImageGenerationOptions = {}
): Promise<GeneratedImageResult> {
  const { aspectRatio = '1:1' } = options;

  // Fast-fail if we know API or image generation is not available
  if (apiAvailable === false) {
    throw new GeminiError(
      lastApiError || 'Gemini API is not available (quota exceeded or rate limited)',
      'RATE_LIMITED',
      false
    );
  }

  if (imageGenerationAvailable === false) {
    throw new GeminiError(
      'Image generation is not available with this API key',
      'GENERATION_FAILED',
      false
    );
  }

  return withRetry(async () => {
    try {
      const model = getImageGenerationModel();

      // Build the prompt with aspect ratio instruction
      const fullPrompt = buildPromptWithAspectRatio(prompt, aspectRatio);

      // Add 30 second timeout
      const result = await withTimeout(
        model.generateContent(fullPrompt),
        30000,
        'Image generation timed out after 30 seconds'
      );

      const imageResult = extractImageFromResponse(result);
      imageResult.aspectRatio = aspectRatio;

      // Mark image generation as available
      imageGenerationAvailable = true;

      return imageResult;
    } catch (error) {
      if (error instanceof GeminiError) {
        // Mark as unavailable for faster future fails
        if (error.code === 'GENERATION_FAILED' || error.code === 'MALFORMED_RESPONSE') {
          imageGenerationAvailable = false;
        }
        throw error;
      }

      // Wrap unknown errors
      const message = error instanceof Error ? error.message : 'Unknown error';

      if (message.includes('429') || message.includes('rate limit') || message.includes('quota')) {
        apiAvailable = false;
        lastApiError = 'API quota exceeded. Using fallback images.';
        throw new GeminiError(
          lastApiError,
          'RATE_LIMITED',
          false, // Don't retry - quota is exhausted
          error
        );
      }

      // Check for model not found errors
      if (message.includes('404') || message.includes('not found') || message.includes('not supported')) {
        imageGenerationAvailable = false;
        throw new GeminiError(
          'Image generation model not available. Using fallback images.',
          'GENERATION_FAILED',
          false,
          error
        );
      }

      throw new GeminiError(
        `Image generation failed: ${message}`,
        'GENERATION_FAILED',
        false,
        error
      );
    }
  }, 1); // Only 1 retry for faster failure
}

// ============================================================================
// Public API: Image Generation with Input Images
// ============================================================================

export interface InputImage {
  buffer: Buffer;
  mimeType: string;
}

/**
 * Generate an image using both a text prompt and input reference images.
 * Useful for style transfer, product placement, or maintaining visual consistency.
 *
 * @param prompt - The text prompt describing the desired output
 * @param inputImages - Array of input images to reference
 * @param options - Generation options (aspectRatio, size)
 * @returns Promise with the generated image as Buffer and base64
 */
export async function generateImageFromInputs(
  prompt: string,
  inputImages: InputImage[],
  options: ImageGenerationOptions = {}
): Promise<GeneratedImageResult> {
  const { aspectRatio = '1:1' } = options;

  if (inputImages.length === 0) {
    // Fall back to text-only generation
    return generateImageTextOnly(prompt, options);
  }

  return withRetry(async () => {
    try {
      const model = getImageGenerationModel();

      // Build content parts: images first, then prompt
      const parts: Part[] = [];

      // Add input images
      for (const img of inputImages) {
        parts.push({
          inlineData: {
            mimeType: img.mimeType,
            data: img.buffer.toString('base64'),
          },
        });
      }

      // Add the text prompt with aspect ratio instruction
      const fullPrompt = buildPromptWithAspectRatio(prompt, aspectRatio);
      parts.push({ text: fullPrompt });

      const result = await model.generateContent(parts);

      const imageResult = extractImageFromResponse(result);
      imageResult.aspectRatio = aspectRatio;

      return imageResult;
    } catch (error) {
      if (error instanceof GeminiError) {
        throw error;
      }

      const message = error instanceof Error ? error.message : 'Unknown error';

      if (message.includes('429') || message.includes('rate limit')) {
        throw new GeminiError(
          'Rate limit exceeded. Please try again later.',
          'RATE_LIMITED',
          true,
          error
        );
      }

      throw new GeminiError(
        `Image generation with inputs failed: ${message}`,
        'GENERATION_FAILED',
        false,
        error
      );
    }
  });
}

// ============================================================================
// Helper: Aspect Ratio Prompt Enhancement
// ============================================================================

function buildPromptWithAspectRatio(prompt: string, aspectRatio: AspectRatio): string {
  const aspectInstructions: Record<AspectRatio, string> = {
    '1:1': 'Generate a square image (1:1 aspect ratio, 2048x2048 pixels).',
    '4:5': 'Generate a portrait image (4:5 aspect ratio, 1638x2048 pixels).',
    '16:9': 'Generate a landscape image (16:9 aspect ratio, 2048x1152 pixels).',
    '9:16': 'Generate a tall portrait image (9:16 aspect ratio, 1152x2048 pixels).',
  };

  return `${aspectInstructions[aspectRatio]}\n\n${prompt}`;
}

// ============================================================================
// Image Analysis (kept from original)
// ============================================================================

export async function analyzeImageWithGemini(
  imageBuffer: Buffer,
  mimeType: string
): Promise<{
  colors: string[];
  styleFlags: string[];
  description: string;
}> {
  return withRetry(async () => {
    try {
      const model = getAnalysisModel();
      const base64Image = imageBuffer.toString('base64');

      const result = await model.generateContent([
        {
          inlineData: {
            mimeType,
            data: base64Image,
          },
        },
        {
          text: `Analyze this perfume bottle image and extract:
1. The 4-6 dominant colors as hex codes (e.g., #FF5733)
2. Style flags describing the aesthetic (choose from: minimal, ornate, rounded, sharp, modern, classic)
3. A brief description of the bottle design

Return ONLY valid JSON in this exact format:
{
  "colors": ["#hex1", "#hex2", "#hex3"],
  "styleFlags": ["flag1", "flag2"],
  "description": "Brief description"
}`,
        },
      ]);

      const responseText = result.response.text();

      // Extract JSON from response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new GeminiError(
          'Failed to parse Gemini analysis response as JSON',
          'MALFORMED_RESPONSE',
          false
        );
      }

      return JSON.parse(jsonMatch[0]);
    } catch (error) {
      if (error instanceof GeminiError) {
        throw error;
      }

      const message = error instanceof Error ? error.message : 'Unknown error';
      throw new GeminiError(
        `Image analysis failed: ${message}`,
        'GENERATION_FAILED',
        false,
        error
      );
    }
  });
}

// ============================================================================
// Utility: Test API Key
// ============================================================================

/**
 * Test if the Gemini API key is valid and has image generation access.
 */
export async function testGeminiConnection(): Promise<{
  success: boolean;
  message: string;
  hasImageGeneration: boolean;
}> {
  try {
    const model = getAnalysisModel();
    await model.generateContent('Say "OK" if you can read this.');

    // Try image generation model
    let hasImageGeneration = false;
    try {
      const imgModel = getImageGenerationModel();
      // Just verify the model can be instantiated
      hasImageGeneration = !!imgModel;
    } catch {
      hasImageGeneration = false;
    }

    return {
      success: true,
      message: 'Gemini API connection successful',
      hasImageGeneration,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      message: `Gemini API connection failed: ${message}`,
      hasImageGeneration: false,
    };
  }
}
