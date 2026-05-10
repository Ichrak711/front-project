import { COLS } from '../model/constants.js';
import { gameStore } from '../model/state.js';
import { findUnit, shuffle } from '../model/rules.js';
import { msg, err } from '../view/ui.js';

export function createPlacementController(deps) {
  const {
    isVsCpu,
    playerDisplayName,
    updateBar,
    showZone,
    resetPauseUI,
    hideTip,
    drawToken,
    refreshSide,
    logGameEvent,
    beginGamePhase,
  } = deps;

  function doPlace(unitId, r, c) {
    const G = gameStore.G;
    const u = findUnit(G, unitId);
    if (!u || G.grid[r][c].unit) return false;
    u.placed = true;
    u.r = r;
    u.c = c;
    G.grid[r][c].unit = u;
    G.grid[r][c].owner = u.player;
    G.placed[u.player]++;
    drawToken(r, c);
    refreshSide(u.player);
    return true;
  }

  function aiAutoPlace() {
    const G = gameStore.G;
    const pending = G.units[2].filter((u) => !u.placed);
    const free = [];
    [6, 7].forEach((r) => {
      for (let c = 0; c < COLS; c++) {
        if (!G.grid[r][c].unit) free.push({ r, c });
      }
    });
    if ((G.difficulty || 'medium') === 'hard') {
      free.sort((a, b) => {
        const rank = (p) => {
          const sp = G.grid[p.r][p.c].special;
          let s = (7 - p.r) * 2;
          if (sp === 'bonus') s += 12;
          if (sp === 'trap') s -= 10;
          return s;
        };
        return rank(b) - rank(a);
      });
    } else {
      shuffle(free);
    }
    let i = 0;
    function next() {
      if (i >= pending.length || i >= free.length) {
        refreshSide(2);
        if (G.placed[1] === G.units[1].length && G.placed[2] === G.units[2].length) {
          setTimeout(beginGamePhase, 400);
        }
        return;
      }
      const uAi = pending[i];
      doPlace(uAi.id, free[i].r, free[i].c);
      logGameEvent('📍', `Placement : ${uAi.icon} ${uAi.name} (${playerDisplayName(2)}).`);
      i++;
      setTimeout(next, 300);
    }
    next();
  }

  function afterDonePlacing() {
    const G = gameStore.G;
    if (G.placed[1] === G.units[1].length && G.placed[2] === G.units[2].length) {
      beginGamePhase();
      return;
    }
    G.placingPlayer = 2;
    G.turn = 2;
    updateBar();
    showZone(2);
    if (G.mode === 'local2p') {
      msg(`${playerDisplayName(2)} : choisissez une unité à droite, puis une case rouge.`);
    } else {
      msg("🤖 L'ordinateur place ses unités…");
      setTimeout(aiAutoPlace, 300);
    }
  }

  function handlePlacementClick(r, c) {
    const G = gameStore.G;
    if (G.placingPlayer === 2 && isVsCpu()) return;
    if (!G.sel || G.sel.source !== 'sidebar') {
      err("Sélectionnez d'abord une unité dans le panneau.");
      return;
    }
    const p = G.placingPlayer;
    const allowed = p === 1 ? [0, 1] : [6, 7];
    if (!allowed.includes(r)) {
      err(`Joueur ${p} doit placer dans les ${p === 1 ? '2 premières' : '2 dernières'} lignes !`);
      return;
    }
    if (G.grid[r][c].unit) {
      err('Case déjà occupée !');
      return;
    }

    const uid = G.sel.unitId;
    const uPl = findUnit(G, uid);
    doPlace(uid, r, c);
    if (uPl) logGameEvent('📍', `Placement : ${uPl.icon} ${uPl.name} (${playerDisplayName(p)}).`);
    G.sel = null;
    document.querySelectorAll('.sidebar-unit').forEach((e) => e.classList.remove('selected-sidebar'));
    hideTip();

    const total = G.units[p].length;
    if (G.placed[p] === total) afterDonePlacing();
    else msg(`${playerDisplayName(p)} : encore ${total - G.placed[p]} unité(s) à placer.`);
  }

  function onSidebarClick(u) {
    const G = gameStore.G;
    if (G.paused) return;
    if (G.phase !== 'placement') return;
    if (u.player === 2 && isVsCpu()) return;
    if (u.player !== G.placingPlayer) {
      err(
        G.mode === 'local2p'
          ? `C'est au ${playerDisplayName(G.placingPlayer)} de placer.`
          : `C'est au Joueur ${G.placingPlayer} de placer.`,
      );
      return;
    }
    document.querySelectorAll('.sidebar-unit').forEach((e) => e.classList.remove('selected-sidebar'));
    G.sel = { source: 'sidebar', unitId: u.id };
    document.querySelector(`.sidebar-unit[data-uid="${u.id}"]`)?.classList.add('selected-sidebar');
    msg(`${u.icon} ${u.name} sélectionné — cliquez une case colorée.`);
  }

  function startPlacement() {
    const G = gameStore.G;
    G.phase = 'placement';
    G.placingPlayer = 1;
    G.turn = 1;
    resetPauseUI();
    updateBar();
    showZone(1);
    msg(`${playerDisplayName(1)} : choisissez une unité à gauche, puis une case bleue.`);
  }

  return {
    startPlacement,
    onSidebarClick,
    handlePlacementClick,
    doPlace,
  };
}
