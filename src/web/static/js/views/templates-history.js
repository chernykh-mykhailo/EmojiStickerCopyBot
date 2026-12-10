// Past template sets: text, look, picture and the chosen shapes
import { loadFont } from '../core/fonts.js';
import { createHistory } from '../core/history.js';
import { templatesStore } from '../core/store.js';
import { t } from '../core/telegram.js';
import { packSource, unpackSource } from './editor/snapshot.js';

export function templatesHistory(state) {
  const history = createHistory({
    table: templatesStore,
    title: t('Мої шаблони', 'My templates'),
    restore: async ({ settings, selected, logo }) => {
      Object.assign(state, settings, {
        selected: new Set(selected),
        logo: logo ? await unpackSource(logo) : null,
      });
      await loadFont(state.font, state.text);
    },
  });

  return {
    panel: history.panel,
    async save(scene) {
      const { selected, logo, ...settings } = state;
      const data = { settings, selected: [...selected], logo: logo ? await packSource(logo) : null };
      const key = JSON.stringify([settings, data.selected, data.logo?.sheet.size]);
      await history.save(key, { ...scene, motion: 'none' }, data);
    },
  };
}
