/**
 * Orchestration : phases, DOM, timer, combat UI.
 * Dépend de state / rules / cpu — la logique pure est surtout dans rules.js et cpu.js.
 */
import { WIN_CASES } from '../model/constants.js';
import { gameStore, newGame } from '../model/state.js';
import { validMoves, findUnit, rollD6, countTerritory } from '../model/rules.js';
import { chooseBestAiAction, randomLegalAiAction } from './cpu.js';
import { $, mk } from '../view/dom.js';
import {
  playerDisplayName,
  saveDisplayNamesToStorage,
  fillModeMenuNameInputs,
  fillDifficultyMenuNameInputs,
  collectNamesForStart,
  updateDuelNamesBar,
  updatePanelAndScoreLabels,
} from '../view/profile.js';
import {
  escapeHtml,
  logGameEvent,
  showGameToast,
  applyTheme,
  toggleTheme,
  openHistoryModal,
  closeHistoryModal,
  clearGameHistory,
} from '../view/historyTheme.js';
import {
  setModeMenuStep,
  showOnly as showOnlyScreen,
  syncPreGameTopBar,
  combatModalVisible,
  firstRollModalVisible,
  buildBoard as buildBoardView,
  cellEl,
  showZone,
  clearHL,
  msg,
  err,
} from '../view/ui.js';
import { createTurnTimerController } from './turnTimer.js';
import { createPlacementController } from './placement.js';
import { createCombatController } from './combat.js';

export { toggleTheme, openHistoryModal, closeHistoryModal, clearGameHistory };

/** Partie contre l’ordinateur (sinon 2 humains en local). */
function isVsCpu() {
  return gameStore.G.mode !== 'local2p';
}

function showOnly(id) {
  showOnlyScreen(id, syncPreGameTopBar);
}

const turnTimer = createTurnTimerController({
  isVsCpu,
  playerDisplayName,
  updateDuelNamesBar,
  logGameEvent,
  onAiTurn: () => aiDoOneTurn(),
  getCombatStep: () => gameStore.CS.step,
  resetSelectionUI: () => document.querySelectorAll('.unit-token').forEach((t) => t.classList.remove('selected-token')),
  updateScores: () => updateScores(),
});

const placement = createPlacementController({
  isVsCpu,
  playerDisplayName,
  updateBar: () => updateBar(),
  showZone,
  resetPauseUI: () => resetPauseUI(),
  hideTip,
  drawToken,
  refreshSide,
  logGameEvent,
  beginGamePhase: () => beginGamePhase(),
});

const combat = createCombatController({
  isVsCpu,
  playerDisplayName,
  logGameEvent,
  combatModalVisible,
  refreshPanels,
  doMove,
  killUnit,
  updateScores: () => updateScores(),
  checkVictory: () => checkVictory(),
  nextTurn: () => nextTurn(),
  endTurn: () => endTurn(),
});

/** Modale : modifier les noms pendant la partie (persiste LS + met à jour l’UI). */
export function openNameEditModal() {
  const G = gameStore.G;
  if (!G.displayNames) return;
  const i1 = $('editNameP1');
  const i2 = $('editNameP2');
  const l1 = $('editLabelP1');
  const l2 = $('editLabelP2');
  if (i1) i1.value = G.displayNames[1] || '';
  if (i2) i2.value = G.displayNames[2] || '';
  if (l1) l1.textContent = 'Joueur 1';
  if (l2) l2.textContent = G.mode === 'local2p' ? 'Joueur 2' : 'Ordinateur';
  const m = $('nameEditModal');
  if (m) { m.classList.remove('hidden'); m.classList.add('active'); }
}

export function closeNameEditModal() {
  const m = $('nameEditModal');
  if (m) { m.classList.add('hidden'); m.classList.remove('active'); }
}

export function applyNameEditFromModal() {
  const G = gameStore.G;
  const def2 = G.mode === 'local2p' ? 'Joueur 2' : 'Ordinateur';
  const n1 = ($('editNameP1')?.value || '').trim() || 'Joueur 1';
  const n2 = ($('editNameP2')?.value || '').trim() || def2;
  G.displayNames[1] = n1;
  G.displayNames[2] = n2;
  saveDisplayNamesToStorage(n1, n2);
  fillModeMenuNameInputs();
  fillDifficultyMenuNameInputs();
  updatePanelAndScoreLabels();
  updateBar();
  logGameEvent('✎', `Noms mis à jour : ${n1} vs ${n2}.`);
  closeNameEditModal();
}

