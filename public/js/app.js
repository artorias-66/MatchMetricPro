/* public/js/app.js — Shared utilities */

// ── Auth guard ────────────────────────────────────────────
async function requireLogin(redirectTo = '/auth.html') {
  try {
    const res = await fetch('/api/auth/me');
    if (!res.ok) { window.location.href = redirectTo; return null; }
    const { user } = await res.json();
    return user;
  } catch {
    window.location.href = redirectTo;
    return null;
  }
}

async function getUser() {
  try {
    const res = await fetch('/api/auth/me');
    if (!res.ok) return null;
    const { user } = await res.json();
    return user;
  } catch { return null; }
}

async function logout() {
  await fetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/auth.html';
}

// ── Populate sidebar user info ────────────────────────────
function populateSidebar(user) {
  const nameEl   = document.getElementById('sidebar-name');
  const emailEl  = document.getElementById('sidebar-email');
  const avatarEl = document.getElementById('sidebar-avatar');
  if (!user) return;
  if (nameEl)   nameEl.textContent  = user.name;
  if (emailEl)  emailEl.textContent = user.email;
  if (avatarEl) {
    avatarEl.textContent = (user.name?.[0] ?? user.email[0]).toUpperCase();
    avatarEl.style.background = user.avatar_color || '#6366f1';
  }
}

// ── Toast ─────────────────────────────────────────────────
function showToast(message, type = 'info', duration = 3500) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }
  const icons = { success: 'check_circle', error: 'error', info: 'info' };
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span class="material-symbols-outlined mi" style="font-size:18px">${icons[type]}</span><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ── Score color helpers ───────────────────────────────────
function scoreColor(score) {
  if (score >= 75) return '#10b981';
  if (score >= 50) return '#f59e0b';
  return '#f43f5e';
}
function scoreLabel(score) {
  if (score >= 75) return 'High Potential';
  if (score >= 50) return 'Moderate Fit';
  return 'Low Alignment';
}
function riskColor(risk) {
  if (risk?.includes('High'))     return '#f43f5e';
  if (risk?.includes('Moderate')) return '#f59e0b';
  return '#10b981';
}

// ── Relative time ─────────────────────────────────────────
function relativeTime(dateStr) {
  const diff = (Date.now() - new Date(dateStr)) / 1000;
  if (diff < 60)    return 'just now';
  if (diff < 3600)  return `${Math.floor(diff/60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff/3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff/86400)}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

// ── Score SVG ring (inline) ───────────────────────────────
function buildScoreRing(score, size = 80) {
  const r = (size / 2) - 7;
  const circ = 2 * Math.PI * r;
  const offset = circ - (score / 100) * circ;
  const color = scoreColor(score);
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="transparent" stroke="rgba(255,255,255,0.05)" stroke-width="6"/>
      <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="transparent" stroke="${color}"
        stroke-dasharray="${circ}" stroke-dashoffset="${offset}"
        stroke-linecap="round" stroke-width="6"
        transform="rotate(-90 ${size/2} ${size/2})"/>
    </svg>`;
}

window.MM = { requireLogin, getUser, logout, populateSidebar, showToast,
              scoreColor, scoreLabel, riskColor, relativeTime, buildScoreRing };
