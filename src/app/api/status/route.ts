import { NextRequest, NextResponse } from 'next/server';
import type { StatusResponse } from '@/types';
import { getJob } from '@/server/jobs';

export async function GET(request: NextRequest): Promise<NextResponse<StatusResponse>> {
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

    return NextResponse.json({
      success: true,
      job,
    });
  } catch (error) {
    console.error('Status error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get job status',
      },
      { status: 500 }
    );
  }
}
