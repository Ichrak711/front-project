import { COLS } from '../model/constants.js';
import { $, mk } from './dom.js';
import { UI_CLASSES, UI_SCREENS } from './designSystem.js';

export function setModeMenuStep(step) {
  const choice = $('modeMenuStepChoice');
  const names2p = $('modeMenuStepNames2p');
  if (!choice || !names2p) return;
  choice.hidden = step !== 'choice';
  names2p.hidden = step !== 'names2p';
}

export function showOnly(id, onVisibilityChanged) {
  UI_SCREENS.forEach((oid) => {
    const e = $(oid);
    if (!e) return;
    e.classList.add(UI_CLASSES.hidden);
    e.classList.remove(UI_CLASSES.active);
  });
  if (id) {
    $(id).classList.remove(UI_CLASSES.hidden);
    $(id).classList.add(UI_CLASSES.active);
  }
  if (onVisibilityChanged) onVisibilityChanged();
}

export function syncPreGameTopBar() {
  const bar = $('preGameTopBar');
  const gameEl = $('gameUI');
  if (!bar || !gameEl) return;
  const gameHidden = gameEl.classList.contains(UI_CLASSES.hidden);
  const vic = $('victoryScreen');
  const victoryOn = vic && !vic.classList.contains(UI_CLASSES.hidden);
  const show = gameHidden || victoryOn;
  if (show) bar.classList.remove(UI_CLASSES.hidden);
  else bar.classList.add(UI_CLASSES.hidden);
  document.body.classList.toggle('has-pre-game-top-bar', show);
}

export function combatModalVisible(v) {
  const m = $('combatModal');
  if (v) {
    m.classList.remove(UI_CLASSES.hidden);
    m.classList.add(UI_CLASSES.active);
  } else {
    m.classList.add(UI_CLASSES.hidden);
    m.classList.remove(UI_CLASSES.active);
  }
}

export function firstRollModalVisible(v) {
  const m = $('firstRollModal');
  if (v) {
    m.classList.remove(UI_CLASSES.hidden);
    m.classList.add(UI_CLASSES.active);
  } else {
    m.classList.add(UI_CLASSES.hidden);
    m.classList.remove(UI_CLASSES.active);
  }
}

export function buildBoard(grid, onCellClick) {
  const board = $('board');
  board.innerHTML = '';
  grid.forEach((row, r) => {
    row.forEach((cell, c) => {
      const div = mk('div', `cell ${(r + c) % 2 === 0 ? 'light' : 'dark'}`);
      div.dataset.r = r;
      div.dataset.c = c;
      div.appendChild(mk('div', 'corner-flag'));
      if (cell.special === 'bonus') div.classList.add('bonus-cell');
      if (cell.special === 'trap') div.classList.add('trap-cell');
      div.addEventListener('click', () => onCellClick(r, c));
      board.appendChild(div);
    });
  });
}

export function cellEl(r, c) {
  return document.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
}

export function showZone(p) {
  document
    .querySelectorAll('.cell')
    .forEach((c) => c.classList.remove(UI_CLASSES.placeZoneP1, UI_CLASSES.placeZoneP2));
  const rows = p === 1 ? [0, 1] : [6, 7];
  rows.forEach((r) => {
    for (let c = 0; c < COLS; c++) {
      const e = cellEl(r, c);
      if (e) e.classList.add(p === 1 ? UI_CLASSES.placeZoneP1 : UI_CLASSES.placeZoneP2);
    }
  });
}

export function clearHL() {
  document
    .querySelectorAll('.cell')
    .forEach((e) => e.classList.remove(UI_CLASSES.highlightMove, UI_CLASSES.highlightAttack));
}

export function msg(txt) {
  $('actionMsg').textContent = txt;
}

export function err(txt) {
  const t = $('errorToast');
  t.textContent = txt;
  t.classList.remove(UI_CLASSES.hidden);
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.add(UI_CLASSES.hidden), 3000);
}
