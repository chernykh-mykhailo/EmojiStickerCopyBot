// A bottom panel that starts as one row and is pulled up by its grip
const COLLAPSED = 112; // px: the grip and the first row
const EXPANDED_SHARE = 0.62; // of the screen height
const TAP_DISTANCE = 6;

export function makeResizable(panel, grip) {
  const expandedHeight = () => Math.round(window.innerHeight * EXPANDED_SHARE);
  let expanded = false;
  const setHeight = (px) => {
    panel.style.maxHeight = `${px}px`;
    panel.classList.toggle('collapsed', px <= COLLAPSED + 1);
  };
  const settle = (open) => {
    expanded = open;
    panel.classList.remove('dragging');
    setHeight(open ? expandedHeight() : COLLAPSED);
  };
  settle(false);

  grip.onpointerdown = (down) => {
    const startHeight = panel.getBoundingClientRect().height;
    let moved = 0;
    panel.classList.add('dragging');
    grip.setPointerCapture(down.pointerId);
    grip.onpointermove = (move) => {
      moved = down.clientY - move.clientY;
      const height = Math.min(expandedHeight(), Math.max(COLLAPSED, startHeight + moved));
      setHeight(height);
    };
    grip.onpointerup = () => {
      grip.onpointermove = null;
      grip.onpointerup = null;
      if (Math.abs(moved) < TAP_DISTANCE) settle(!expanded); // a tap toggles
      else settle(panel.getBoundingClientRect().height > (COLLAPSED + expandedHeight()) / 2);
    };
  };
}
