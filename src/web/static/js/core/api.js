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
const MAX_DOWNLOADS = 6;
let downloading = 0;
const waiting = [];

// A pack opens with dozens of thumbnails: ask for a few at a time
function turn() {
  if (downloading < MAX_DOWNLOADS) {
    downloading += 1;
    return Promise.resolve();
  }
  return new Promise((resolve) => waiting.push(resolve));
}

function release() {
  const next = waiting.shift();
  if (next) next();
  else downloading -= 1;
}

/** Downloads a Telegram file through the backend, once per session (and the browser keeps it for a day) */
export function telegramFile(fileId) {
  if (!fileCache.has(fileId)) {
    const request = turn()
      .then(() => api(`/file/${encodeURIComponent(fileId)}`, { raw: true }))
      .then((response) => response.blob())
      .finally(release);
    request.catch(() => fileCache.delete(fileId));
    fileCache.set(fileId, request);
  }
  return fileCache.get(fileId);
}
