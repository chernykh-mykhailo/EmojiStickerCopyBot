// Entry point: Telegram setup and tab switching
import { h } from './core/dom.js';
import { t, tg } from './core/telegram.js';
import { bannerView } from './views/banner/index.js';
import { editorView } from './views/editor/index.js';
import { lettersView } from './views/letters/index.js';
import { packsView } from './views/packs/index.js';
import { templatesView } from './views/templates.js';

const TABS = [
  { id: 'templates', icon: '🧩', label: t('Шаблони', 'Templates'), view: () => templatesView() },
  { id: 'letters', icon: '🔤', label: t('Літери', 'Letters'), view: () => lettersView() },
  { id: 'editor', icon: '✨', label: t('Редактор', 'Editor'), view: () => editorView(() => open('editor')) },
  { id: 'banner', icon: '🎞', label: t('Банер', 'Banner'), view: () => bannerView(() => open('banner')) },
  { id: 'packs', icon: '📦', label: t('Паки', 'Packs'), view: () => packsView({ openEditor: () => open('editor') }) },
];

const nav = document.getElementById('tabs');

function open(id) {
  const tab = TABS.find((item) => item.id === id);
  document.getElementById('view').replaceChildren(...tab.view());
  [...nav.children].forEach((button, i) => button.classList.toggle('on', TABS[i].id === id));
  window.scrollTo(0, 0);
}

nav.append(...TABS.map((tab) =>
  h('button', { onclick: () => open(tab.id) }, h('b', {}, tab.icon), tab.label)));

tg?.ready();
tg?.expand();
if (tg?.isVersionAtLeast('7.7')) tg.disableVerticalSwipes(); // dragging must not close the app

open('templates');
