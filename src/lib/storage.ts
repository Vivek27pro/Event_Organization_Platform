import fs from "fs/promises";
import path from "path";
import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  type ListObjectsV2CommandOutput,
  NoSuchKey,
  NotFound,
} from "@aws-sdk/client-s3";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

export interface StorageProvider {
  write(key: string, buffer: Buffer): Promise<void>;
  read(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  listKeys(): Promise<string[]>;
}

// Storage keys must be exactly 32 lowercase hex characters
export const STORAGE_KEY_REGEX = /^[a-f0-9]{32}$/;

export function isValidStorageKey(key: string): boolean {
  return typeof key === "string" && STORAGE_KEY_REGEX.test(key);
}

/**
 * LocalDiskStorage (Development default)
 * Stores files in local directory with strict path-traversal prevention.
 */
export class LocalDiskStorage implements StorageProvider {
  private baseDir: string;

  constructor(customDir?: string) {
    const rawDir = customDir || env.STORAGE_DIR || "./storage-data";
    this.baseDir = path.resolve(/*turbopackIgnore: true*/ process.cwd(), rawDir);
  }

  private resolveKeyPath(key: string): string {
    if (!isValidStorageKey(key)) {
      throw new Error(`Invalid storage key: path traversal rejected`);
    }
    const targetPath = path.resolve(this.baseDir, key);
    // Strict directory containment check
    const expectedDir = this.baseDir.endsWith(path.sep) ? this.baseDir : this.baseDir + path.sep;
    if (!targetPath.startsWith(expectedDir) && targetPath !== this.baseDir) {
      throw new Error(`Security error: path traversal attempt rejected`);
    }
    return targetPath;
  }

  private async ensureBaseDir(): Promise<void> {
    try {
      await fs.mkdir(this.baseDir, { recursive: true });
    } catch {
      // Directory already exists
    }
  }

  async write(key: string, buffer: Buffer): Promise<void> {
    await this.ensureBaseDir();
    const filePath = this.resolveKeyPath(key);
    await fs.writeFile(filePath, buffer);
  }

  async read(key: string): Promise<Buffer> {
    const filePath = this.resolveKeyPath(key);
    return await fs.readFile(filePath);
  }

  async delete(key: string): Promise<void> {
    try {
      const filePath = this.resolveKeyPath(key);
      await fs.unlink(filePath);
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
        throw err;
      }
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const filePath = this.resolveKeyPath(key);
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  async listKeys(): Promise<string[]> {
    await this.ensureBaseDir();
    try {
      const entries = await fs.readdir(this.baseDir);
      return entries.filter((e) => isValidStorageKey(e));
    } catch {
      return [];
    }
  }
}

export interface S3StorageOptions {
  bucket?: string;
  region?: string;
  endpoint?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  forcePathStyle?: boolean;
}

/**
 * S3Storage (Production and MinIO local testing)
 * Official AWS SDK v3 S3 client with private bucket guarantees, strict key validation,
 * and support for any S3-compatible provider (AWS S3, MinIO, Cloudflare R2).
 */
export class S3Storage implements StorageProvider {
  private client: S3Client;
  private bucket: string;

  constructor(options?: S3StorageOptions) {
    this.bucket = options?.bucket || env.S3_BUCKET;
    const region = options?.region || env.S3_REGION || "us-east-1";
    const endpoint = options?.endpoint || env.S3_ENDPOINT || undefined;
    const accessKeyId = options?.accessKeyId || env.S3_ACCESS_KEY_ID;
    const secretAccessKey = options?.secretAccessKey || env.S3_SECRET_ACCESS_KEY;
    const forcePathStyle = options?.forcePathStyle ?? env.S3_FORCE_PATH_STYLE;

    this.client = new S3Client({
      region,
      endpoint,
      forcePathStyle,
      credentials:
        accessKeyId && secretAccessKey
          ? {
              accessKeyId,
              secretAccessKey,
            }
          : undefined,
    });
  }

  private assertValidKey(key: string): void {
    if (!isValidStorageKey(key)) {
      throw new Error(`Invalid storage key: path traversal or invalid format rejected`);
    }
  }

  async write(key: string, buffer: Buffer): Promise<void> {
    this.assertValidKey(key);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: "application/octet-stream",
      })
    );
  }

  async read(key: string): Promise<Buffer> {
    this.assertValidKey(key);
    const res = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      })
    );

    if (!res.Body) {
      throw new Error(`Empty body returned from S3 for key ${key}`);
    }

    const byteArray = await res.Body.transformToByteArray();
    return Buffer.from(byteArray);
  }

  async delete(key: string): Promise<void> {
    this.assertValidKey(key);
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      })
    );
  }

  async exists(key: string): Promise<boolean> {
    this.assertValidKey(key);
    try {
      await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: key,
        })
      );
      return true;
    } catch (err: unknown) {
      const errorName = (err as { name?: string })?.name;
      const statusCode = (err as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;

      if (
        err instanceof NoSuchKey ||
        err instanceof NotFound ||
        errorName === "NoSuchKey" ||
        errorName === "NotFound" ||
        statusCode === 404
      ) {
        return false;
      }
      logger.warn("S3 headObject error", {
        error: err instanceof Error ? err.message : String(err),
      });
      return false;
    }
  }

  async listKeys(): Promise<string[]> {
    const keys: string[] = [];
    let continuationToken: string | undefined = undefined;

    do {
      const res: ListObjectsV2CommandOutput = await this.client.send(
        new ListObjectsV2Command({
          Bucket: this.bucket,
          ContinuationToken: continuationToken,
        })
      );

      if (res.Contents) {
        for (const item of res.Contents) {
          if (item.Key && isValidStorageKey(item.Key)) {
            keys.push(item.Key);
          }
        }
      }
      continuationToken = res.NextContinuationToken;
    } while (continuationToken);

    return keys;
  }
}

export function createStorageProvider(): StorageProvider {
  if (env.STORAGE_PROVIDER === "s3") {
    return new S3Storage();
  }
  return new LocalDiskStorage();
}

export const storage: StorageProvider = createStorageProvider();
