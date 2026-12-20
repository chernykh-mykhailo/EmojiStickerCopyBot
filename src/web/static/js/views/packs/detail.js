// One pack: title and stickers
import { api } from '../../core/api.js';
import { card } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { askConfirm, t, tg } from '../../core/telegram.js';
import { closeSheet, guard, openSheet, toast } from '../../core/ui.js';
import { stickerGrid } from './sticker-grid.js';

export async function packDetail(name, { back, openEditor, openGenerator }) {
  const root = h('div');

  async function load() {
    const pack = await api(`/packs/${name}`);
    const title = h('input', { type: 'text', value: pack.title, maxLength: 64 });
    const rename = () => guard(async () => {
      const result = await api(`/packs/${name}`, { method: 'PATCH', json: { title: title.value } });
      title.value = result.title;
      toast(t('Перейменовано', 'Renamed'));
    });
    const link = `https://t.me/addstickers/${name}`;
    const forget = () => guard(async () => {
      const sure = await askConfirm(t('Прибрати пак зі списку бота? У Telegram він залишиться.',
        'Remove the pack from the list? It stays in Telegram.'));
      if (!sure) return;
      await api(`/packs/${name}`, { method: 'DELETE' });
      back();
    });

    root.replaceChildren(
      h('div', { class: 'row' }, h('button', { onclick: back }, '←'), h('h1', { class: 'grow' }, pack.title)),
      card(t('Назва', 'Title'),
        h('div', { class: 'row' },
          h('div', { class: 'grow' }, title),
          h('button', { class: 'primary', onclick: rename }, '✓'),
        ),
      ),
      stickerGrid(pack, { reload: load, openEditor, openGenerator }),
      h('button', {
        class: 'wide',
        onclick: () => openSheet(
          h('h2', {}, t('Як редагувати пак?', 'How do you want to edit this pack?')),
          h('button', {
            class: 'primary wide',
            onclick: () => { closeSheet(); openEditor(pack); },
          }, t('✨ Звичайний редактор (додати стікер)', '✨ Standard editor (add a sticker)')),
          pack.generatorProject ? h('button', {
            class: 'wide',
            onclick: () => { closeSheet(); openGenerator(pack, pack.generatorProject); },
          }, pack.generatorProject.mode === 'letters'
            ? t('🔤 Відкрити проєкт літер', '🔤 Open letter project')
            : pack.generatorProject.mode === 'words'
              ? t('🔡 Відкрити проєкт слів', '🔡 Open word project')
              : t('✦ Відкрити проєкт символів', '✦ Open symbol project')) : null,
          pack.generatorProject && pack.generatorProject.outputFormat !== 'tgs' ? h('button', {
            class: 'wide',
            onclick: () => { closeSheet(); openGenerator(pack, { ...pack.generatorProject, outputFormat: 'tgs' }); },
          }, t('✨ Створити TGS-версію', '✨ Create a TGS version')) : null,
          pack.generatorProject ? h('span', { class: 'muted' }, t(
            'Відновить проєкт і стиль генератора. Звичайний редактор відкриває окремі стікери.',
            'Restores the generator project and style. The standard editor opens individual stickers.',
          )) : h('span', { class: 'muted' }, t(
            'Генератор стане доступним, коли створиш пак через літери, слова або символи.',
            'The generator option appears for packs created with letters, words or symbols.',
          )),
        ),
      }, t('✏️ Редагувати пак…', '✏️ Edit pack…')),
      h('div', { class: 'row' },
        h('button', {
          class: 'grow primary',
          onclick: () => (tg?.initData ? tg.openTelegramLink(link) : window.open(link)),
        }, t('Відкрити в Telegram', 'Open in Telegram')),
        h('button', { class: 'danger', onclick: forget }, t('Прибрати', 'Remove')),
      ),
    );
  }

  await load();
  return root;
}
