/**
 * DENAVAND — Same-origin PHP API client.
 * Keeps session cookies HttpOnly and stores only the short-lived CSRF token in memory.
 */
let csrfToken = '';

export class ApiError extends Error {
  constructor(message, status, code, fields = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

async function request(path, options = {}) {
  const { includeMeta = false, ...fetchOptions } = options;
  const headers = new Headers(options.headers || {});
  if (options.body !== undefined && !(typeof FormData !== 'undefined' && options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  if (csrfToken && !['GET', 'HEAD'].includes((options.method || 'GET').toUpperCase())) {
    headers.set('X-CSRF-Token', csrfToken);
  }

  let response;
  try {
    response = await fetch('/api' + path, {
      ...fetchOptions,
      headers,
      credentials: 'same-origin',
      body: options.body === undefined ? undefined : (typeof FormData !== 'undefined' && options.body instanceof FormData ? options.body : JSON.stringify(options.body)),
    });
  } catch {
    throw new ApiError('ارتباط با سرور برقرار نشد. اتصال اینترنت را بررسی کنید.', 0, 'NETWORK_ERROR');
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError('پاسخ سرور قابل خواندن نیست.', response.status, 'INVALID_RESPONSE');
  }

  if (!response.ok || payload?.success !== true) {
    const err = payload?.error || {};
    throw new ApiError(err.message || 'درخواست انجام نشد.', response.status, err.code || 'REQUEST_FAILED', err.fields || {});
  }

  if (payload.data && typeof payload.data.csrfToken === 'string') {
    csrfToken = payload.data.csrfToken;
  }
  return includeMeta ? { data: payload.data, meta: payload.meta || {} } : payload.data;
}

export const Api = {
  get: (path) => request(path, { method: 'GET' }),
  getWithMeta: (path) => request(path, { method: 'GET', includeMeta: true }),
  post: (path, body = {}) => request(path, { method: 'POST', body }),
  upload: (path, formData) => request(path, { method: 'POST', body: formData }),
  patch: (path, body = {}) => request(path, { method: 'PATCH', body }),
  delete: (path) => request(path, { method: 'DELETE' }),
  clearCsrf: () => { csrfToken = ''; },
};
