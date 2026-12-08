export class ApiError extends Error {
  constructor(message, status) { super(message); this.name = 'ApiError'; this.status = status; }
}

export async function api(path, options = {}) {
  const method = options.method || 'GET';
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'include',
      headers: {
        ...(method !== 'GET' ? { 'X-App-Request': 'keyguard', 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {})
      },
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {})
    });
  } catch {
    throw new ApiError('Cannot reach the API. Is the server running?', 0);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(data.error || `Request failed (${response.status})`, response.status);
  return data;
}
