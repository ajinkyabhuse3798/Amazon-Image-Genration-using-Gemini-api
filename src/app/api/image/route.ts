import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const imagePath = request.nextUrl.searchParams.get('path');

    if (!imagePath) {
      return NextResponse.json(
        { error: 'Missing path parameter' },
        { status: 400 }
      );
    }

    // Security: Ensure path is within allowed directories
    const normalizedPath = path.normalize(imagePath);
    const allowedPrefixes = [
      path.normalize('./data'),
      path.normalize(process.cwd() + '/data'),
    ];

    const isAllowed = allowedPrefixes.some(
      (prefix) =>
        normalizedPath.startsWith(prefix) ||
        normalizedPath.startsWith(path.resolve(prefix))
    );

    if (!isAllowed) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }

    // Read the file
    const content = await fs.readFile(normalizedPath);

    // Determine content type
    const ext = path.extname(normalizedPath).toLowerCase();
    const contentTypes: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
    };

    const contentType = contentTypes[ext] || 'application/octet-stream';

    return new NextResponse(content, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch (error) {
    console.error('Image serve error:', error);

    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return NextResponse.json(
        { error: 'Image not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to serve image' },
      { status: 500 }
    );
  }
}
