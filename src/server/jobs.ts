import type { ImageJob, ProductInput, BrandKit } from '@/types';
import { saveJob, readJob } from '@/lib/storage';
import { generateJobId } from '@/lib/image';

// In-memory job store for quick access (persisted to disk for durability)
const jobStore = new Map<string, ImageJob>();

export async function createJob(input: ProductInput, brandKit: BrandKit): Promise<ImageJob> {
  const jobId = generateJobId();

  const job: ImageJob = {
    jobId,
    status: 'pending',
    input,
    brandKit,
    progress: 0,
    currentStep: 'Initializing...',
    images: [],
    createdAt: new Date().toISOString(),
  };

  jobStore.set(jobId, job);
  await saveJob(jobId, job);

  return job;
}

export async function getJob(jobId: string): Promise<ImageJob | null> {
  // Check in-memory store first
  const cachedJob = jobStore.get(jobId);
  if (cachedJob) {
    return cachedJob;
  }

  // Fall back to disk
  const diskJob = await readJob<ImageJob>(jobId);
  if (diskJob) {
    jobStore.set(jobId, diskJob);
    return diskJob;
  }

  return null;
}

export async function updateJob(jobId: string, updates: Partial<ImageJob>): Promise<ImageJob | null> {
  const job = await getJob(jobId);
  if (!job) return null;

  const updatedJob: ImageJob = {
    ...job,
    ...updates,
  };

  jobStore.set(jobId, updatedJob);
  await saveJob(jobId, updatedJob);

  return updatedJob;
}

export async function updateJobProgress(
  jobId: string,
  progress: number,
  currentStep: string
): Promise<void> {
  await updateJob(jobId, { progress, currentStep });
}

export async function completeJob(jobId: string): Promise<ImageJob | null> {
  return updateJob(jobId, {
    status: 'completed',
    progress: 100,
    currentStep: 'Complete',
    completedAt: new Date().toISOString(),
  });
}

export async function failJob(jobId: string, errorMessage: string): Promise<ImageJob | null> {
  return updateJob(jobId, {
    status: 'failed',
    errorMessage,
    completedAt: new Date().toISOString(),
  });
}
