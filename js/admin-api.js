let csrfToken = '';
let saveQueue = Promise.resolve();

async function request(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    }
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const error = new Error(body.error || `ADMIN_API_${response.status}`);
    error.status = response.status;
    throw error;
  }
  if (response.status === 204) return null;
  return response.json();
}

export async function restoreAdminSession() {
  try {
    const session = await request('/api/admin/session');
    csrfToken = session.csrfToken;
    const state = await request('/api/admin/state');
    return state.data || {};
  } catch (error) {
    if (error.status === 401) return null;
    throw error;
  }
}

export async function loginAdmin(username, password) {
  const result = await request('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ username, password })
  });
  csrfToken = result.csrfToken;
  const state = await request('/api/admin/state');
  return state.data || {};
}

export function saveAdminState(state) {
  const snapshot = structuredClone(state);
  delete snapshot.denavand_customers;
  saveQueue = saveQueue.catch(() => {}).then(async () => {
    await request('/api/admin/state', {
      method: 'PUT',
      headers: { 'X-CSRF-Token': csrfToken },
      body: JSON.stringify({ data: snapshot })
    });
  });
  return saveQueue;
}

export async function uploadAdminImage(file) {
  if (!(file instanceof File) || !file.size || file.size > 8 * 1024 * 1024) {
    throw new Error('IMAGE_SIZE_LIMIT_EXCEEDED');
  }
  const response = await fetch('/api/media', {
    method: 'POST', credentials: 'same-origin', cache: 'no-store',
    headers: { 'Content-Type': 'application/octet-stream', 'X-CSRF-Token': csrfToken },
    body: file
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || typeof payload.data?.url !== 'string') {
    throw new Error(payload.error || 'IMAGE_UPLOAD_FAILED');
  }
  return payload.data.url;
}

export async function logoutAdmin() {
  await request('/api/admin/logout', {
    method: 'POST',
    headers: { 'X-CSRF-Token': csrfToken }
  });
  csrfToken = '';
}


export async function getAdminResource(path) {
  return request(path);
}
export async function createAdminResource(path, data) {
  return request(path, { method: 'POST', headers: { 'X-CSRF-Token': csrfToken }, body: JSON.stringify(data) });
}
export async function updateAdminResource(path, data) {
  return request(path, { method: 'PATCH', headers: { 'X-CSRF-Token': csrfToken }, body: JSON.stringify(data) });
}
