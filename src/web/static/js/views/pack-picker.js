// Picking a sticker from a bot pack or a public Telegram pack link
import { api } from '../core/api.js';
import { h } from '../core/dom.js';
import { stickerPreview } from '../core/sticker-preview.js';
import { t } from '../core/telegram.js';
import { guard, openSheet, toast } from '../core/ui.js';
import { loadPackSticker } from './editor/open-pack-sticker.js';

function packNameFromInput(value) {
  const text = value.trim();
  let name = text;
  const link = /^https?:\/\//i.test(text) ? text : /^(t\.me|telegram\.me)\//i.test(text) ? `https://${text}` : null;
  if (link) {
    let url;
    try { url = new URL(link); } catch { throw new Error(t('Некоректне посилання на пак', 'Invalid pack link')); }
    if (!['t.me', 'telegram.me', 'www.t.me', 'www.telegram.me'].includes(url.hostname.toLowerCase())) {
      throw new Error(t('Потрібне посилання t.me/addstickers або t.me/addemoji', 'Use a t.me/addstickers or t.me/addemoji link'));
    }
    const parts = url.pathname.split('/').filter(Boolean);
    if (!['addstickers', 'addemoji'].includes(parts[0]) || !parts[1]) {
      throw new Error(t('У посиланні не знайшов назву паку', 'Could not find a pack name in that link'));
    }
    name = decodeURIComponent(parts[1]);
  }
  if (!/^[A-Za-z0-9_]{1,64}$/.test(name)) {
    throw new Error(t('Введи коротке ім’я паку або посилання Telegram', 'Enter a Telegram pack short name or link'));
  }
  return name;
}

export async function openPackPicker(add) {
  const [{ packs: owned }, { packs: saved }] = await Promise.all([
    api('/packs'),
    api('/packs/saved'),
  ]);
  const savedNames = new Set(owned.map((pack) => pack.name));
  const savedExternal = saved.filter((pack) => !savedNames.has(pack.name));
  const select = h('select');
  const grid = h('div', { class: 'grid' });
  const linkInput = h('input', {
    type: 'text',
    placeholder: t('Посилання на пак або його short name', 'Pack link or short name'),
  });

  const options = () => {
    select.replaceChildren(
      h('option', { value: '' }, t('Вибери пак', 'Choose a pack')),
      h('optgroup', { label: t('Паки, створені ботом', 'Packs created with this bot') },
        owned.map((pack) => h('option', { value: `owned:${pack.name}` }, pack.title))),
      h('optgroup', { label: t('Збережені публічні паки', 'Saved public packs') },
        savedExternal.map((pack) => h('option', { value: `saved:${pack.name}` }, pack.title))),
    );
  };

  const showPack = (pack) => {
    grid.replaceChildren(...pack.stickers.map((sticker) => h('button', {
      class: 'tile',
      onclick: () => guard(async () => {
        toast(t('Завантажую…', 'Loading…'));
        add(await loadPackSticker(sticker));
      }),
    }, stickerPreview(sticker))));
  };

  const show = async () => {
    if (!select.value) return;
    grid.replaceChildren(h('span', { class: 'muted' }, t('Завантажую…', 'Loading…')));
    const [source, name] = select.value.split(':', 2);
    try {
      const pack = source === 'owned'
        ? await api(`/packs/${encodeURIComponent(name)}`)
        : await api('/packs/import', { method: 'POST', json: { name } });
      showPack(pack);
      if (source === 'saved') toast(t('Пак збережений для наступного разу', 'Pack saved for next time'));
    } catch (error) {
      grid.replaceChildren(h('span', { class: 'muted' }, error.message || t('Пак недоступний', 'Pack is unavailable')));
    }
  };

  const importPack = () => guard(async () => {
    const name = packNameFromInput(linkInput.value);
    grid.replaceChildren(h('span', { class: 'muted' }, t('Завантажую пак…', 'Loading pack…')));
    const pack = await api('/packs/import', { method: 'POST', json: { name } });
    if (!savedExternal.some((item) => item.name === pack.name)) {
      savedExternal.unshift({ name: pack.name, title: pack.title, type: pack.type, saved: true });
    }
    options();
    select.value = `saved:${pack.name}`;
    linkInput.value = '';
    showPack(pack);
    toast(t('Пак збережений для наступного разу', 'Pack saved for next time'));
  });

  select.addEventListener('change', () => guard(show));
  const importButton = h('button', { class: 'primary', onclick: importPack }, t('Відкрити пак', 'Open pack'));
  options();
  openSheet(
    select,
    h('div', { class: 'row' }, linkInput, importButton),
    h('span', { class: 'muted' }, t(
      'Можна вставити посилання на публічний пак. Після відкриття він збережеться тут.',
      'Paste a link to a public pack. Once opened, it will be saved here.',
    )),
    grid,
  );
}
