(() => {
  'use strict';
  document.addEventListener('contextmenu', event => event.preventDefault());
  const miniGames = '.cm-overlay, .omni-mode-dialog';
  const pausedAnimations = new Set();
  let backgroundPaused = false;
  function syncBackgroundEffects() {
    const paused = [...document.querySelectorAll(miniGames)].some(root => !root.hidden);
    if (paused === backgroundPaused) return;
    backgroundPaused = paused;
    if (paused) {
      document.querySelectorAll('.app-shell, .tc-hud').forEach(root => {
        root.getAnimations({ subtree: true }).forEach(animation => {
          if (animation.playState === 'running') { pausedAnimations.add(animation); animation.pause(); }
        });
      });
    }
    document.body.classList.toggle('ll-mini-game-active', paused);
    if (!paused) {
      pausedAnimations.forEach(animation => {
        if (animation.playState === 'paused' && animation.effect?.target?.isConnected) animation.play();
      });
      pausedAnimations.clear();
    }
    document.dispatchEvent(new CustomEvent('ll-background-effects-change', { detail: { paused } }));
  }
  new MutationObserver(records => {
    if (records.some(record => record.type === 'attributes' ? record.target.matches(miniGames)
      : [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === 1 && (node.matches(miniGames) || node.querySelector(miniGames))))) syncBackgroundEffects();
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });
  syncBackgroundEffects();
  const selector = '.modal, .omni-mode-dialog, #decision-overlay, #answer-overlay, #evidence-overlay, #setup-screen, #round-screen, #final-screen, #transcript-panel, #answer-panel';
  const registered = new WeakSet();
  const stateObserver = new MutationObserver(records => {
    records.forEach(({ target }) => { target.inert = target.hidden; });
  });
  function register(root) {
    if (registered.has(root)) return;
    registered.add(root);
    root.classList.add('ll-motion-root');
    const panels = root.matches('.modal') ? root.querySelectorAll(':scope > .modal-card')
      : root.matches('.omni-mode-dialog') ? root.querySelectorAll(':scope > .omni-selector-card')
      : [...root.children];
    panels.forEach(panel => panel.setAttribute('data-ll-motion-panel', ''));
    root.inert = root.hidden;
    stateObserver.observe(root, { attributes: true, attributeFilter: ['hidden'] });
  }
  function scan(node) {
    if (node.nodeType !== 1) return;
    if (node.matches(selector)) register(node);
    node.querySelectorAll(selector).forEach(register);
  }
  document.querySelectorAll(selector).forEach(register);
  new MutationObserver(records => {
    records.forEach(record => record.addedNodes.forEach(scan));
  }).observe(document.body, { childList: true, subtree: true });
  window.LeagueListeningTransitions = {
    closeNative(dialog) {
      dialog.close();
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.setTimeout(() => dialog.remove(), reduced ? 0 : 360);
    }
  };
})();
