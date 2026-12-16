// Entry point: Telegram setup and tab switching
import { h } from './core/dom.js';
import { t, tg } from './core/telegram.js';
import { guard, toast } from './core/ui.js';
import { bannerView } from './views/banner/index.js';
import { editorView } from './views/editor/index.js';
import { openFromLink, packFromLink } from './views/editor/open-link.js';
import { lettersView } from './views/letters/index.js';
import { packsView } from './views/packs/index.js';
import { templatesView } from './views/templates.js';

const TABS = [
  { id: 'templates', icon: '🧩', label: t('Шаблони', 'Templates'), view: () => templatesView(() => open('templates')) },
  { id: 'letters', icon: '🔤', label: t('Літери', 'Letters'), view: () => lettersView(() => open('letters'), generatorStart, (format) => {
    generatorStart = {
      ...(generatorStart || {}),
      project: { ...(generatorStart?.project || {}), outputFormat: format },
    };
  }) },
  { id: 'editor', icon: '✨', label: t('Редактор', 'Editor'), view: () => editorView(() => open('editor'), editorPackTarget) },
  { id: 'banner', icon: '🎞', label: t('Банер', 'Banner'), view: () => bannerView(() => open('banner')) },
  { id: 'packs', icon: '📦', label: t('Паки', 'Packs'), view: () => packsView({ openEditor: openPackEditor, openGenerator: openPackGenerator, openName: takeLinkedPack() }) },
];

let editorPackTarget = null;
let generatorStart = null;

// "Edit the pack" under a message in the chat; used once, later visits show the list
let linkedPack = packFromLink();
function takeLinkedPack() {
  const name = linkedPack;
  linkedPack = null;
  return name;
}

const nav = document.getElementById('tabs');

function open(id) {
  if (id !== 'editor') editorPackTarget = null;
  if (id !== 'letters') generatorStart = null;
  const tab = TABS.find((item) => item.id === id);
  document.getElementById('view').replaceChildren(...tab.view());
  [...nav.children].forEach((button, i) => button.classList.toggle('on', TABS[i].id === id));
  window.scrollTo(0, 0);
}

function openPackEditor(pack) {
  editorPackTarget = pack;
  open('editor');
}

function openPackGenerator(pack, project) {
  generatorStart = { target: pack, project };
  open('letters');
}

nav.append(...TABS.map((tab) =>
  h('button', { onclick: () => open(tab.id) }, h('b', {}, tab.icon), tab.label)));

tg?.ready();
tg?.expand();
if (tg?.isVersionAtLeast('7.7')) tg.disableVerticalSwipes(); // dragging must not close the app

const fromLink = openFromLink();
open(fromLink ? 'editor' : linkedPack ? 'packs' : 'templates');
if (fromLink) {
  const say = () => toast(t('Відкриваю в редакторі…', 'Opening in the editor…'));
  say();
  const waiting = setInterval(say, 3000); // a toast hides by itself, loading may take longer
  guard(async () => {
    let done;
    try {
      done = await fromLink;
    } finally {
      clearInterval(waiting);
    }
    toast(done);
    open('editor');
  });
}
