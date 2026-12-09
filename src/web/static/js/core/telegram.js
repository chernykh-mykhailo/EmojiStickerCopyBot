export const tg = window.Telegram?.WebApp;

const isUk = !/^en/i.test(tg?.initDataUnsafe?.user?.language_code || 'uk');

export const t = (uk, en) => (isUk ? uk : en);

/** Asks before closing while something is still being uploaded */
export function keepOpen(isBusy) {
  if (!tg?.initData || !tg.isVersionAtLeast('6.2')) return;
  if (isBusy) tg.enableClosingConfirmation();
  else tg.disableClosingConfirmation();
}

export const askConfirm = (message) => new Promise((resolve) => {
  if (tg?.initData && tg.isVersionAtLeast('6.2')) tg.showConfirm(message, resolve);
  else resolve(window.confirm(message));
});
