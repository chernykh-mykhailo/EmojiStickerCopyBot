/** "🔥, ⭐" -> ['🔥', '⭐']; Telegram wants every emoji as a separate item */
export const splitEmojis = (value) =>
  [...new Intl.Segmenter().segment(value)]
    .map((part) => part.segment)
    .filter((part) => part.trim() && part !== ',');
