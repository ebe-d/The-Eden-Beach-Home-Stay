import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { resolveEnvOrSecret } from "./env-config";

export type UploadResult = {
  url: string;
  storageType: "cloudinary" | "local";
  publicId: string;
  fileSize: number;
  mimeType: string;
  originalName: string;
};

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

const ALLOWED_VIDEO_MIME_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB images
const MAX_TESTIMONIAL_IMAGE_BYTES = 8 * 1024 * 1024; // 8MB guest image
const MAX_TESTIMONIAL_VIDEO_BYTES = 35 * 1024 * 1024; // 35MB guest video
const TESTIMONIAL_FOLDER = "the_eden_testimonials";

export type TestimonialResourceType = "image" | "video";

export type CloudinarySignedTicket = {
  mode: "cloudinary";
  cloudName: string;
  apiKey: string;
  timestamp: string;
  signature: string;
  folder: string;
  allowedFormats: string;
  resourceType: TestimonialResourceType;
};

export function isCloudinaryConfigured(): boolean {
  const cloudinaryUrl = resolveEnvOrSecret("CLOUDINARY_URL");
  if (cloudinaryUrl && cloudinaryUrl.trim().length > 0) {
    return true;
  }
  return Boolean(
    resolveEnvOrSecret("CLOUDINARY_CLOUD_NAME") &&
      resolveEnvOrSecret("CLOUDINARY_API_KEY") &&
      resolveEnvOrSecret("CLOUDINARY_API_SECRET")
  );
}

function parseCloudinaryConfig(): {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
} | null {
  const cloudinaryUrl = resolveEnvOrSecret("CLOUDINARY_URL");
  if (cloudinaryUrl) {
    try {
      // Format: cloudinary://api_key:api_secret@cloud_name
      const uri = new URL(cloudinaryUrl);
      const cloudName = uri.hostname;
      const apiKey = uri.username;
      const apiSecret = uri.password;
      if (cloudName && apiKey && apiSecret) {
        return { cloudName, apiKey, apiSecret };
      }
    } catch {
      // Fall through
    }
  }

  const cloudName = resolveEnvOrSecret("CLOUDINARY_CLOUD_NAME")?.trim();
  const apiKey = resolveEnvOrSecret("CLOUDINARY_API_KEY")?.trim();
  const apiSecret = resolveEnvOrSecret("CLOUDINARY_API_SECRET")?.trim();

  if (cloudName && apiKey && apiSecret) {
    return { cloudName, apiKey, apiSecret };
  }

  return null;
}

