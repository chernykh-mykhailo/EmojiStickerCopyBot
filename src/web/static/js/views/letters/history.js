// Past letter styles
import { loadFont } from '../../core/fonts.js';
import { createHistory } from '../../core/history.js';
import { lettersStore } from '../../core/store.js';
import { t } from '../../core/telegram.js';
import { ALPHABETS, letterScene, style } from './scene.js';

export const lettersHistory = createHistory({
  table: lettersStore,
  title: t('Мої літери', 'My letters'),
  restore: async (entry) => {
    Object.assign(style, entry.style);
    await loadFont(style.font, ALPHABETS[style.alphabet].join(''));
  },
});

export function saveLetters() {
  const [first] = ALPHABETS[style.alphabet];
  return lettersHistory.save(JSON.stringify(style), letterScene(first), { style: { ...style } });
}