export function togglePause() {
  turnTimer.togglePause();
}

function resetPauseUI() {
  turnTimer.resetPauseUI();
}

/** Badges bonus / piège sous « Capturées » dans les panneaux latéraux. */
function refreshActiveBonuses(p) {
  const G = gameStore.G;
  const box = $(`p${p}ActiveBonus`);
  if (!box) return;
  box.innerHTML = '';
  const alive = G.units[p].filter(u => !u.dead && u.placed && u.r !== null);
  let sum = 0;
  let any = false;
  alive.forEach(u => {
    const b = u.bonusBuff || 0;
    const t = u.trapPenalty || 0;
    if (!b && !t) return;
    any = true;
    sum += b - t;
    const net = b - t;
    const badge = mk('span', `bonus-pending-badge ${net >= 0 ? 'buff' : 'debuff'}`);
    const sign = net > 0 ? `+${net}` : `${net}`;
    badge.textContent = `${u.icon} ${sign}`;
    badge.title = `${u.name} — ${net > 0 ? `Bonus +${net}` : `Malus ${net}`} au prochain combat`;
    box.appendChild(badge);
  });
  if (!any) {
    const empty = mk('div', 'bonus-pending-empty');
    empty.textContent = 'Aucun';
    box.appendChild(empty);
    return;
  }
  const total = mk('div', 'bonus-pending-total');
  total.textContent = `Total : ${sum >= 0 ? '+' : ''}${sum}`;
  box.appendChild(total);
}


function resetFirstRollModal() {
  const G = gameStore.G;
  G.fpLocalV1 = null;
  $('fpDiceYou').textContent = '?';
  $('fpDiceCpu').textContent = '?';
  $('fpResult').textContent = '';
  $('fpRollBtn').style.display = 'inline-flex';
  $('fpRollBtn').disabled = false;
  const n1 = playerDisplayName(1);
  $('fpRollBtn').textContent = G.mode === 'local2p' ? `🎲 ${n1} — Lancer` : '🎲 Lancer les dés';
  $('fpContinueBtn').style.display = 'none';
}

export function goToModeMenu() {
  fillModeMenuNameInputs();
  setModeMenuStep('choice');
  showOnly('modeMenu');
}
export function backFromModeMenu() { showOnly('mainMenu'); }

/** Après « Joueur vs Ordinateur » : écran difficulté + saisie des noms. */
export function goToDifficultyMenu() {
  fillDifficultyMenuNameInputs();
  showOnly('difficultyMenu');
}

export function selectModeCpu() {
  goToDifficultyMenu();
}

/** Après « Joueur vs Joueur » : saisie des deux noms puis Commencer. */
export function selectModeTwoHuman() {
  fillModeMenuNameInputs();
  setModeMenuStep('names2p');
}

export function backToModeChoiceStep() {
  setModeMenuStep('choice');
}

export function backFromDifficulty() {
  goToModeMenu();
}
export function showDetails()  { showOnly('detailsModal'); }
export function closeDetails() { showOnly('mainMenu'); }
export function quitGame()     { location.reload(); }

export function backToMenu() {
  stopTimer();
  firstRollModalVisible(false);
  resetPauseUI();
  closeHistoryModal();
  $('gameUI').classList.add('hidden');
  showOnly('mainMenu');
}

/** Vs ordinateur — difficulté : easy | medium | hard */
export function startGameCpu(difficulty) {
  startGameCore('cpu', difficulty);
}

/** Deux humains — même écran, tours alternés. */
export function startGameTwoHuman() {
  startGameCore('local2p', 'medium');
}

function startGameCore(mode, difficulty) {
  const names = collectNamesForStart(mode);
  newGame(mode, difficulty, names);
  gameStore.actionHistory = [];
  if (mode === 'local2p') {
    logGameEvent('🎮', 'Nouvelle partie (Joueur vs Joueur, 2 humains).');
  } else {
    const diffLabel = difficulty === 'easy' ? 'Facile' : difficulty === 'hard' ? 'Difficile' : 'Moyen';
    logGameEvent('🎮', `Nouvelle partie (vs ordinateur, ${diffLabel}).`);
  }
  showOnly(null);
  $('gameUI').classList.remove('hidden');
  syncPreGameTopBar();
  updatePanelAndScoreLabels();
  buildBoard();
  refreshPanels();
  startPlacement();
}

