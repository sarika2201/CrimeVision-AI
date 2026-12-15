const PRODUCTION_API_URL = 'https://crimevision-ai-k3cl.onrender.com';

const configuredApiUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const normalizedConfiguredApiUrl = configuredApiUrl?.replace(/\/$/, '');
export const PUBLIC_ROLE_DEMO_ENABLED = import.meta.env.VITE_PUBLIC_ROLE_DEMO === 'true';
export const API_CONFIGURATION_ERROR = PUBLIC_ROLE_DEMO_ENABLED &&
  (!normalizedConfiguredApiUrl || normalizedConfiguredApiUrl === PRODUCTION_API_URL)
  ? 'Role demo requires a separate staging API. Configure VITE_API_BASE_URL for the staging backend.'
  : null;
const apiBaseUrl = API_CONFIGURATION_ERROR
  ? ''
  : normalizedConfiguredApiUrl || (import.meta.env.PROD ? PRODUCTION_API_URL : '');

/** The single base URL used for all CrimeVision API requests and Socket.IO. */
export const API_BASE_URL = apiBaseUrl;

export function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  if (API_CONFIGURATION_ERROR) return Promise.reject(new Error(API_CONFIGURATION_ERROR));
  return fetch(apiUrl(path), { credentials: 'include', ...init });
}
