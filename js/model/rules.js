import { ROWS, COLS } from './constants.js';

/**
 * Règles de mouvement / portée — ne dépend que de la grille passée en argument (testable).
 */
export function validMoves(grid, u, r, c) {
  const out = [];
  [[-1,0],[1,0],[0,-1],[0,1]].forEach(([dr, dc]) => {
    for (let s = 1; s <= u.range; s++) {
      const nr = r + dr * s, nc = c + dc * s;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) break;
      const cell = grid[nr][nc];
      if (cell.unit) {
        if (cell.unit.player !== u.player) out.push({ r:nr, c:nc, type:'attack' });
        break;
      }
      out.push({ r:nr, c:nc, type:'move' });
    }
  });
  return out;
}

export function findUnit(gameState, id) {
  for (const p of [1, 2]) {
    for (const u of gameState.units[p]) {
      if (u.id === id) return u;
    }
  }
  return null;
}

export function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function rollD6() {
  return Math.floor(Math.random() * 6) + 1;
}

/** Compte les cases contrôlées sans toucher au DOM. */
export function countTerritory(grid) {
  let p1 = 0, p2 = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c].owner === 1) p1++;
      else if (grid[r][c].owner === 2) p2++;
    }
  }
  return { p1, p2 };
}
