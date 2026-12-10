// A piece of a long video from the chat, as frames the editor can draw
import { api } from '../../core/api.js';
import { sheetSource } from '../../core/media.js';

export const STICKER_SECONDS = 3;
/** the longest piece that can be sped up into a sticker */
export const MAX_PIECE = 10;

export async function clipSource({ fileId, isRound, start, length }) {
  const query = new URLSearchParams({ start: start.toFixed(1), length: length.toFixed(1), round: isRound ? 1 : 0 });
  return sheetSource(await api(`/clip/${encodeURIComponent(fileId)}?${query}`, { raw: true }));
}