function buildBoard() {
  buildBoardView(gameStore.G.grid, onCellClick);
}

export function refreshPanels() {
  refreshSide(1); refreshSide(2); refreshCaptured(1); refreshCaptured(2);
  refreshActiveBonuses(1); refreshActiveBonuses(2);
}

function refreshSide(p) {
  const G = gameStore.G;
  const box = $(`p${p}SideUnits`); box.innerHTML = '';
  G.units[p].forEach(u => {
    const chip = mk('div', `sidebar-unit p${p}-unit${u.placed ? ' placed' : ''}${u.dead ? ' dead' : ''}`);
    chip.dataset.uid = u.id;
    chip.innerHTML = `${u.icon}<span class="unit-label">${u.name.slice(0, 3)}</span>`;
    chip.addEventListener('click', e => {
      e.stopPropagation();
      if (gameStore.G.paused) return;
      if (!u.placed && !u.dead) { showTip(u, e.clientX, e.clientY); onSidebarClick(u); }
    });
    chip.addEventListener('mouseleave', hideTip);
    box.appendChild(chip);
  });
}

function refreshCaptured(p) {
  const G = gameStore.G;
  const box = $(`p${p}Captured`); box.innerHTML = '';
  G.captured[p].forEach(u => {
    const c = mk('div', 'captured-unit'); c.title = u.name; c.textContent = u.icon; box.appendChild(c);
  });
}

function showTip(u, x, y) {
  const t = $('unitTooltip');
  t.innerHTML = `<h4>${u.icon} ${u.name}</h4>
    <div class="tip-row"><span>Force</span><span>${u.strength}</span></div>
    <div class="tip-row"><span>Portée</span><span>${u.range} case(s)</span></div>`;
  t.style.left = (x + 14) + 'px'; t.style.top = (y - 8) + 'px'; t.classList.remove('hidden');
}
function hideTip() { $('unitTooltip').classList.add('hidden'); }


export function startPlacement() {
  placement.startPlacement();
}


function onSidebarClick(u) {
  placement.onSidebarClick(u);
}

function doPlace(unitId, r, c) {
  return placement.doPlace(unitId, r, c);
}

function handlePlacementClick(r, c) {
  placement.handlePlacementClick(r, c);
}

function beginGamePhase() {
  const G = gameStore.G;
  G.phase = 'first_roll';
  G.movedThisTurn = false;
  resetPauseUI();
  document.querySelectorAll('.cell').forEach(c => c.classList.remove('place-zone-p1', 'place-zone-p2'));
  stopTimer();
  updateBar(); updateScores();
  const hint = $('fpHint');
  const l1 = $('fpLabelP1');
  const l2 = $('fpLabelP2');
  const n1 = escapeHtml(playerDisplayName(1));
  const n2 = escapeHtml(playerDisplayName(2));
  if (G.mode === 'local2p') {
    if (hint) hint.innerHTML = `<strong>${n1}</strong> lance son dé, puis <strong>${n2}</strong>.<br>Le plus grand commence. Égalité : recommencez.`;
    if (l1) l1.textContent = playerDisplayName(1);
    if (l2) l2.textContent = playerDisplayName(2);
  } else {
    if (hint) hint.innerHTML = `<strong>${n1}</strong> lance, puis <strong>${n2}</strong> automatiquement.<br><strong>Le plus grand dé commence.</strong> Égalité : relancez.`;
    if (l1) l1.textContent = playerDisplayName(1);
    if (l2) l2.textContent = playerDisplayName(2);
  }
  msg('🎲 Lancez les dés pour savoir qui commence.');
  resetFirstRollModal();
  firstRollModalVisible(true);
}

function resolveFirstRollDice(v1, v2) {
  const G = gameStore.G;
  const res = $('fpResult');
  if (v1 === v2) {
    res.textContent = `Égalité (${v1}) — relancez les dés.`;
    $('fpRollBtn').disabled = false;
    $('fpRollBtn').textContent = G.mode === 'local2p' ? `🎲 ${playerDisplayName(1)} — Relancer` : '🎲 Relancer';
    G.fpLocalV1 = null;
    $('fpDiceYou').textContent = '?';
    $('fpDiceCpu').textContent = '?';
    return;
  }
  const N1 = playerDisplayName(1);
  const N2 = playerDisplayName(2);
  if (v1 > v2) {
    G.turn = 1;
    res.textContent = `${N1} : ${v1} — ${N2} : ${v2}. ${N1} commence la partie !`;
    logGameEvent('🎲', `Tirage au sort : ${N1} commence (${v1} vs ${v2}).`);
  } else {
    G.turn = 2;
    res.textContent = `${N2} : ${v2} — ${N1} : ${v1}. ${N2} commence la partie !`;
    logGameEvent('🎲', `Tirage au sort : ${N2} commence (${v2} vs ${v1}).`);
  }
  $('fpRollBtn').style.display = 'none';
  $('fpContinueBtn').style.display = 'inline-flex';
}

