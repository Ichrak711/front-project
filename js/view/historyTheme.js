import { gameStore } from '../model/state.js';
import { $ } from './dom.js';

let gameToastTimer = null;

export function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatHistoryTime() {
  return new Date().toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function logGameEvent(emoji, text) {
  const line = `[${formatHistoryTime()}] ${emoji} ${text}`;
  gameStore.actionHistory.push(line);
}

export function showGameToast(text, kind) {
  const el = $('gameToast');
  if (!el) return;
  el.textContent = text;
  el.className = 'game-toast' + (kind ? ` ${kind}` : '');
  el.classList.remove('hidden');
  clearTimeout(gameToastTimer);
  gameToastTimer = setTimeout(() => el.classList.add('hidden'), 2000);
}

export function applyTheme(theme) {
  const t = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', t);
  const icon = t === 'light' ? '☀️' : '🌙';
  const title = t === 'light' ? 'Passer en thème sombre' : 'Passer en thème clair';
  document.querySelectorAll('.menu-theme-toggle').forEach((btn) => {
    btn.textContent = icon;
    btn.title = title;
  });
  try { localStorage.setItem('conquete-theme', t); } catch (_) {}
}

export function toggleTheme() {
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  applyTheme(isLight ? 'dark' : 'light');
}

function renderHistoryList() {
  const list = $('historyList');
  if (!list) return;
  if (!gameStore.actionHistory.length) {
    list.innerHTML = '<div class="history-line bonus-pending-empty">Aucun événement pour l’instant.</div>';
    return;
  }
  list.innerHTML = gameStore.actionHistory
    .map((line) => `<div class="history-line">${escapeHtml(line)}</div>`)
    .join('');
}

export function openHistoryModal() {
  const modal = $('historyModal');
  if (!modal) return;
  renderHistoryList();
  modal.classList.remove('hidden');
  modal.classList.add('active');
}

export function closeHistoryModal() {
  const modal = $('historyModal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('active');
}

export function clearGameHistory() {
  gameStore.actionHistory = [];
  renderHistoryList();
}
