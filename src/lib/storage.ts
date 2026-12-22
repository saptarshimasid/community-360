import crypto from "crypto";
import fs from "fs/promises";
import path from "path";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const EXT_BY_MIME: Record<string, string> = {
  "application/pdf": ".pdf",
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

function getUploadRoot(): string {
  const dir = process.env.LOCAL_UPLOAD_DIR || ".uploads";
  return path.resolve(process.cwd(), dir);
}

export interface StoredFileMeta {
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export async function savePrivateFile(
  file: File,
  namespace: string
): Promise<StoredFileMeta> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error("Unsupported file type. Upload PDF, JPEG, PNG, or WebP.");
  }
  if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error("File size must be between 1 byte and 5 MB.");
  }

  const safeNamespace = namespace.replace(/[^a-z0-9_-]/gi, "").toLowerCase() || "misc";
  const ext = EXT_BY_MIME[file.type] ?? "";
  const id = crypto.randomUUID();
  const storageKey = `${safeNamespace}/${id}${ext}`;

  const root = getUploadRoot();
  const targetPath = path.resolve(root, storageKey);
  if (!targetPath.startsWith(root + path.sep)) {
    throw new Error("Invalid file destination.");
  }

  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(targetPath, buffer);

  return {
    storageKey,
    fileName: file.name.replace(/[^\w.\- ]/g, "_").slice(0, 120),
    mimeType: file.type,
    sizeBytes: file.size,
  };
}

export async function readPrivateFile(storageKey: string): Promise<Buffer> {
  const root = getUploadRoot();
  const targetPath = path.resolve(root, storageKey);
  if (!targetPath.startsWith(root + path.sep)) {
    throw new Error("Invalid storage key.");
  }
  return fs.readFile(targetPath);
}

export function isValidUploadFile(mimeType: string, sizeBytes: number): boolean {
  return (
    ALLOWED_MIME_TYPES.has(mimeType) &&
    sizeBytes > 0 &&
    sizeBytes <= MAX_FILE_SIZE_BYTES
  );
}
