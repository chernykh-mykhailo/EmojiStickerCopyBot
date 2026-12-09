// pictures, flags (regional indicators) and keycaps (1️⃣); letters and plain digits are not emoji
const IS_EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u;

/** "🔥, ⭐ abc" -> ['🔥', '⭐']; Telegram wants every emoji as a separate item and rejects text */
export const splitEmojis = (value) =>
  [...new Intl.Segmenter().segment(value)]
    .map((part) => part.segment)
    .filter((part) => IS_EMOJI.test(part));
