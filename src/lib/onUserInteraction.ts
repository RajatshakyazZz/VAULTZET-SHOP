export function runOnFirstInteraction(
  callback: () => void,
  events: readonly (keyof WindowEventMap)[] = ['scroll', 'pointerdown', 'touchstart', 'keydown']
): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  let triggered = false;
  const trigger = () => {
    if (triggered) return;
    triggered = true;
    cleanup();
    callback();
  };

  const cleanup = () => {
    events.forEach((evt) => window.removeEventListener(evt, trigger));
  };

  events.forEach((evt) =>
    window.addEventListener(evt, trigger, { once: true, passive: true })
  );

  return cleanup;
}
