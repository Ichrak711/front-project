/**
 * Données immuables du jeu — faciles à tester et à faire évoluer (carte, unités).
 */
export const ROWS = 8;
export const COLS = 8;
export const TURN_SECONDS = 40;
export const CIRC = 113;
export const WIN_CASES = 33;

export const UNIT_DEFS = {
  soldier:  { icon:'🪖', name:'Soldat',   strength:3, range:1 },
  cavalier: { icon:'🐴', name:'Cavalier', strength:2, range:2 },
  tank:     { icon:'🛡️', name:'Tank',     strength:5, range:1 },
};

export const DICE_FACES = ['⚀','⚁','⚂','⚃','⚄','⚅'];

/** Clés localStorage pour les noms affichés (joueur 1 / joueur 2 ou CPU). */
export const LS_NAME_P1 = 'conquete-name-p1';
export const LS_NAME_P2 = 'conquete-name-p2';

export const SPECIALS = [
  { r:2, c:2, t:'bonus' }, { r:2, c:5, t:'bonus' },
  { r:5, c:2, t:'bonus' }, { r:5, c:5, t:'bonus' },
  { r:3, c:3, t:'trap' },  { r:4, c:4, t:'trap' },
  { r:1, c:6, t:'trap' },  { r:6, c:1, t:'trap' },
];