/** Bouton « Lancer les dés » dans la modale premier tour */
export function onFirstRollClick() {
  const G = gameStore.G;
  if (G.phase !== 'first_roll') return;
  const btn = $('fpRollBtn');
  if (btn.disabled) return;
  $('fpResult').textContent = '';

  /* Mode 2 humains : J1 lance puis J2 (deux clics). */
  if (G.mode === 'local2p') {
    if (G.fpLocalV1 == null) {
      btn.disabled = true;
      const v1 = rollD6();
      combat.animDice($('fpDiceYou'), v1, () => {
        G.fpLocalV1 = v1;
        $('fpResult').textContent = `${playerDisplayName(1)} : ${v1}. ${playerDisplayName(2)} : lancez votre dé.`;
        btn.textContent = `🎲 ${playerDisplayName(2)} — Lancer`;
        btn.disabled = false;
      });
    } else {
      btn.disabled = true;
      const v1 = G.fpLocalV1;
      const v2 = rollD6();
      combat.animDice($('fpDiceCpu'), v2, () => resolveFirstRollDice(v1, v2));
    }
    return;
  }

  btn.disabled = true;
  const v1 = rollD6();
  combat.animDice($('fpDiceYou'), v1, () => {
    const v2 = rollD6();
    setTimeout(() => {
      combat.animDice($('fpDiceCpu'), v2, () => resolveFirstRollDice(v1, v2));
    }, 350);
  });
}

/** Après tirage sans égalité — entre en phase jeu et démarre le timer / premier tour */
export function confirmFirstRollAndPlay() {
  const G = gameStore.G;
  if (G.phase !== 'first_roll') return;
  firstRollModalVisible(false);
  G.phase = 'game';
  logGameEvent('▶', 'Début des tours de jeu.');
  updateBar();
  updateScores();
  startTimer();
  if (G.turn === 1) {
    msg(`C'est au tour de ${playerDisplayName(1)} — cliquez une de vos unités.`);
  } else if (isVsCpu()) {
    msg(`C'est au tour de ${playerDisplayName(2)}…`);
    setTimeout(aiDoOneTurn, 700);
  } else {
    msg(`C'est au tour de ${playerDisplayName(2)} — cliquez une de vos unités.`);
  }
}

function nextTurn() { turnTimer.nextTurn(); }
function startTimer() { turnTimer.startTimer(); }
function resetTimer() { turnTimer.resetTimer(); }
function stopTimer() { turnTimer.stopTimer(); }
function renderTimer() { turnTimer.renderTimer(); }

/** Passe au joueur suivant (timer écoulé ou fin d’action). Plus de bouton manuel « Fin du tour ». */
export function endTurn() {
  turnTimer.endTurn();
}

function updateBar() {
  turnTimer.updateBar();
}

function onCellClick(r, c) {
  const G = gameStore.G;
  if (G.paused && G.phase === 'game') return;
  if (G.phase === 'placement') { handlePlacementClick(r, c); return; }
  if (G.phase === 'game')      { handleGameClick(r, c); return; }
}

function handleGameClick(r, c) {
  const G = gameStore.G;
  if (G.paused) return;
  if (G.turn === 2 && isVsCpu()) return;
  if (gameStore.CS.step !== 'idle') return;

  const tUnit = G.grid[r][c].unit;

  if (!G.sel) {
    if (tUnit && tUnit.player === G.turn) selectUnit(tUnit, r, c);
    return;
  }

  if (tUnit && tUnit.player === G.turn) { selectUnit(tUnit, r, c); return; }

  const u = findUnit(G, G.sel.unitId); if (!u) { G.sel = null; clearHL(); return; }
  const valid = validMoves(G.grid, u, G.sel.r, G.sel.c);
  const dest = valid.find(m => m.r === r && m.c === c);
  if (!dest) {
    clearHL(); document.querySelectorAll('.unit-token').forEach(t => t.classList.remove('selected-token'));
    G.sel = null; msg('Sélection annulée.'); return;
  }
  if (dest.type === 'attack') openCombat(u, G.sel.r, G.sel.c, r, c);
  else doMove(u, G.sel.r, G.sel.c, r, c);
}

