import { ROWS, COLS, SPECIALS, UNIT_DEFS, TURN_SECONDS } from './constants.js';

/**
 * Conteneur unique pour l’état mutable — on peut faire gameStore.G = … depuis n’importe quel module
 * sans casser les règles ES modules sur les exports `let`.
 */
export const gameStore = {
  G: {},
  CS: { step:'idle' },
  /** Journal d’événements pour la modale Historique (réinitialisé à chaque nouvelle partie). */
  actionHistory: [],
};

function makeUnits(player) {
  const list = [];
  let id = player * 100;
  const add = (type, n) => {
    const d = UNIT_DEFS[type];
    for (let i = 0; i < n; i++) {
      list.push({
        id:id++, player, type,
        name:d.name, icon:d.icon, strength:d.strength, range:d.range,
        placed:false, dead:false, bonusBuff:0, trapPenalty:0, r:null, c:null
      });
    }
  };
  add('soldier', 3); add('cavalier', 1); add('tank', 1);
  return list;
}

/**
 * @param {'cpu'|'local2p'} mode — cpu = vs IA, local2p = 2 humains sur la même machine
 * @param {string} [difficulty] — ignoré en local2p
 */
/**
 * @param {{ 1?: string, 2?: string }} [displayNames] — noms affichés (sinon défauts selon le mode)
 */
export function newGame(mode, difficulty, displayNames) {
  const m = mode === 'local2p' ? 'local2p' : 'cpu';
  const d1 = (displayNames && displayNames[1] && String(displayNames[1]).trim()) || 'Joueur 1';
  const d2Raw = displayNames && displayNames[2] != null ? String(displayNames[2]).trim() : '';
  const d2 = d2Raw || (m === 'local2p' ? 'Joueur 2' : 'Ordinateur');
  gameStore.G = {
    mode: m,
    difficulty: difficulty || 'medium',
    /** Noms affichés partout (UI, historique, combats). */
    displayNames: { 1: d1, 2: d2 },
    /** En mode 2 joueurs : valeur du 1er dé du tirage au sort (null = pas encore lancé). */
    fpLocalV1: null,
    phase: 'placement',
    turn: 1,
    placingPlayer: 1,
    placed: { 1:0, 2:0 },
    sel: null,
    movedThisTurn: false,
    /** Quand true : timer arrêté, pas d’entrées clavier / IA (voir togglePause). */
    paused: false,
    timer: TURN_SECONDS,
    timerID: null,
    grid: Array.from({ length:ROWS }, (_, r) =>
      Array.from({ length:COLS }, (_, c) => ({
        owner: 0, unit: null,
        special: (SPECIALS.find(s => s.r === r && s.c === c) || { t:null }).t,
      }))
    ),
    units: { 1: makeUnits(1), 2: makeUnits(2) },
    captured: { 1:[], 2:[] },
  };
  gameStore.CS = { step:'idle' };
}
