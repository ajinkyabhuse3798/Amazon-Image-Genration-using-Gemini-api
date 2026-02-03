import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { saveUpload } from '@/lib/storage';
import { extractBrandKit } from '@/lib/brandkit';
import type { AnalyzeResponse } from '@/types';

export async function POST(request: NextRequest): Promise<NextResponse<AnalyzeResponse>> {
  try {
    const formData = await request.formData();
    const file = formData.get('image') as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No image file provided' },
        { status: 400 }
      );
    }

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { success: false, error: 'Invalid file type. Please upload JPG, PNG, or WebP.' },
        { status: 400 }
      );
    }

    // Validate file size (10MB max)
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      return NextResponse.json(
        { success: false, error: 'File too large. Maximum size is 10MB.' },
        { status: 400 }
      );
    }

    // Save the uploaded file
    const buffer = Buffer.from(await file.arrayBuffer());
    const extension = file.type.split('/')[1].replace('jpeg', 'jpg');
    const fileName = `${uuidv4()}.${extension}`;
    const uploadedImagePath = await saveUpload(fileName, buffer);

    // Extract brand kit from the image and save alongside upload
    const brandKit = await extractBrandKit(buffer, file.type, uploadedImagePath);

    return NextResponse.json({
      success: true,
      uploadedImagePath,
      brandKit,
    });
  } catch (error) {
    console.error('Analyze error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to analyze image',
      },
      { status: 500 }
    );
  }
}
