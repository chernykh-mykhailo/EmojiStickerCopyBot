// A bottom panel that starts as one row; pull its grip up to open it fully, down to fold it
const COLLAPSED = 112; // px: the grip and the first row
const EXPANDED_SHARE = 0.8; // of the screen height
const TAP_DISTANCE = 6;
const FLICK_DISTANCE = 30; // a short pull already decides the direction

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
      else if (Math.abs(moved) >= FLICK_DISTANCE) settle(moved > 0);
      else settle(expanded);
    };
  };
}
