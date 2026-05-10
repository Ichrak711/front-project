import { LS_NAME_P1, LS_NAME_P2 } from '../model/constants.js';
import { gameStore } from '../model/state.js';
import { $ } from './dom.js';

export function playerDisplayName(p) {
  const G = gameStore.G;
  const key = p === 1 ? 1 : 2;
  const n = G.displayNames && G.displayNames[key];
  if (n != null && String(n).trim()) return String(n).trim();
  if (p === 1) return 'Joueur 1';
  return G.mode === 'local2p' ? 'Joueur 2' : 'Ordinateur';
}

function shortenDisplayName(str, max = 10) {
  const t = String(str).trim();
  if (t.length <= max) return t;
  return t.slice(0, Math.max(1, max - 1)) + '…';
}

function readStoredName(slot) {
  try {
    const k = slot === 1 ? LS_NAME_P1 : LS_NAME_P2;
    const v = localStorage.getItem(k);
    return v != null ? v : '';
  } catch (_) {
    return '';
  }
}

export function saveDisplayNamesToStorage(n1, n2) {
  try {
    localStorage.setItem(LS_NAME_P1, n1);
    localStorage.setItem(LS_NAME_P2, n2);
  } catch (_) {}
}

export function fillModeMenuNameInputs() {
  const n1 = readStoredName(1).trim() || 'Joueur 1';
  const n2 = readStoredName(2).trim() || 'Joueur 2';
  const el1 = $('modeNameP1');
  const el2 = $('modeNameP2');
  if (el1) el1.value = n1;
  if (el2) el2.value = n2;
}

export function fillDifficultyMenuNameInputs() {
  const n1 = readStoredName(1).trim() || 'Joueur 1';
  let n2 = readStoredName(2).trim() || 'Ordinateur';
  if (n2 === 'Joueur 2') n2 = 'Ordinateur';
  const el1 = $('diffNameP1');
  const el2 = $('diffNameP2');
  if (el1) el1.value = n1;
  if (el2) el2.value = n2;
}

export function collectNamesForStart(mode) {
  let p1;
  let p2;
  if (mode === 'cpu') {
    p1 = ($('diffNameP1')?.value || '').trim() || 'Joueur 1';
    p2 = ($('diffNameP2')?.value || '').trim() || 'Ordinateur';
  } else {
    p1 = ($('modeNameP1')?.value || '').trim() || 'Joueur 1';
    p2 = ($('modeNameP2')?.value || '').trim() || 'Joueur 2';
  }
  saveDisplayNamesToStorage(p1, p2);
  return { 1: p1, 2: p2 };
}

export function updateDuelNamesBar() {
  const el = $('duelNamesBar');
  if (!el) return;
  el.textContent = `${playerDisplayName(1)} vs ${playerDisplayName(2)}`;
}

export function updatePanelAndScoreLabels() {
  const n1 = playerDisplayName(1);
  const n2 = playerDisplayName(2);
  const t1 = $('p1PanelTitle');
  const t2 = $('p2PanelTitle');
  if (t1) t1.textContent = n1;
  if (t2) t2.textContent = n2;
  const s1 = $('p1ScoreLabel');
  const s2 = $('p2ScoreLabel');
  if (s1) s1.textContent = shortenDisplayName(n1, 10);
  if (s2) s2.textContent = shortenDisplayName(n2, 10);
  updateDuelNamesBar();
}
