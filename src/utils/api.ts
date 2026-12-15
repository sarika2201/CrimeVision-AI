const PRODUCTION_API_URL = 'https://crimevision-ai-k3cl.onrender.com';

const configuredApiUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const apiBaseUrl = (configuredApiUrl || (import.meta.env.PROD ? PRODUCTION_API_URL : '')).replace(/\/$/, '');

/** The single base URL used for all CrimeVision API requests and Socket.IO. */
export const API_BASE_URL = apiBaseUrl;

export function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  return fetch(apiUrl(path), { credentials: 'include', ...init });
}
