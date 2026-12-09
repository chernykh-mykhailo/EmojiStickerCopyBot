// Lets a mouse scroll a horizontal strip: drag it, or turn the wheel. Touch already works.
const CLICK_SLOP = 5; // px of movement after which a press is a drag, not a tap

export function dragScroll(strip) {
  strip.addEventListener('wheel', (e) => {
    if (strip.classList.contains('open') || !e.deltaY) return;
    strip.scrollLeft += e.deltaY;
    e.preventDefault();
  }, { passive: false });

  strip.addEventListener('pointerdown', (down) => {
    if (down.pointerType !== 'mouse' || strip.classList.contains('open')) return;
    const startX = down.clientX;
    const startLeft = strip.scrollLeft;
    let dragged = false;
    const move = (e) => {
      if (Math.abs(e.clientX - startX) > CLICK_SLOP) dragged = true;
      strip.scrollLeft = startLeft - (e.clientX - startX);
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      // the click that follows a drag must not pick a template
      if (dragged) strip.addEventListener('click', (e) => e.stopPropagation(), { capture: true, once: true });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  });
}