function selectUnit(u, r, c) {
  const G = gameStore.G;
  if (G.paused) return;
  if (G.movedThisTurn) { err(`${playerDisplayName(G.turn)} a déjà agi ce tour !`); return; }
  hideTip(); clearHL();
  document.querySelectorAll('.unit-token').forEach(t => t.classList.remove('selected-token'));
  document.querySelector(`.unit-token[data-uid="${u.id}"]`)?.classList.add('selected-token');
  G.sel = { unitId:u.id, r, c };
  highlightMoves(u, r, c);
  msg(`${u.icon} ${u.name} sélectionné.`);
}

function highlightMoves(u, r, c) {
  const G = gameStore.G;
  clearHL();
  validMoves(G.grid, u, r, c).forEach(m => {
    const e = cellEl(m.r, m.c); if (e) e.classList.add(m.type === 'attack' ? 'hl-attack' : 'hl-move');
  });
}


function doMove(u, fr, fc, tr, tc) {
  const G = gameStore.G;
  G.grid[fr][fc].unit = null;
  const oc = cellEl(fr, fc); if (oc) { const t = oc.querySelector('.unit-token'); if (t) t.remove(); }
  u.r = tr; u.c = tc;
  G.grid[tr][tc].unit = u; G.grid[tr][tc].owner = u.player;
  const sp = G.grid[tr][tc].special;
  if (sp === 'bonus') {
    u.bonusBuff = 2;
    if (u.player === 1 || G.mode === 'local2p') {
      showGameToast(`🎉 Félicitations, ${playerDisplayName(u.player)} ! Bonus obtenu : +2 force au prochain combat !`, 'toast-success');
      logGameEvent('⭐', `${playerDisplayName(u.player)} active un bonus : +2 au prochain combat.`);
    } else {
      msg(`${playerDisplayName(2)} récupère un bonus (+2 prochain combat).`);
      logGameEvent('⭐', `${playerDisplayName(2)} : bonus +2 au prochain combat.`);
    }
  }
  if (sp === 'trap') {
    u.trapPenalty = 1;
    if (u.player === 1 || G.mode === 'local2p') {
      showGameToast(`💀 Malheureusement, ${playerDisplayName(u.player)} ! Piège activé : -1 force au prochain combat !`, 'toast-warn');
      logGameEvent('💀', `${playerDisplayName(u.player)} déclenche un piège : −1 au prochain combat.`);
    } else {
      msg(`${playerDisplayName(2)} marche sur un piège (−1 prochain combat).`);
      logGameEvent('💀', `${playerDisplayName(2)} : piège −1 au prochain combat.`);
    }
  }
  drawToken(tr, tc); updateOwnership(tr, tc);
  clearHL(); document.querySelectorAll('.unit-token').forEach(t => t.classList.remove('selected-token'));
  G.sel = null; G.movedThisTurn = true;
  logGameEvent('🚶', `Déplacement : ${u.icon} ${u.name} (${playerDisplayName(u.player)}).`);
  refreshPanels();
  updateScores(); checkVictory();
  if (G.phase === 'game') {
    if (G.mode === 'local2p') nextTurn();
    else if (G.turn === 1) nextTurn();
  }
}

function updateOwnership(r, c) {
  const G = gameStore.G;
  const e = cellEl(r, c); if (!e) return;
  e.classList.remove('owned-p1', 'owned-p2');
  const o = G.grid[r][c].owner; if (o === 1) e.classList.add('owned-p1'); if (o === 2) e.classList.add('owned-p2');
  e.classList.add('cell-captured'); setTimeout(() => e.classList.remove('cell-captured'), 400);
}

function drawToken(r, c) {
  const G = gameStore.G;
  const cel = cellEl(r, c); if (!cel) return;
  const old = cel.querySelector('.unit-token'); if (old) old.remove();
  const u = G.grid[r][c].unit; if (!u) return;
  const tok = mk('div', `unit-token p${u.player}-token`);
  tok.dataset.uid = u.id; tok.textContent = u.icon;
  tok.addEventListener('click', e => {
    e.stopPropagation();
    if (G.paused) return;
    if (G.phase === 'game' && gameStore.CS.step === 'idle') {
      if (u.player === G.turn) selectUnit(u, u.r, u.c);
      else if (G.sel) handleGameClick(u.r, u.c);
    }
  });
  tok.addEventListener('mousemove', e => showTip(u, e.clientX, e.clientY));
  tok.addEventListener('mouseleave', hideTip);
  cel.appendChild(tok);
  cel.classList.add('unit-moved'); setTimeout(() => cel.classList.remove('unit-moved'), 350);
}

