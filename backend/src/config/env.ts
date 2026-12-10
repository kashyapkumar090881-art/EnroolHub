import 'dotenv/config';
import { z } from 'zod';

const isVercel = process.env.VERCEL === '1';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required. Configure the Supabase PostgreSQL connection string.');
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32),
  CORS_ORIGIN: z.string().default('http://localhost:5173,http://127.0.0.1:5173'),
  STORAGE_PROVIDER: z.enum(['local', 's3']).default('local'),
  UPLOAD_DIR: z.string().default(isVercel ? '/tmp/enrollhub/uploads' : './data/uploads'),
  TEMP_UPLOAD_DIR: z.string().default(isVercel ? '/tmp/enrollhub/tmp' : './data/tmp'),
  MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(50).default(10),
  AWS_REGION: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_ENDPOINT: z.string().url().optional(),
  S3_FORCE_PATH_STYLE: z.enum(['true', 'false']).default('false')
});

export const env = envSchema.parse(process.env);

if (env.STORAGE_PROVIDER === 's3' && (!env.AWS_REGION || !env.S3_BUCKET)) {
  throw new Error('AWS_REGION and S3_BUCKET are required when STORAGE_PROVIDER=s3.');
}