export async function saveUploadedFile(file: File): Promise<UploadResult> {
  if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error(
      `Unsupported file type: ${file.type}. Please upload a JPEG, PNG, WebP, AVIF, or GIF image.`
    );
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error(
      `File size exceeds 10MB limit. Current size is ${(file.size / (1024 * 1024)).toFixed(1)}MB.`
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const cloudinaryConfig = parseCloudinaryConfig();

  // 1. Upload to Cloudinary if credentials are configured
  if (cloudinaryConfig) {
    try {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const folder = "the_eden_beach_homestay";
      const paramsToSign = `folder=${folder}&timestamp=${timestamp}`;
      const signature = crypto
        .createHash("sha1")
        .update(paramsToSign + cloudinaryConfig.apiSecret)
        .digest("hex");

      const formData = new FormData();
      formData.append(
        "file",
        new Blob([buffer], { type: file.type }),
        file.name
      );
      formData.append("api_key", cloudinaryConfig.apiKey);
      formData.append("timestamp", timestamp);
      formData.append("signature", signature);
      formData.append("folder", folder);

      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudinaryConfig.cloudName}/image/upload`,
        {
          method: "POST",
          body: formData,
        }
      );

      if (!res.ok) {
        const errorText = await res.text();
        console.error("Cloudinary upload failed, falling back to local storage:", errorText);
      } else {
        const data = (await res.json()) as {
          secure_url: string;
          public_id: string;
          bytes: number;
          format: string;
        };

        return {
          url: data.secure_url,
          storageType: "cloudinary",
          publicId: data.public_id,
          fileSize: data.bytes || file.size,
          mimeType: file.type,
          originalName: file.name,
        };
      }
    } catch (err) {
      console.error("Cloudinary upload error, falling back to local storage:", err);
    }
  }

  // 2. Permanent Local Storage Driver (public/uploads/)
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(uploadsDir, { recursive: true });

  const hash = crypto.randomBytes(8).toString("hex");
  const cleanExt = path.extname(file.name).toLowerCase() || ".jpg";
  const safeBaseName = path
    .basename(file.name, cleanExt)
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 30);
  const fileName = `${Date.now()}-${safeBaseName}-${hash}${cleanExt}`;
  const filePath = path.join(uploadsDir, fileName);

  await fs.writeFile(filePath, buffer);

  return {
    url: `/uploads/${fileName}`,
    storageType: "local",
    publicId: fileName,
    fileSize: file.size,
    mimeType: file.type,
    originalName: file.name,
  };
}

export function validateTestimonialMediaSpec(
  mimeType: string,
  fileSize: number
): TestimonialResourceType {
  const lower = mimeType.toLowerCase();
  if (ALLOWED_MIME_TYPES.has(lower)) {
    if (fileSize <= 0 || fileSize > MAX_TESTIMONIAL_IMAGE_BYTES) {
      throw new Error(
        `Testimonial photos must be under 8 MB (received ${(fileSize / (1024 * 1024)).toFixed(1)} MB).`
      );
    }
    return "image";
  }

  if (ALLOWED_VIDEO_MIME_TYPES.has(lower)) {
    if (fileSize <= 0 || fileSize > MAX_TESTIMONIAL_VIDEO_BYTES) {
      throw new Error(
        `Testimonial videos must be under 35 MB (received ${(fileSize / (1024 * 1024)).toFixed(1)} MB).`
      );
    }
    return "video";
  }

  throw new Error(
    "Unsupported media format. Upload a JPEG/PNG/WebP photo or MP4/WebM/MOV short video."
  );
}

/**
 * Generates a short-lived Cloudinary upload signature so browsers upload large guest videos
 * directly to Cloudinary without exceeding AWS Lambda's payload limits.
 */
export function createCloudinaryTestimonialSignature(
  resourceType: TestimonialResourceType
): CloudinarySignedTicket | null {
  const cfg = parseCloudinaryConfig();
  if (!cfg) return null;

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const allowedFormats =
    resourceType === "video" ? "mp4,webm,mov" : "jpg,jpeg,png,webp,avif";

  // Parameters signed MUST be sorted alphabetically per Cloudinary spec
  const paramsToSign = `allowed_formats=${allowedFormats}&folder=${TESTIMONIAL_FOLDER}&timestamp=${timestamp}`;
  const signature = crypto
    .createHash("sha1")
    .update(paramsToSign + cfg.apiSecret)
    .digest("hex");

  return {
    mode: "cloudinary",
    cloudName: cfg.cloudName,
    apiKey: cfg.apiKey,
    timestamp,
    signature,
    folder: TESTIMONIAL_FOLDER,
    allowedFormats,
    resourceType,
  };
}

/**
 * Local dev/server fallback when Cloudinary env vars are not set.
 */
export async function saveTestimonialMediaLocally(file: File): Promise<UploadResult> {
  const resourceType = validateTestimonialMediaSpec(file.type, file.size);
  const buffer = Buffer.from(await file.arrayBuffer());

  const uploadsDir = path.join(process.cwd(), "public", "uploads", "testimonials");
  await fs.mkdir(uploadsDir, { recursive: true });

  const defaultExt = resourceType === "video" ? ".mp4" : ".jpg";
  const rawExt = path.extname(file.name).toLowerCase();
  const allowedExts =
    resourceType === "video"
      ? new Set([".mp4", ".webm", ".mov"])
      : new Set([".jpg", ".jpeg", ".png", ".webp", ".avif"]);
  const cleanExt = allowedExts.has(rawExt) ? rawExt : defaultExt;

  const hash = crypto.randomBytes(10).toString("hex");
  const fileName = `testimonial-${Date.now()}-${hash}${cleanExt}`;
  const filePath = path.join(uploadsDir, fileName);

  await fs.writeFile(filePath, buffer);

  return {
    url: `/uploads/testimonials/${fileName}`,
    storageType: "local",
    publicId: fileName,
    fileSize: file.size,
    mimeType: file.type,
    originalName: file.name,
  };
}

/**
 * Prevents spoofed/SSRF external URLs on testimonial submissions by accepting only
 * uploads hosted in this app's Cloudinary cloud or local testimonials upload directory.
 */
export function isTrustedTestimonialMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;

  if (trimmed.startsWith("/uploads/testimonials/") && !trimmed.includes("..")) {
    return /^\/uploads\/testimonials\/[a-zA-Z0-9._-]+$/.test(trimmed);
  }

  const cfg = parseCloudinaryConfig();
  if (cfg) {
    try {
      const parsed = new URL(trimmed);
      return (
        parsed.protocol === "https:" &&
        parsed.hostname === "res.cloudinary.com" &&
        parsed.pathname.startsWith(`/${cfg.cloudName}/`)
      );
    } catch {
      return false;
    }
  }

  return false;
}
