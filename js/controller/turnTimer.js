import { TURN_SECONDS, CIRC } from '../model/constants.js';
import { gameStore } from '../model/state.js';
import { $ } from '../view/dom.js';
import { clearHL, msg } from '../view/ui.js';

export function createTurnTimerController(deps) {
  const {
    isVsCpu,
    playerDisplayName,
    updateDuelNamesBar,
    logGameEvent,
    onAiTurn,
    getCombatStep,
    resetSelectionUI,
    updateScores,
  } = deps;

  function renderTimer() {
    const G = gameStore.G;
    $('timerVal').textContent = G.timer;
    const arc = $('timerArc');
    arc.style.strokeDashoffset = CIRC * (1 - G.timer / TURN_SECONDS);
    arc.classList.remove('warn', 'danger');
    if (G.timer <= 8) arc.classList.add('danger');
    else if (G.timer <= 15) arc.classList.add('warn');
  }

  function stopTimer() {
    const G = gameStore.G;
    clearInterval(G.timerID);
    G.timerID = null;
  }

  function startTimerInterval() {
    const G = gameStore.G;
    if (G.phase !== 'game' || G.paused) return;
    stopTimer();
    G.timerID = setInterval(() => {
      if (G.paused) return;
      G.timer--;
      renderTimer();
      if (G.timer <= 0) {
        stopTimer();
        endTurn();
      }
    }, 1000);
  }

  function resetTimer() {
    const G = gameStore.G;
    stopTimer();
    G.timer = TURN_SECONDS;
    renderTimer();
    startTimerInterval();
  }

  function startTimer() {
    resetTimer();
  }

  function resumeTimerAfterPause() {
    const G = gameStore.G;
    if (G.phase !== 'game' || G.paused) return;
    startTimerInterval();
  }

  function resetPauseUI() {
    const G = gameStore.G;
    G.paused = false;
    const ov = $('pauseOverlay');
    const btn = $('pauseBtn');
    if (ov) ov.classList.add('hidden');
    if (btn) btn.textContent = '⏸ Pause';
  }

  function togglePause() {
    const G = gameStore.G;
    if (G.phase !== 'game') return;
    G.paused = !G.paused;
    const ov = $('pauseOverlay');
    const btn = $('pauseBtn');
    if (G.paused) {
      stopTimer();
      if (ov) ov.classList.remove('hidden');
      if (btn) btn.textContent = '▶ Reprendre';
      logGameEvent('⏸', 'Jeu mis en pause.');
    } else {
      if (ov) ov.classList.add('hidden');
      if (btn) btn.textContent = '⏸ Pause';
      resumeTimerAfterPause();
      logGameEvent('▶', 'Reprise du jeu.');
    }
  }

  function updateBar() {
    const G = gameStore.G;
    const badge = $('currentPlayerBadge');
    if (G.phase === 'first_roll') {
      badge.className = 'player-badge turn-flash';
      setTimeout(() => badge.classList.remove('turn-flash'), 400);
      $('currentPlayerName').textContent = '🎲 Tirage au sort';
      $('phaseTag').textContent = 'Tirage';
      updateDuelNamesBar();
      return;
    }
    const p = G.turn;
    const isAiTurn = p === 2 && isVsCpu();
    badge.className = `player-badge p${p} turn-flash`;
    setTimeout(() => badge.classList.remove('turn-flash'), 400);
    $('currentPlayerName').textContent = isAiTurn ? `🤖 ${playerDisplayName(2)}` : `👤 ${playerDisplayName(p)}`;
    $('phaseTag').textContent = G.phase === 'placement' ? 'Placement' : 'Tour';
    updateDuelNamesBar();
  }

  function nextTurn() {
    const G = gameStore.G;
    const prev = G.turn;
    G.turn = G.turn === 1 ? 2 : 1;
    logGameEvent('🔄', `Fin de tour (${playerDisplayName(prev)}) — tour de ${playerDisplayName(G.turn)}.`);
    G.movedThisTurn = false;
    G.sel = null;
    clearHL();
    resetSelectionUI();
    updateBar();
    updateScores();
    resetTimer();

    if (G.turn === 2 && isVsCpu()) {
      msg(`C'est au tour de ${playerDisplayName(2)}…`);
      setTimeout(() => onAiTurn(), 800);
    } else {
      msg(`C'est au tour de ${playerDisplayName(G.turn)} — cliquez une de vos unités.`);
    }
  }

  function endTurn() {
    const G = gameStore.G;
    if (G.phase !== 'game') return;
    if (G.paused) return;
    if (getCombatStep() !== 'idle') return;
    clearHL();
    G.sel = null;
    resetSelectionUI();
    nextTurn();
  }

  return {
    renderTimer,
    stopTimer,
    startTimer,
    resetTimer,
    resetPauseUI,
    togglePause,
    updateBar,
    nextTurn,
    endTurn,
  };
}
