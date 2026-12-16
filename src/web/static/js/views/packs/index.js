// The list of the user's packs
import { api } from '../../core/api.js';
import { card, chips } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { packIcon } from '../../core/pack-icon.js';
import { t } from '../../core/telegram.js';
import { guard } from '../../core/ui.js';
import { packDetail } from './detail.js';
import { openMergeSheet } from './merge.js';

// Remembered while the app is open, so coming back from a pack keeps the choice
let shown = 'all';

/** openName: a pack to show right away, when the app was opened for it */
export function packsView({ openEditor, openGenerator, openName }) {
  const root = h('div');

  const showPack = async (name) => {
    root.replaceChildren(await packDetail(name, { back: () => guard(showList), openEditor, openGenerator }));
  };

  async function showList() {
    const { packs } = await api('/packs');
    const rows = packs.map((pack) => [pack.type, h('button', {
      class: 'pack',
      onclick: () => guard(() => showPack(pack.name)),
    },
    pack.title,
    h('span', {}, packIcon(pack.type), ` ${pack.count}`))]);

    const show = (kind) => {
      shown = kind;
      for (const [type, row] of rows) row.hidden = kind !== 'all' && type !== kind;
    };
    // Nothing to filter when all packs are of one kind
    const mixed = new Set(packs.map((pack) => pack.type)).size > 1;
    show(mixed ? shown : 'all');

    root.replaceChildren(
      h('div', { class: 'list-head' },
        h('h1', {}, t('Мої паки', 'My packs')),
        packs.filter((pack) => pack.type === 'custom_emoji').length >= 2
          ? h('button', { class: 'primary', onclick: () => openMergeSheet(packs, showList) },
            t('🔗 Об’єднати emoji', '🔗 Merge emoji')) : '',
        mixed ? chips([['all', t('Усі', 'All')], ['custom_emoji', packIcon('custom_emoji')], ['regular', packIcon('regular')]], shown, show) : ''),
      ...(rows.length ? rows.map(([, row]) => row) : [card(null, h('span', { class: 'muted' },
        t('Тут будуть твої паки. Почни з шаблонів або редактора.',
          'Your packs will be here. Start with templates or the editor.')))]),
    );
  }

  guard(async () => {
    if (!openName) return showList();
    try {
      await showPack(openName);
    } catch (error) {
      await showList(); // e.g. removed since the message was sent
      throw error;
    }
  });
  return [root];
}