function openCombat(attUnit, fr, fc, tr, tc) {
  combat.openCombat(attUnit, fr, fc, tr, tc);
}

export function onAtkRollClick() {
  combat.onAtkRollClick();
}

export function onDefRollClick() {
  combat.onDefRollClick();
}

export function closeCombatModal() {
  combat.closeCombatModal();
}

function killUnit(u, capturedBy) {
  const G = gameStore.G;
  u.dead = true;
  if (u.r !== null) {
    G.grid[u.r][u.c].unit = null;
    const c = cellEl(u.r, u.c); if (c) { const t = c.querySelector('.unit-token'); if (t) t.remove(); }
    u.r = null; u.c = null;
  }
  G.captured[capturedBy].push(u);
  refreshSide(u.player); refreshCaptured(capturedBy);
}

function updateScores() {
  const G = gameStore.G;
  const { p1, p2 } = countTerritory(G.grid);
  $('p1Score').textContent = p1; $('p2Score').textContent = p2;
  return { p1, p2 };
}

function checkVictory() {
  const G = gameStore.G;
  if (G.phase !== 'game') return;
  const { p1, p2 } = updateScores();
  const a1 = G.units[1].filter(u => !u.dead).length, a2 = G.units[2].filter(u => !u.dead).length;
  const n1 = playerDisplayName(1);
  const n2 = playerDisplayName(2);
  let w = 0, reason = '';
  if (a1 === 0) {
    w = 2;
    reason = `${n1} n’a plus d’unités.`;
  } else if (a2 === 0) {
    w = 1;
    reason = `${n2} n’a plus d’unités.`;
  } else if (p1 >= WIN_CASES) {
    w = 1;
    reason = `${n1} contrôle ${p1} cases (${WIN_CASES} pour gagner).`;
  } else if (p2 >= WIN_CASES) {
    w = 2;
    reason = `${n2} contrôle ${p2} cases (${WIN_CASES} pour gagner).`;
  }
  if (w) {
    stopTimer(); G.phase = 'over';
    resetPauseUI();
    const winnerName = w === 1 ? n1 : n2;
    logGameEvent('🏁', `Partie terminée — ${winnerName} gagne.`);
    $('victoryText').textContent = `🏆 ${winnerName} a gagné !`;
    $('victoryReason').textContent = reason;
    setTimeout(() => { combatModalVisible(false); showOnly('victoryScreen'); }, 600);
  }
}

export function restartGame() {
  stopTimer(); gameStore.CS = { step:'idle' }; combatModalVisible(false);
  firstRollModalVisible(false);
  resetPauseUI();
  closeHistoryModal();
  $('gameUI').classList.add('hidden');
  goToModeMenu();
}

/** Point d’entrée après chargement du DOM. */
export function boot() {
  try {
    applyTheme(localStorage.getItem('conquete-theme') === 'light' ? 'light' : 'dark');
  } catch (_) {
    applyTheme('dark');
  }
  showOnly('mainMenu');
}

function aiDoOneTurn() {
  const G = gameStore.G;
  if (G.paused) return;
  if (G.phase !== 'game' || G.turn !== 2) return;

  const myUnits = G.units[2].filter(u => !u.dead && u.placed && u.r !== null);
  if (!myUnits.length) { endTurn(); return; }

  const enemies = G.units[1].filter(u => !u.dead && u.r !== null);
  let bestAction = chooseBestAiAction(G, myUnits, enemies);

  const diff = G.difficulty || 'medium';
  if (diff === 'easy' && Math.random() < 0.48) {
    const rnd = randomLegalAiAction(G, myUnits);
    if (rnd) bestAction = rnd;
  }

  if (!bestAction) { endTurn(); return; }

  const { u, m } = bestAction;

  if (m.type === 'attack') {
    openCombat(u, u.r, u.c, m.r, m.c);
  } else {
    doMove(u, u.r, u.c, m.r, m.c);
    setTimeout(endTurn, 500);
  }
}
