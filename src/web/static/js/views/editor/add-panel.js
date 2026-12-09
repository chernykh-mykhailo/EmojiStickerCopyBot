// Adding pictures, text and shapes
import { card, filePicker } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { loadFont } from '../../core/fonts.js';
import { loadSource } from '../../core/media.js';
import { t } from '../../core/telegram.js';
import { closeSheet, guard, toast } from '../../core/ui.js';
import { imageLayer, shapeLayer, textLayer } from '../../render/scene.js';
import { openPackPicker } from '../pack-picker.js';
import { openShapePicker } from '../shape-picker.js';
import { addLayer } from './state.js';

export function addPanel(onChange) {
  const add = (layer) => {
    addLayer(layer);
    onChange();
  };

  return card(t('Додати', 'Add'),
    h('div', { class: 'row' },
      filePicker(t('🖼 Фото / GIF', '🖼 Photo / GIF'), 'image/*,video/*', async (file) => {
        toast(t('Завантажую…', 'Loading…'));
        add(imageLayer(await loadSource(file)));
      }),
      h('button', { onclick: () => guard(() => openPackPicker((source) => {
        closeSheet();
        add(imageLayer(source));
      })) },
        t('📦 З паку', '📦 From pack')),
      h('button', {
        onclick: async () => {
          const layer = textLayer(t('Текст', 'Text'), { y: 400 });
          await loadFont(layer.font, layer.text);
          add(layer);
        },
      }, t('🔤 Текст', '🔤 Text')),
      h('button', { onclick: () => openShapePicker((id) => add(shapeLayer(id))) }, t('➕ Фігура', '➕ Shape')),
    ),
  );
}
