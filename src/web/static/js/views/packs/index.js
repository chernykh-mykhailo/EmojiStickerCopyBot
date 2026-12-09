// The list of the user's packs
import { api } from '../../core/api.js';
import { card } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { t } from '../../core/telegram.js';
import { guard } from '../../core/ui.js';
import { packDetail } from './detail.js';

export function packsView({ openEditor }) {
  const root = h('div');

  async function openPack(name) {
    root.replaceChildren(await packDetail(name, { back: () => guard(showList), openEditor, switchTo: (next) => guard(() => openPack(next)) }));
  }

  async function showList() {
    const { packs } = await api('/packs');
    const rows = packs.map((pack) => h('button', {
      class: 'pack',
      onclick: () => guard(() => openPack(pack.name)),
    },
    pack.title,
    h('span', {}, `${pack.type === 'custom_emoji' ? '😀' : '🖼'} ${pack.count}`)));

    root.replaceChildren(
      h('h1', {}, t('Мої паки', 'My packs')),
      ...(rows.length ? rows : [card(null, h('span', { class: 'muted' },
        t('Тут будуть твої паки. Почни з шаблонів або редактора.',
          'Your packs will be here. Start with templates or the editor.')))]),
    );
  }

  guard(showList);
  return [root];
}
