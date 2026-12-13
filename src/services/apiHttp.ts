import { ApiResponse } from '../../shared/types';

export const API_BASE = '/api/v1';

let inMemoryAuthToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export async function apiRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (inMemoryAuthToken && !headers.Authorization) {
    headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && inMemoryAuthToken && !endpoint.startsWith('/auth/login') && !endpoint.startsWith('/auth/claim')) {
    inMemoryAuthToken = null;
    if (unauthorizedHandler) unauthorizedHandler();
  }

  const json: ApiResponse<T> = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error?.message || `API request failed with status ${res.status}`);
  }

  return json.data as T;
}

export async function apiPostForm<T>(endpoint: string, formData: FormData, fallbackError: string): Promise<T> {
  const headers: Record<string, string> = {};
  if (inMemoryAuthToken) {
    headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers,
    body: formData,
  });

  if (res.status === 401 && inMemoryAuthToken) {
    inMemoryAuthToken = null;
    if (unauthorizedHandler) unauthorizedHandler();
  }

  const json: ApiResponse<T> = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error?.message || fallbackError);
  }

  return json.data as T;
}
