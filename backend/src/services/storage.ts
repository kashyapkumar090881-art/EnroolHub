import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, rename, rm, stat, access } from 'node:fs/promises';
import path from 'node:path';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Readable } from 'node:stream';
import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';

const uploadRoot = path.resolve(env.UPLOAD_DIR);
const extensionForMime: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png'
};

const s3Client = env.STORAGE_PROVIDER === 's3'
  ? new S3Client({
      region: env.AWS_REGION,
      endpoint: env.S3_ENDPOINT,
      forcePathStyle: env.S3_FORCE_PATH_STYLE === 'true'
    })
  : undefined;

export async function storeUpload(
  temporaryPath: string,
  applicationId: string,
  documentType: string,
  mimeType: string
): Promise<string> {
  const extension = extensionForMime[mimeType];
  if (!extension) {
    throw new AppError(415, 'The uploaded file format is not supported.', 'UNSUPPORTED_FILE_TYPE');
  }

  const key = `${applicationId}/${documentType}/${randomUUID()}.${extension}`;
  if (env.STORAGE_PROVIDER === 's3') {
    const fileStats = await stat(temporaryPath);
    await s3Client!.send(new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      Body: createReadStream(temporaryPath),
      ContentLength: fileStats.size,
      ContentType: mimeType,
      ServerSideEncryption: 'AES256'
    }));
    return `s3:${key}`;
  }

  const destination = path.resolve(uploadRoot, key);
  if (!destination.startsWith(`${uploadRoot}${path.sep}`)) {
    throw new AppError(400, 'Invalid document path.', 'INVALID_DOCUMENT_PATH');
  }
  await mkdir(path.dirname(destination), { recursive: true });
  await rename(temporaryPath, destination);
  return `local:${key}`;
}

export async function deleteStoredUpload(storagePath: string): Promise<void> {
  const { provider, key } = parseStoragePath(storagePath);

  if (provider === 's3' && s3Client) {
    await s3Client.send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
    return;
  }
  if (provider === 'local') {
    const filePath = path.resolve(uploadRoot, key);
    if (!filePath.startsWith(`${uploadRoot}${path.sep}`)) {
      throw new Error('Refusing to delete a document outside the upload directory.');
    }
    await rm(filePath, { force: true });
    return;
  }

  throw new Error(`Storage provider "${provider}" is not configured for this document.`);
}

export async function openStoredUpload(storagePath: string): Promise<{
  stream: NodeJS.ReadableStream;
  contentType: string;
}> {
  const { provider, key } = parseStoragePath(storagePath);
  if (provider === 's3' && s3Client) {
    let result;
    try {
      result = await s3Client.send(new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
    } catch (error) {
      if (isMissingS3Object(error)) {
        throw new AppError(404, 'The stored document was not found.', 'DOCUMENT_FILE_NOT_FOUND');
      }
      throw error;
    }
    if (!(result.Body instanceof Readable)) {
      throw new AppError(502, 'The storage service returned an unreadable document.', 'STORAGE_READ_ERROR');
    }
    return {
      stream: result.Body,
      contentType: result.ContentType ?? contentTypeForKey(key)
    };
  }
  if (provider === 'local') {
    const filePath = path.resolve(uploadRoot, key);
    if (!filePath.startsWith(`${uploadRoot}${path.sep}`)) {
      throw new Error('Refusing to read a document outside the upload directory.');
    }
    try {
      await access(filePath);
    } catch (error) {
      if (isMissingFile(error)) {
        throw new AppError(404, 'The stored document was not found.', 'DOCUMENT_FILE_NOT_FOUND');
      }
      throw error;
    }
    return {
      stream: createReadStream(filePath),
      contentType: contentTypeForKey(key)
    };
  }

  throw new AppError(503, `Storage provider "${provider}" is not configured.`, 'STORAGE_UNAVAILABLE');
}

export async function removeTemporaryUpload(filePath: string): Promise<void> {
  await rm(filePath, { force: true });
}

function parseStoragePath(storagePath: string): { provider: string; key: string } {
  const separator = storagePath.indexOf(':');
  const provider = storagePath.slice(0, separator);
  const key = storagePath.slice(separator + 1);
  if (
    separator < 1 ||
    !['local', 's3'].includes(provider) ||
    !key ||
    key.includes('..') ||
    path.isAbsolute(key)
  ) {
    throw new AppError(404, 'The stored document reference is invalid.', 'DOCUMENT_FILE_NOT_FOUND');
  }
  return { provider, key };
}

function contentTypeForKey(key: string): string {
  const extension = path.extname(key).toLowerCase();
  if (extension === '.pdf') return 'application/pdf';
  if (extension === '.jpg' || extension === '.jpeg') return 'image/jpeg';
  if (extension === '.png') return 'image/png';
  return 'application/octet-stream';
}

function isMissingFile(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT';
}

function isMissingS3Object(error: unknown): boolean {
  return typeof error === 'object' && error !== null &&
    ((('name' in error) && error.name === 'NoSuchKey') ||
      (('$metadata' in error) &&
        typeof error.$metadata === 'object' &&
        error.$metadata !== null &&
        'httpStatusCode' in error.$metadata &&
        error.$metadata.httpStatusCode === 404));
}
