/** Calls draw(seconds) every frame while the element stays on the page */
export function animate(element, draw) {
  const start = performance.now();
  let wasConnected = false;
  const tick = (now) => {
    if (element.isConnected) {
      wasConnected = true;
      draw(Math.max(0, now - start) / 1000);
    } else if (wasConnected) {
      return;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
