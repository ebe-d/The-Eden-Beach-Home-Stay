import { NextResponse } from "next/server";
import { z } from "zod";
import {
  checkRateLimit,
  getClientIp,
  recordFailedAttempt,
} from "@/lib/rate-limiter";
import {
  createCloudinaryTestimonialSignature,
  validateTestimonialMediaSpec,
} from "@/lib/storage";

const signRequestSchema = z.object({
  mimeType: z.string().trim().min(3).max(100),
  fileSize: z.coerce.number().int().positive(),
});

const UPLOAD_RATE_OPTIONS = {
  maxAttempts: 12,
  windowSeconds: 15 * 60,
  blockDurationSeconds: 15 * 60,
};

export async function POST(request: Request) {
  const clientIp = getClientIp(request);
  const rateKey = `testimonial-upload:ip:${clientIp}`;
  const rateCheck = await checkRateLimit(rateKey, UPLOAD_RATE_OPTIONS);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: "Too many uploads recently. Please try again in a few minutes." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = signRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide a valid file type and size." },
      { status: 400 }
    );
  }

  try {
    const resourceType = validateTestimonialMediaSpec(
      parsed.data.mimeType,
      parsed.data.fileSize
    );
    await recordFailedAttempt(rateKey, UPLOAD_RATE_OPTIONS);

    const ticket = createCloudinaryTestimonialSignature(resourceType);
    if (ticket) {
      return NextResponse.json(ticket);
    }

    return NextResponse.json({
      mode: "local",
      resourceType,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unsupported upload file.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
