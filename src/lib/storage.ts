import fs from "fs/promises";
import path from "path";

export interface StorageProvider {
  write(key: string, buffer: Buffer): Promise<void>;
  read(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  listKeys?(): Promise<string[]>;
}

// Storage keys must be exactly 32 lowercase hex characters
export const STORAGE_KEY_REGEX = /^[a-f0-9]{32}$/;

export function isValidStorageKey(key: string): boolean {
  return typeof key === "string" && STORAGE_KEY_REGEX.test(key);
}

export class LocalDiskStorage implements StorageProvider {
  private baseDir: string;

  constructor(customDir?: string) {
    const rawDir = customDir || process.env.STORAGE_DIR || "./storage-data";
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

export const storage: StorageProvider = new LocalDiskStorage();
