import { DICE_FACES } from '../model/constants.js';
import { gameStore } from '../model/state.js';
import { rollD6 } from '../model/rules.js';
import { $ } from '../view/dom.js';
import { msg, clearHL } from '../view/ui.js';

export function createCombatController(deps) {
  const {
    isVsCpu,
    playerDisplayName,
    logGameEvent,
    combatModalVisible,
    refreshPanels,
    doMove,
    killUnit,
    updateScores,
    checkVictory,
    nextTurn,
    endTurn,
  } = deps;

  function animDice(domEl, finalVal, callback) {
    let ticks = 0;
    domEl.classList.add('rolling');
    const iv = setInterval(() => {
      domEl.textContent = DICE_FACES[Math.floor(Math.random() * 6)];
      ticks++;
      if (ticks >= 10) {
        clearInterval(iv);
        domEl.classList.remove('rolling');
        domEl.textContent = DICE_FACES[finalVal - 1];
        if (callback) setTimeout(callback, 200);
      }
    }, 60);
  }

  function animTopDice(val) {
    const d = $('diceEl');
    d.classList.add('rolling');
    $('diceFace').textContent = DICE_FACES[val - 1];
    setTimeout(() => d.classList.remove('rolling'), 600);
  }

  function showCombatResult() {
    const CS = gameStore.CS;
    const atkTotal = CS.atkDie + CS.attUnit.strength + CS.aBonus - CS.aMalus;
    const defTotal = CS.defDie + CS.defUnit.strength + CS.dBonus - CS.dMalus;
    const atkName = $('atkLabel').textContent;
    const defName = $('defLabel').textContent;
    const rEl = $('combatResult');
    if (atkTotal > defTotal) {
      rEl.textContent = `⚔️ ${atkName} gagne ! (${atkTotal} > ${defTotal})`;
      rEl.classList.add('win');
    } else if (defTotal > atkTotal) {
      rEl.textContent = `🛡️ ${defName} gagne ! (${defTotal} > ${atkTotal})`;
      rEl.classList.add('lose');
    } else {
      rEl.textContent = '🤝 Égalité — personne ne bouge.';
      rEl.classList.add('tie');
    }
    $('closeCombatBtn').style.display = 'inline-flex';
    msg('Regardez le résultat puis cliquez "Fermer" pour continuer.');
  }

  function combatRollDef(auto) {
    const CS = gameStore.CS;
    if (CS.step !== 'def_roll') return;
    if (!auto && CS.isDefAI) return;

    const val = rollD6();
    CS.defDie = val;
    CS.step = 'result';

    animDice($('defDiceAnim'), val, () => {
      $('defRollBtn').disabled = true;
      $('defRoll').textContent = `🎲 ${val} + 🛡️${CS.defUnit.strength}${CS.dBonus ? ` +⭐${CS.dBonus}` : ''}${CS.dMalus ? ` −💀${CS.dMalus}` : ''} = ${val + CS.defUnit.strength + CS.dBonus - CS.dMalus}`;
      showCombatResult();
    });
  }

  function combatRollAtk(auto) {
    const CS = gameStore.CS;
    if (CS.step !== 'atk_roll') return;
    if (!auto && CS.isAtkAI) return;

    const val = rollD6();
    CS.atkDie = val;
    CS.step = 'def_roll';

    animDice($('atkDiceAnim'), val, () => {
      $('atkRollBtn').disabled = true;
      $('atkRoll').textContent = `🎲 ${val} + ⚔️${CS.attUnit.strength}${CS.aBonus ? ` +⭐${CS.aBonus}` : ''}${CS.aMalus ? ` −💀${CS.aMalus}` : ''} = ${val + CS.attUnit.strength + CS.aBonus - CS.aMalus}`;
      animTopDice(val);

      if (CS.isDefAI) {
        setTimeout(() => combatRollDef(true), 900);
      } else {
        $('defRollBtn').disabled = false;
        msg(`🛡️ ${$('defLabel').textContent} : lancez votre dé.`);
      }
    });
  }

  function openCombat(attUnit, fr, fc, tr, tc) {
    const G = gameStore.G;
    const defUnit = G.grid[tr][tc].unit;
    if (!defUnit) return;
    const isAtkAI = isVsCpu() && attUnit.player === 2;
    const isDefAI = isVsCpu() && defUnit.player === 2;

    gameStore.CS = {
      step: 'atk_roll',
      attUnit,
      defUnit,
      fr,
      fc,
      tr,
      tc,
      isAtkAI,
      isDefAI,
      atkDie: null,
      defDie: null,
      aBonus: attUnit.bonusBuff || 0,
      aMalus: attUnit.trapPenalty || 0,
      dBonus: defUnit.bonusBuff || 0,
      dMalus: defUnit.trapPenalty || 0,
    };
    attUnit.bonusBuff = 0;
    attUnit.trapPenalty = 0;
    defUnit.bonusBuff = 0;
    defUnit.trapPenalty = 0;
    refreshPanels();

    const atkName = playerDisplayName(attUnit.player);
    const defName = playerDisplayName(defUnit.player);
    logGameEvent('⚔️', `Attaque : ${atkName} (${attUnit.icon}) → ${defName} (${defUnit.icon}).`);
    $('atkLabel').textContent = atkName;
    $('defLabel').textContent = defName;
    $('atkIcon').textContent = attUnit.icon;
    $('defIcon').textContent = defUnit.icon;
    $('atkDiceAnim').textContent = '?';
    $('defDiceAnim').textContent = '?';
    $('atkRoll').textContent = '';
    $('defRoll').textContent = '';
    $('combatResult').textContent = '';
    $('combatResult').className = 'combat-result';
    $('closeCombatBtn').style.display = 'none';

    $('atkRollBtn').textContent = `🎲 ${atkName} — Lancer`;
    $('atkRollBtn').style.display = isAtkAI ? 'none' : 'inline-flex';
    $('atkRollBtn').disabled = false;

    $('defRollBtn').textContent = `🎲 ${defName} — Lancer`;
    $('defRollBtn').style.display = isDefAI ? 'none' : 'inline-flex';
    $('defRollBtn').disabled = true;

    combatModalVisible(true);

    if (isAtkAI) setTimeout(() => combatRollAtk(true), 900);
    else msg(`⚔️ Combat ! ${atkName} : lancez votre dé.`);
  }

  function onAtkRollClick() {
    const CS = gameStore.CS;
    if (CS.step === 'atk_roll' && !CS.isAtkAI) combatRollAtk(false);
  }

  function onDefRollClick() {
    const CS = gameStore.CS;
    if (CS.step === 'def_roll' && !CS.isDefAI) combatRollDef(false);
  }

  function closeCombatModal() {
    const G = gameStore.G;
    const CS = gameStore.CS;
    if (CS.step !== 'result') return;
    const { attUnit, defUnit, fr, fc, tr, tc, atkDie, defDie, aBonus, aMalus, dBonus, dMalus } = CS;
    gameStore.CS = { step: 'idle' };
    combatModalVisible(false);

    const atkTotal = atkDie + attUnit.strength + aBonus - aMalus;
    const defTotal = defDie + defUnit.strength + dBonus - dMalus;
    const atkLabel = playerDisplayName(attUnit.player);
    const defLabel = playerDisplayName(defUnit.player);

    if (atkTotal > defTotal) {
      logGameEvent('🏆', `Combat gagné par ${atkLabel} (${atkTotal} vs ${defTotal}) — ${defUnit.icon} capturé.`);
      killUnit(defUnit, attUnit.player);
      doMove(attUnit, fr, fc, tr, tc);
      if (G.phase === 'game' && isVsCpu() && G.turn === 2 && G.movedThisTurn) setTimeout(() => endTurn(), 600);
    } else if (defTotal > atkTotal) {
      logGameEvent('🛡️', `Combat gagné par ${defLabel} (${defTotal} vs ${atkTotal}) — ${attUnit.icon} éliminé.`);
      killUnit(attUnit, defUnit.player);
      clearHL();
      G.sel = null;
      G.movedThisTurn = true;
      msg(`${playerDisplayName(attUnit.player)} : attaque repoussée — unité éliminée.`);
      refreshPanels();
      updateScores();
      checkVictory();
      if (G.phase === 'game' && G.movedThisTurn) {
        if (G.mode === 'local2p') nextTurn();
        else if (G.turn === 1) nextTurn();
        else if (G.turn === 2) setTimeout(() => endTurn(), 600);
      }
    } else {
      logGameEvent('🤝', `Combat nul (${atkTotal} partout) — aucun déplacement.`);
      clearHL();
      G.sel = null;
      G.movedThisTurn = true;
      msg('Égalité — les deux unités restent en place.');
      refreshPanels();
      updateScores();
      checkVictory();
      if (G.phase === 'game' && G.movedThisTurn) {
        if (G.mode === 'local2p') nextTurn();
        else if (G.turn === 1) nextTurn();
        else if (G.turn === 2) setTimeout(() => endTurn(), 600);
      }
    }
  }

  return { openCombat, onAtkRollClick, onDefRollClick, closeCombatModal, animDice };
}
