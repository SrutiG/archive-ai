import { getAccessToken } from './auth';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

// Sent when the server refuses a login that this browser thought was good
export const SESSION_EXPIRED_EVENT = 'archive:session-expired';

const toOrigin = (url: string): string => new URL(url, window.location.href).origin;

const authorizedFetch = async (
  endpoint: string,
  options: RequestInit,
  headers: Record<string, string>
): Promise<Response> => {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;
  // The access token must never go to another site.
  const token = toOrigin(url) === toOrigin(API_BASE_URL) ? await getAccessToken() : null;

  const response = await fetch(url, {
    ...options,
    headers: { ...headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (token && response.status === 401) {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }
  return response;
};

// Make an API request as the signed-in user
export const apiRequest = async (
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> => {
  return authorizedFetch(endpoint, options, {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  });
};

// Helper function for GET requests
export const apiGet = async (endpoint: string): Promise<Response> => {
  return apiRequest(endpoint, { method: 'GET' });
};

// Helper function for POST requests
export const apiPost = async (endpoint: string, body?: any): Promise<Response> => {
  return apiRequest(endpoint, {
    method: 'POST',
    body: body ? JSON.stringify(body) : undefined,
  });
};

// Helper function for PUT requests
export const apiPut = async (endpoint: string, body?: any): Promise<Response> => {
  return apiRequest(endpoint, {
    method: 'PUT',
    body: body ? JSON.stringify(body) : undefined,
  });
};

// Helper function for DELETE requests
export const apiDelete = async (endpoint: string): Promise<Response> => {
  return apiRequest(endpoint, { method: 'DELETE' });
};

// Helper function for file uploads (POST with FormData)
export const apiUpload = async (
  endpoint: string,
  formData: FormData,
  method: 'POST' | 'PUT' = 'POST'
): Promise<Response> => {
  // Don't set Content-Type for FormData - let browser set it with boundary
  return authorizedFetch(endpoint, { method, body: formData }, {});
};
