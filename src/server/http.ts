import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code = "ERROR",
    public details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function fail(
  message: string,
  status = 400,
  code = "BAD_REQUEST",
  details?: unknown
) {
  return NextResponse.json(
    { success: false, error: { code, message, details } },
    { status }
  );
}

export function handleApiError(err: unknown) {
  if (err instanceof ApiError) {
    return fail(err.message, err.status, err.code, err.details);
  }
  if (err instanceof ZodError) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of err.issues) {
      const path = issue.path.join(".") || "form";
      if (!fieldErrors[path]) fieldErrors[path] = issue.message;
    }
    return fail("Validation failed", 422, "VALIDATION_ERROR", fieldErrors);
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      return fail(
        "A record with this unique value already exists.",
        409,
        "CONFLICT",
        err.meta
      );
    }
    if (err.code === "P2025") {
      return fail("Requested record was not found.", 404, "NOT_FOUND");
    }
    if (err.code === "P2003") {
      return fail("Related record reference is invalid.", 400, "INVALID_REFERENCE");
    }
  }
  console.error("[api] unhandled error:", err);
  return fail("An unexpected server error occurred.", 500, "INTERNAL_ERROR");
}
