import { NextResponse } from "next/server";
import {
  checkRateLimit,
  getClientIp,
  recordFailedAttempt,
} from "@/lib/rate-limiter";
import { saveTestimonialMediaLocally } from "@/lib/storage";

const UPLOAD_RATE_OPTIONS = {
  maxAttempts: 10,
  windowSeconds: 15 * 60,
  blockDurationSeconds: 15 * 60,
};

export async function POST(request: Request) {
  const clientIp = getClientIp(request);
  const rateKey = `testimonial-local-upload:ip:${clientIp}`;
  const rateCheck = await checkRateLimit(rateKey, UPLOAD_RATE_OPTIONS);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: "Upload rate limit reached. Please wait a few minutes." },
      { status: 429 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || !file.name) {
      return NextResponse.json({ error: "No media file uploaded." }, { status: 400 });
    }

    const result = await saveTestimonialMediaLocally(file);
    await recordFailedAttempt(rateKey, UPLOAD_RATE_OPTIONS);

    return NextResponse.json({
      ok: true,
      url: result.url,
      publicId: result.publicId,
      mimeType: result.mimeType,
      fileSize: result.fileSize,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Media upload failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
