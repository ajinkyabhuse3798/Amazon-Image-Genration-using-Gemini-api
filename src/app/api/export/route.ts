import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import archiver from 'archiver';
import { getJob } from '@/server/jobs';
import { slugify } from '@/lib/image';

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const jobId = request.nextUrl.searchParams.get('jobId');

    if (!jobId) {
      return NextResponse.json(
        { success: false, error: 'Missing jobId parameter' },
        { status: 400 }
      );
    }

    const job = await getJob(jobId);

    if (!job) {
      return NextResponse.json(
        { success: false, error: 'Job not found' },
        { status: 404 }
      );
    }

    if (job.status !== 'completed') {
      return NextResponse.json(
        { success: false, error: 'Job not completed yet' },
        { status: 400 }
      );
    }

    // Create ZIP archive
    const chunks: Buffer[] = [];
    const archive = archiver('zip', { zlib: { level: 9 } });

    archive.on('data', (chunk: Buffer) => chunks.push(chunk));

    // Add images to "images" folder
    for (const image of job.images) {
      try {
        const content = await fs.readFile(image.filePath);
        archive.append(content, { name: `images/${image.fileName}` });
      } catch (err) {
        console.error(`Failed to add image ${image.fileName}:`, err);
      }
    }

    // Add input.json
    const inputData = {
      productName: job.input.productName,
      brandName: job.input.brandName,
      genderTarget: job.input.genderTarget,
      topNotes: job.input.topNotes,
      middleNotes: job.input.middleNotes,
      baseNotes: job.input.baseNotes,
      vibeKeywords: job.input.vibeKeywords,
      bottleSize: job.input.bottleSize,
      submittedAt: job.input.submittedAt,
    };
    archive.append(JSON.stringify(inputData, null, 2), { name: 'input.json' });

    // Add brandkit.json
    archive.append(JSON.stringify(job.brandKit, null, 2), { name: 'brandkit.json' });

    // Add compliance.json if available
    if (job.complianceReport) {
      archive.append(JSON.stringify(job.complianceReport, null, 2), {
        name: 'compliance.json',
      });
    }

    // Add job metadata
    const metadata = {
      jobId: job.jobId,
      status: job.status,
      createdAt: job.createdAt,
      completedAt: job.completedAt,
      imageCount: job.images.length,
      images: job.images.map((img) => ({
        variant: img.variant,
        fileName: img.fileName,
        fileSize: img.fileSize,
        generatedAt: img.generatedAt,
      })),
      appVersion: '1.0.0',
      exportedAt: new Date().toISOString(),
    };
    archive.append(JSON.stringify(metadata, null, 2), { name: 'metadata.json' });

    // Add review checklist
    const checklist = generateReviewChecklist();
    archive.append(checklist, { name: 'REVIEW_CHECKLIST.md' });

    await archive.finalize();

    const zipBuffer = Buffer.concat(chunks);
    const productSlug = slugify(job.input.productName);
    const timestamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0];
    const filename = `${productSlug}_amazon_images_${timestamp}.zip`;

    return new NextResponse(zipBuffer, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': zipBuffer.length.toString(),
      },
    });
  } catch (error) {
    console.error('Export error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to export',
      },
      { status: 500 }
    );
  }
}

function generateReviewChecklist(): string {
  return `# Amazon Listing Images - Pre-Upload Review Checklist

## Before Uploading to Amazon Seller Central

Please review each image carefully before uploading.

---

## MAIN Image (Primary Product Photo)
- [ ] Background is pure white (RGB 255, 255, 255)
- [ ] Product fills at least 85% of the frame
- [ ] No text, logos, or watermarks visible
- [ ] Product appearance matches actual item exactly
- [ ] Image is sharp and well-lit
- [ ] No props, accessories, or packaging visible
- [ ] No borders or frames around the image
- [ ] Minimum 1000px on longest side (2000px+ recommended)

## Lifestyle Image
- [ ] Bottle shape and label match uploaded product exactly
- [ ] Model appearance is appropriate and non-offensive
- [ ] No unintended text or logos in scene
- [ ] Scene context matches product positioning
- [ ] Product is clearly visible and identifiable

## Infographic Image
- [ ] All fragrance notes are spelled correctly
- [ ] No false claims or unverifiable statements
- [ ] Text is legible at thumbnail size (155x155 pixels)
- [ ] Layout is clean and professional
- [ ] Brand colors are consistent

## Mood/Usage Image
- [ ] Product representation is accurate
- [ ] Scene matches vibe keywords provided
- [ ] No inappropriate or misleading context
- [ ] Brand colors are consistent
- [ ] No people or body parts visible

---

## Amazon Requirements Reminder

### Prohibited Content:
- Offensive or inappropriate imagery
- Placeholder or filler images
- Competitor comparisons
- Pricing or promotional information
- QR codes or external links
- Medical or health claims (unless approved)

### Technical Requirements:
- Format: JPEG, PNG, GIF, or TIFF
- Color mode: sRGB
- Main image: Pure white background
- Minimum dimension: 1000 pixels (longest side)
- Recommended: 2000 pixels for zoom capability

---

## Compliance Report

Check the \`compliance.json\` file for automated checks on the MAIN image.
Address any "fail" or "warning" items before uploading.

---

*Generated by AMZIMAGES - ${new Date().toISOString()}*
`;
}
