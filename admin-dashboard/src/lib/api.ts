const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:3000';

export interface ApiErrorDetails {
  formErrors?: string[];
  fieldErrors?: Record<string, string[] | undefined>;
}

export interface ApiClientError extends Error {
  code: string;
  status?: number;
  details?: ApiErrorDetails;
  isNetworkError?: boolean;
}

export async function adminApiClient<T>(
  endpoint: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const { token, headers = {}, ...rest } = options;

  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(headers as Record<string, string>),
  };

  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...rest,
      headers: requestHeaders,
    });
  } catch {
    const networkErr = new Error(
      'Unable to reach the server. Please check your connection and try again.',
    ) as ApiClientError;
    networkErr.code = 'NETWORK_ERROR';
    networkErr.isNetworkError = true;
    throw networkErr;
  }

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg =
      body?.error?.message || `Request failed with status ${response.status}`;
    const err = new Error(errorMsg) as ApiClientError;
    err.code = body?.error?.code || 'UNKNOWN_ERROR';
    err.status = response.status;
    if (body?.error?.details && typeof body.error.details === 'object') {
      err.details = body.error.details as ApiErrorDetails;
    }
    throw err;
  }

  return body as T;
}
