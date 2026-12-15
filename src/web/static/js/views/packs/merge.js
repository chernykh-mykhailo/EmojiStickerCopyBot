import { api } from '../../core/api.js';
import { h } from '../../core/dom.js';
import { askConfirm, t } from '../../core/telegram.js';
import { closeSheet, guard, openSheet, setSheetBusy, toast } from '../../core/ui.js';

/** Select two owned emoji packs and move the source stickers into the target. */
export function openMergeSheet(packs, onDone) {
  const emojiPacks = packs.filter((pack) => pack.type === 'custom_emoji');
  let sourceName = emojiPacks[0]?.name;
  let targetName = emojiPacks[1]?.name;
  const source = h('select');
  const target = h('select');
  const warning = h('p', { class: 'muted' });
  const forget = h('input', { type: 'checkbox' });

  const selected = (name) => emojiPacks.find((pack) => pack.name === name);
  const refresh = () => {
    source.replaceChildren(...emojiPacks
      .filter((pack) => pack.name !== targetName)
      .map((pack) => h('option', { value: pack.name }, `${pack.title} (${pack.count})`)));
    target.replaceChildren(...emojiPacks
      .filter((pack) => pack.name !== sourceName)
      .map((pack) => h('option', { value: pack.name }, `${pack.title} (${pack.count})`)));
    source.value = sourceName;
    target.value = targetName;
    const from = selected(sourceName);
    const into = selected(targetName);
    const total = (from?.count || 0) + (into?.count || 0);
    warning.textContent = total > (into?.limit || 200)
      ? t(`⚠️ Разом буде ${total} емодзі. У цільовий пак усе не влізе, тому буде створено продовження.`,
        `⚠️ There will be ${total} emojis. The target pack will overflow, so a continuation will be created.`)
      : t(`Разом буде ${total} емодзі з ${into?.limit || 200}.`,
        `${total} emojis total out of ${into?.limit || 200}.`);
  };
  source.onchange = () => { sourceName = source.value; refresh(); };
  target.onchange = () => { targetName = target.value; refresh(); };
  refresh();

  const submit = h('button', {
    class: 'primary wide',
    onclick: () => guard(async () => {
      const from = selected(sourceName);
      const into = selected(targetName);
      const allowSplit = (from.count + into.count) > into.limit;
      if (allowSplit && !await askConfirm(t(
        'Паки не влізуть один в один. Створити продовження «Назва 2» автоматично?',
        'The packs do not fit together. Create a “Name 2” continuation automatically?',
      ))) return;
      submit.disabled = true;
      setSheetBusy(true);
      try {
        await api('/packs/merge', {
          method: 'POST',
          json: { sourceName, targetName, allowSplit, forgetSource: forget.checked },
        });
        closeSheet();
        toast(t('Об’єднання запущено. Бот напише, коли все буде готово.',
          'Merge started. The bot will message you when it is ready.'));
        await onDone?.();
      } finally {
        setSheetBusy(false);
        submit.disabled = false;
      }
    }),
  }, t('🔗 Об’єднати паки', '🔗 Merge packs'));

  openSheet(
    h('h2', {}, t('Об’єднати emoji-паки', 'Merge emoji packs')),
    h('label', {}, t('Перенести з', 'Move from'), source),
    h('label', {}, t('Перенести в', 'Move into'), target),
    warning,
    h('label', { class: 'row' }, forget, t('Після цього прибрати джерело зі списку бота',
      'Remove the source from the bot list afterwards')),
    submit,
  );
}
