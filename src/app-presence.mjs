// Coarse foreground signals only: no GPS, chat IDs, message text or fingerprinting.
export function startPresence({
  send,
  platform,
  screen = 'community',
  visible = true,
  active = true,
  schedule = (fn) => setInterval(fn, 30_000),
  cancel = clearInterval,
}) {
  let stopped = false;
  let pending = Promise.resolve();
  function report() {
    if (stopped) return;
    const body = { visible: visible && active, platform, screen };
    // Serialize visibility changes so a delayed foreground request cannot undo a background signal.
    pending = pending
      .catch(() => {})
      .then(() => (stopped ? undefined : send(body)))
      .catch(() => {});
  }
  report();
  const timer = schedule(() => {
    if (visible && active) report();
  });
  return {
    setVisible(value) {
      visible = value;
      report();
    },
    setActive(value) {
      active = value;
      report();
    },
    setScreen(value) {
      screen = value;
      if (visible && active) report();
    },
    stop() {
      stopped = true;
      cancel(timer);
    },
  };
}
