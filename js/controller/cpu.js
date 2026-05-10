import { validMoves } from '../model/rules.js';

/** Coup légal pris au hasard (difficulté facile). */
export function randomLegalAiAction(gameState, myUnits) {
  const pool = [];
  myUnits.forEach(u => {
    validMoves(gameState.grid, u, u.r, u.c).forEach(m => pool.push({ u, m }));
  });
  if (!pool.length) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Heuristique fixe : pas de minimax, priorités simples (difficulté moyenne/difficile). */
export function chooseBestAiAction(gameState, myUnits, enemies) {
  let bestAction = null, bestScore = -Infinity;
  const diff = gameState.difficulty || 'medium';
  const atkBase = diff === 'hard' ? 1200 : 1000;
  const proxBoost = diff === 'hard' ? 1.35 : 1;
  const rndMag = diff === 'easy' ? 1.2 : 0.5;

  myUnits.forEach(u => {
    const moves = validMoves(gameState.grid, u, u.r, u.c);
    const attacks = moves.filter(m => m.type === 'attack');
    attacks.forEach(m => {
      const target = gameState.grid[m.r][m.c].unit;
      let score = atkBase + (target ? target.strength : 0);
      if (diff === 'hard' && u.type === 'tank') score += 15;
      score += Math.random() * rndMag;
      if (score > bestScore) { bestScore = score; bestAction = { u, m }; }
    });
    if (!attacks.length) {
      moves.filter(m => m.type === 'move').forEach(m => {
        let score = 0;
        const cell = gameState.grid[m.r][m.c];
        if (cell.owner === 1) score += 6;
        if (cell.special === 'bonus') score += 3;
        if (cell.special === 'trap')  score -= 2;
        if (enemies.length) {
          const d = Math.min(...enemies.map(e => Math.abs(e.r - m.r) + Math.abs(e.c - m.c)));
          score += (10 - d) * 1.5 * proxBoost;
        }
        score += (7 - m.r) * 0.8;
        score += Math.random() * rndMag;
        if (score > bestScore) { bestScore = score; bestAction = { u, m }; }
      });
    }
  });
  return bestAction;
}
