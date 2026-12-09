// Client of the backend API
import { tg } from './telegram.js';

export async function api(path, { method = 'GET', json, form, raw } = {}) {
  const headers = { Authorization: `tma ${tg?.initData || ''}` };
  if (json) headers['Content-Type'] = 'application/json';

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: json ? JSON.stringify(json) : form,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `HTTP ${response.status}`);
  }
  return raw ? response : response.json();
}

const fileCache = new Map();

/** Downloads a Telegram file through the backend, once per session */
export function telegramFile(fileId) {
  if (!fileCache.has(fileId)) {
    const request = api(`/file/${encodeURIComponent(fileId)}`, { raw: true })
      .then((response) => response.blob());
    request.catch(() => fileCache.delete(fileId));
    fileCache.set(fileId, request);
  }
  return fileCache.get(fileId);
}
