// Bottom sheet that turns scenes into stickers of a new or existing pack
import { api } from '../core/api.js';
import { chips } from '../core/controls.js';
import { h } from '../core/dom.js';
import { splitEmojis } from '../core/emojis.js';
import { packIcon } from '../core/pack-icon.js';
import { keepOpen, t, tg } from '../core/telegram.js';
import { closeSheet, guard, openSheet, setSheetBusy } from '../core/ui.js';
import { uploadSticker } from '../render/export.js';

const NEW_PACK = '';

async function publish(scenes, { type, packName, title, emojis, project, needsRepainting }, onProgress) {
  const items = [];
  for (const scene of scenes) {
    items.push({ asset: await uploadSticker(scene, type, project?.outputFormat || 'webm'), emojis });
    onProgress(items.length);
  }
  await api('/publish', { method: 'POST', json: { type, packName, title, items, project, needsRepainting } });
  return items.map((item) => item.asset);
}

function showQueued() {
  openSheet(
    h('h1', {}, t('Збираю пак ⏳', 'Building the pack ⏳')),
    h('p', {}, t(
      'Апку можна закрити: бот напише в чат, коли пак буде готовий.',
      'You can close the app: the bot will message you when the pack is ready.',
    )),
    h('button', {
      class: 'primary wide',
      onclick: () => (tg?.initData ? tg.close() : closeSheet()),
    }, t('Закрити апку', 'Close the app')),
  );
}

/** onSent(assets) runs once the bot has accepted the stickers */
export async function openPublishSheet(scenes, onSent, initialType = 'custom_emoji', initialPackName = '', project = null) {
  const { packs } = await api('/packs');
  const form = { type: initialType, packName: NEW_PACK, needsRepainting: false };

  const title = h('input', { type: 'text', placeholder: t('Назва паку', 'Pack title'), maxLength: 50 });
  const emoji = h('input', { type: 'text', value: '⭐', maxLength: 16 });
  const repainting = h('input', {
    type: 'checkbox',
    onchange: () => (form.needsRepainting = repainting.checked),
  });
  const repaintingOption = h('label', { class: 'checkrow' },
    repainting,
    h('span', {}, t('Адаптивні емодзі · колір тексту й теми', 'Adaptive emoji · text and theme color')),
  );
  const repaintingHelp = h('span', { class: 'muted' }, t(
    'Telegram перефарбовує емодзі під колір тексту чи контексту, тому власні кольори зображення можуть зникнути. Параметр задається лише для нового паку.',
    'Telegram recolors emoji to the text or context color, so image colors may be lost. This option is set only for a new pack.',
  ));
  const repaintingControl = h('div', {}, repaintingOption, repaintingHelp);
  const target = h('select', {
    onchange: () => {
      form.packName = target.value;
      title.hidden = Boolean(target.value);
      repaintingControl.hidden = form.type !== 'custom_emoji' || Boolean(target.value);
    },
  });
  const fillTargets = () => {
    form.packName = packs.some((p) => p.name === initialPackName && p.type === form.type)
      ? initialPackName : NEW_PACK;
    title.hidden = false;
    target.replaceChildren(
      h('option', { value: NEW_PACK }, t('➕ Новий пак', '➕ New pack')),
      ...packs.filter((p) => p.type === form.type).map((p) => h('option', { value: p.name }, p.title)),
    );
    target.value = form.packName;
    title.hidden = Boolean(form.packName);
    repaintingControl.hidden = form.type !== 'custom_emoji' || Boolean(form.packName);
  };
  fillTargets();

  const progress = h('progress', { max: scenes.length, value: 0, hidden: true });
  const submit = h('button', {
    class: 'primary wide',
    onclick: () => guard(async () => {
      if (!form.packName && !title.value.trim()) throw new Error(t('Введи назву паку', 'Enter a title'));
      submit.disabled = true;
      progress.hidden = false;
      setSheetBusy(true);
      keepOpen(true);
      try {
        const emojis = splitEmojis(emoji.value);
        const options = { ...form, title: title.value, emojis: emojis.length ? emojis : ['⭐'], project };
        const assets = await publish(scenes, options, (done) => (progress.value = done));
        await onSent?.(assets)?.catch(console.error);
        setSheetBusy(false);
        showQueued();
      } finally {
        keepOpen(false);
        setSheetBusy(false);
        submit.disabled = false;
      }
    }),
  }, t(`Створити (${scenes.length})`, `Create (${scenes.length})`));

  openSheet(
    h('h2', {}, t('Куди додати', 'Destination')),
    chips(
      [['custom_emoji', t('😀 Емодзі', '😀 Emoji')], ['regular', [packIcon('regular'), t(' Стікери', ' Stickers')]]],
      form.type,
      (type) => {
        form.type = type;
        fillTargets();
      },
    ),
    target,
    title,
    repaintingControl,
    h('h2', {}, t('Звʼязаний емодзі', 'Related emoji')),
    emoji,
    h('span', { class: 'muted' }, t('Тільки емодзі: текст і літери ігноруються', 'Emoji only: text and letters are ignored')),
    progress,
    submit,
  );
}
