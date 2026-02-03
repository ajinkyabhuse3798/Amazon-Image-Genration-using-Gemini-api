import { promises as fs } from 'fs';
import path from 'path';

const STORAGE_PATH = process.env.STORAGE_PATH || './data';
const UPLOADS_DIR = path.join(STORAGE_PATH, 'uploads');
const JOBS_DIR = path.join(STORAGE_PATH, 'jobs');

export async function ensureDirectories(): Promise<void> {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs.mkdir(JOBS_DIR, { recursive: true });
}

export async function saveUpload(fileName: string, buffer: Buffer): Promise<string> {
  await ensureDirectories();
  const filePath = path.join(UPLOADS_DIR, fileName);
  await fs.writeFile(filePath, buffer);
  return filePath;
}

export async function readUpload(filePath: string): Promise<Buffer> {
  return fs.readFile(filePath);
}

export async function saveJob(jobId: string, data: unknown): Promise<void> {
  await ensureDirectories();
  const filePath = path.join(JOBS_DIR, `${jobId}.json`);
  await fs.writeFile(filePath, JSON.stringify(data, null, 2));
}

export async function readJob<T>(jobId: string): Promise<T | null> {
  try {
    const filePath = path.join(JOBS_DIR, `${jobId}.json`);
    const content = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}

export async function saveGeneratedImage(
  jobId: string,
  fileName: string,
  buffer: Buffer
): Promise<string> {
  const jobDir = path.join(JOBS_DIR, jobId);
  await fs.mkdir(jobDir, { recursive: true });
  const filePath = path.join(jobDir, fileName);
  await fs.writeFile(filePath, buffer);
  return filePath;
}

export async function getJobDirectory(jobId: string): Promise<string> {
  const jobDir = path.join(JOBS_DIR, jobId);
  await fs.mkdir(jobDir, { recursive: true });
  return jobDir;
}

export function getUploadsDir(): string {
  return UPLOADS_DIR;
}

export function getJobsDir(): string {
  return JOBS_DIR;
}

/**
 * Save BrandKit JSON alongside an upload.
 */
export async function saveBrandKit(
  uploadPath: string,
  brandKit: unknown
): Promise<string> {
  const brandKitPath = uploadPath.replace(/\.[^/.]+$/, '.brandkit.json');
  await fs.writeFile(brandKitPath, JSON.stringify(brandKit, null, 2));
  return brandKitPath;
}

/**
 * Load BrandKit JSON for an upload if it exists.
 */
export async function loadBrandKit<T>(uploadPath: string): Promise<T | null> {
  try {
    const brandKitPath = uploadPath.replace(/\.[^/.]+$/, '.brandkit.json');
    const content = await fs.readFile(brandKitPath, 'utf-8');
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}
