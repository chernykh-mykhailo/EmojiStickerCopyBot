import { animate } from '../../core/animate.js';
import { addPin } from '../../core/pin.js';
import { card, chips } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { keepOpen, t } from '../../core/telegram.js';
import { guard, toast } from '../../core/ui.js';
import { customSize } from './custom-size.js';
import { drawBanner } from './draw.js';
import { historyPanel, saveBanner } from './history.js';
import { itemsPanel } from './items-panel.js';
import { previewGif, sendBanner } from './send.js';
import { banner, bannerSize, SIZES } from './state.js';
import { backgroundPanel, motionPanel, titlePanel } from './style-panels.js';

const PREVIEW_WIDTH = 640;

function createPreview() {
  const canvas = h('canvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const resize = () => {
    const { width, height } = bannerSize();
    canvas.width = PREVIEW_WIDTH;
    canvas.height = Math.round((PREVIEW_WIDTH * height) / width);
    canvas.style.maxHeight = '260px';
  };
  resize();
  animate(canvas, (time) => {
    const scale = canvas.width / bannerSize().width;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawBanner(ctx, time);
  });
  return { element: addPin(h('div', { class: 'card stage' }, canvas), 'banner'), resize };
}

export function bannerView(reload) {
  const preview = createPreview();
  const items = h('div');
  const refreshItems = () => items.replaceChildren(itemsPanel(refreshItems));
  refreshItems();

  const labels = {
    channel: t('Шапка', 'Header'), wide: t('Широкий', 'Wide'),
    post: t('Пост', 'Post'), square: t('Квадрат', 'Square'),
  };
  const custom = customSize(preview.resize);
  custom.hidden = banner.size !== 'custom';
  const sizes = [
    ...SIZES.map(([id, w, height]) => [id, `${labels[id]} ${w}×${height}`]),
    ['custom', t('✏️ Свій', '✏️ Custom')],
  ];

  const progress = h('progress', { max: 1, value: 0, hidden: true });
  let previewUrl = null;
  const encodedGif = h('img', {
    alt: t('Готове GIF прев’ю', 'Encoded GIF preview'),
    style: 'display:block;width:100%;height:auto;max-height:300px;object-fit:contain',
  });
  const previewCard = h('div', { class: 'card', hidden: true },
    h('h2', {}, t('Готове GIF', 'Encoded GIF')),
    encodedGif,
    h('p', { class: 'muted' }, t('Це вже закодований файл, який буде надіслано в чат.', 'This is the encoded file that will be sent to chat.')),
  );
  const checkGif = h('button', {
    class: 'wide',
    onclick: () => guard(async () => {
      checkGif.disabled = true;
      try {
        const blob = await previewGif();
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = URL.createObjectURL(blob);
        encodedGif.src = previewUrl;
        previewCard.hidden = false;
        previewCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } finally {
        checkGif.disabled = false;
      }
    }),
  }, t('Перевірити готовий GIF', 'Preview encoded GIF'));
  const gifQuality = card(t('Якість GIF', 'GIF quality'),
    chips([
      ['original', t('Оригінал · повна роздільність', 'Original · full resolution')],
      ['compact', t('Стиснути · менший файл', 'Compress · smaller file')],
    ], banner.gifQuality, (value) => { banner.gifQuality = value; }),
    h('p', { class: 'muted' }, t(
      'Оригінал: кадри без втрат і повний розмір. GIF усе одно має до 256 кольорів. Стиснутий режим зменшує ширину до 960 пікселів.',
      'Original: lossless frames and full size. GIF still has up to 256 colors. Compressed mode scales width to 960 pixels.',
    )),
    checkGif,
  );
  gifQuality.hidden = banner.format !== 'gif';
  const send = h('button', {
    class: 'primary wide',
    onclick: () => guard(async () => {
      send.disabled = true;
      progress.hidden = false;
      keepOpen(true);
      try {
        await sendBanner((done) => (progress.value = done));
        await saveBanner().catch(console.error); // history is a bonus, never fail the send
        toast(t('Апку можна закрити: банер прийде в чат', 'You can close the app: the banner will arrive in the chat'));
      } finally {
        keepOpen(false);
        send.disabled = false;
        progress.hidden = true;
      }
    }),
  }, t('Зібрати та надіслати в чат', 'Build and send to chat'));

  return [
    h('h1', {}, t('Банер', 'Banner')),
    historyPanel(reload),
    chips(sizes, banner.size, (v) => {
      banner.size = v;
      custom.hidden = v !== 'custom';
      preview.resize();
    }),
    custom,
    h('div', { style: 'height:10px' }),
    preview.element,
    items,
    motionPanel(),
    backgroundPanel(),
    titlePanel(),
    card(t('Формат', 'Format'),
      chips(['mp4', 'gif', 'webm', 'png'].map((f) => [f, f.toUpperCase()]), banner.format, (v) => {
        banner.format = v;
        gifQuality.hidden = v !== 'gif';
        previewCard.hidden = true;
      })),
    gifQuality,
    previewCard,
    progress,
    send,
  ];
}
