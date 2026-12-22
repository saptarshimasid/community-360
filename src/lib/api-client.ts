export interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, string> | unknown;
  };
}

export class ApiClientError extends Error {
  constructor(
    message: string,
    public status: number,
    public code = "ERROR",
    public details?: unknown
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export async function apiFetch<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(options?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...options?.headers,
    },
    credentials: "same-origin",
  });

  const payload = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!res.ok || !payload?.success) {
    throw new ApiClientError(
      payload?.error?.message || `Request failed (${res.status})`,
      res.status,
      payload?.error?.code,
      payload?.error?.details
    );
  }
  return payload.data as T;
}
