/* ─────────────────────────────────────────────────────────────
   FitPulse — app.js  (all logic, no dependencies)
   ───────────────────────────────────────────────────────────── */

'use strict';

// ══════════════════════════════════════════════════════════════
//  DATA LAYER
// ══════════════════════════════════════════════════════════════

const DB = {
  load() {
    try { return JSON.parse(localStorage.getItem('fitpulse_workouts') || '[]'); }
    catch { return []; }
  },
  save(data) { localStorage.setItem('fitpulse_workouts', JSON.stringify(data)); },
  get() { return this._data || (this._data = this.load()); },
  add(w)    { this.get().unshift(w); this.save(this.get()); },
  remove(id){ this._data = this.get().filter(w => w.id !== id); this.save(this._data); },
  update(w) { const i = this.get().findIndex(x => x.id === w.id); if (i !== -1) { this._data[i] = w; this.save(this._data); } },
};

// ══════════════════════════════════════════════════════════════
//  CONSTANTS / CONFIG
// ══════════════════════════════════════════════════════════════

const TYPE_META = {
  strength: { emoji: '💪', color: '#8b5cf6', bg: 'rgba(139,92,246,.25)' },
  cardio:   { emoji: '🏃', color: '#06b6d4', bg: 'rgba(6,182,212,.25)' },
  hiit:     { emoji: '⚡', color: '#f59e0b', bg: 'rgba(245,158,11,.25)' },
  yoga:     { emoji: '🧘', color: '#10b981', bg: 'rgba(16,185,129,.25)' },
  cycling:  { emoji: '🚴', color: '#3b82f6', bg: 'rgba(59,130,246,.25)' },
  swimming: { emoji: '🏊', color: '#0ea5e9', bg: 'rgba(14,165,233,.25)' },
  sports:   { emoji: '⚽', color: '#f43f5e', bg: 'rgba(244,63,94,.25)' },
  other:    { emoji: '🌟', color: '#a78bfa', bg: 'rgba(167,139,250,.25)' },
};

const INTENSITY_LABELS = { 1: '😴', 2: '😊', 3: '😤', 4: '🔥' };

const TIPS = [
  'Progressive overload is the key to muscle growth — add a little more each week.',
  'Sleep is your secret weapon. Muscles are built during rest, not during training.',
  'Hydrate! Drink at least 2–3 litres of water on training days.',
  'Compound lifts (squat, deadlift, bench) give you the most bang for your buck.',
  'Consistency beats intensity. 3 average workouts beat 1 perfect one.',
  'Protein within 30–60 minutes post-workout helps muscle recovery.',
  'Warm up properly — it reduces injury risk and improves performance.',
  'Track everything. What gets measured gets improved.',
  'HIIT burns calories long after the workout ends — use it wisely.',
  'Rest days are not lazy days — they\'re growth days!',
];

const PRESETS = [
  { name: 'Full Body Blast', type: 'strength', duration: 60, calories: 450, intensity: 3 },
  { name: 'Morning Run 5K', type: 'cardio',   duration: 30, calories: 300, intensity: 2 },
  { name: 'HIIT Inferno',   type: 'hiit',     duration: 25, calories: 400, intensity: 4 },
  { name: 'Recovery Yoga',  type: 'yoga',     duration: 45, calories: 150, intensity: 1 },
  { name: 'Leg Day',        type: 'strength', duration: 75, calories: 520, intensity: 3 },
  { name: 'Cycling Sprint', type: 'cycling',  duration: 40, calories: 480, intensity: 3 },
];

// ══════════════════════════════════════════════════════════════
//  NAVIGATION
// ══════════════════════════════════════════════════════════════

let currentPage = 'dashboard';

function navigate(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('page-' + page).classList.add('active');
  document.getElementById('nav-' + page).classList.add('active');
  currentPage = page;
  if (page === 'dashboard') renderDashboard();
  if (page === 'history')   renderHistory();
  if (page === 'stats')     renderStats();
  closeSidebar();
}

document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => navigate(btn.dataset.page));
});

// Mobile sidebar
const sidebar  = document.getElementById('sidebar');
const hamburger = document.getElementById('hamburger');
hamburger.addEventListener('click', () => sidebar.classList.toggle('open'));
function closeSidebar() { sidebar.classList.remove('open'); }
document.addEventListener('click', e => {
  if (!sidebar.contains(e.target) && !hamburger.contains(e.target)) closeSidebar();
});

// ══════════════════════════════════════════════════════════════
//  TOAST
// ══════════════════════════════════════════════════════════════

let _toastTimer;
function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = (type === 'success' ? '✅ ' : '❌ ') + msg;
  t.className = 'toast show ' + type;
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => t.classList.remove('show'), 3000);
}

// ══════════════════════════════════════════════════════════════
//  GREETING & DATE
// ══════════════════════════════════════════════════════════════

function initGreeting() {
  const h = new Date().getHours();
  const greeting = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  document.getElementById('greeting').textContent = greeting + ', Champion! 💪';
  document.getElementById('current-date').textContent =
    new Date().toLocaleDateString('en-US', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
}

// ══════════════════════════════════════════════════════════════
//  STREAK
// ══════════════════════════════════════════════════════════════

function calcStreak() {
  const workouts = DB.get();
  if (!workouts.length) return 0;
  const days = [...new Set(workouts.map(w => w.date))].sort().reverse();
  const today = new Date().toISOString().split('T')[0];
  const yest  = new Date(Date.now() - 864e5).toISOString().split('T')[0];
  if (days[0] !== today && days[0] !== yest) return 0;
  let streak = 1, prev = new Date(days[0]);
  for (let i = 1; i < days.length; i++) {
    const d = new Date(days[i]);
    const diff = (prev - d) / 864e5;
    if (Math.round(diff) === 1) { streak++; prev = d; } else break;
  }
  return streak;
}

function updateStreak() {
  const s = calcStreak();
  document.getElementById('sidebar-streak').textContent = s;
}

// ══════════════════════════════════════════════════════════════
//  DASHBOARD
// ══════════════════════════════════════════════════════════════

function renderDashboard() {
  const workouts = DB.get();
  const now = new Date();
  const weekStart = new Date(now); weekStart.setDate(now.getDate() - now.getDay());
  weekStart.setHours(0,0,0,0);

  const thisWeek = workouts.filter(w => new Date(w.date) >= weekStart);
  const totalCals = workouts.reduce((s, w) => s + (w.calories||0), 0);
  const totalMins = workouts.reduce((s, w) => s + (w.duration||0), 0);

  animCount('total-workouts', workouts.length);
  animCount('total-calories', totalCals);
  animCount('total-mins', totalMins);
  animCount('this-week', thisWeek.length);

  renderBarChart();
  renderRecent();
  renderGoalRing();
  updateStreak();
}

function animCount(id, target) {
  const el = document.getElementById(id);
  if (!el) return;
  const start = parseInt(el.textContent) || 0;
  const dur = 800, step = 16;
  let elapsed = 0;
  const tick = () => {
    elapsed += step;
    const t = Math.min(elapsed / dur, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    el.textContent = Math.round(start + (target - start) * ease);
    if (t < 1) setTimeout(tick, step);
  };
  tick();
}

function renderBarChart() {
  const workouts = DB.get();
  const now = new Date();
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now); d.setDate(now.getDate() - i);
    days.push({ date: d.toISOString().split('T')[0], label: d.toLocaleDateString('en-US',{weekday:'short'}) });
  }
  const calsPerDay = days.map(d => workouts.filter(w => w.date === d.date).reduce((s,w) => s+(w.calories||0),0));
  const max = Math.max(...calsPerDay, 1);

  const chart = document.getElementById('bar-chart');
  const labels = document.getElementById('bar-labels');
  chart.innerHTML = '';
  labels.innerHTML = '';

  const today = now.toISOString().split('T')[0];
  days.forEach((d, i) => {
    const wrap = document.createElement('div'); wrap.className = 'bar-wrap';
    const val = document.createElement('div'); val.className = 'bar-val'; val.textContent = calsPerDay[i] || '';
    const bar = document.createElement('div'); bar.className = 'bar';
    const pct = Math.max((calsPerDay[i] / max) * 100, 2);
    bar.style.height = '0px';
    bar.title = `${d.label}: ${calsPerDay[i]} kcal`;
    wrap.append(val, bar);
    chart.appendChild(wrap);
    setTimeout(() => { bar.style.height = pct + '%'; }, 100 + i * 60);

    const lbl = document.createElement('div'); lbl.className = 'bar-label';
    lbl.innerHTML = d.date === today ? `<span class="bar-day">${d.label}</span>` : d.label;
    labels.appendChild(lbl);
  });
}

function renderRecent() {
  const list = document.getElementById('recent-list');
  const workouts = DB.get().slice(0, 5);
  if (!workouts.length) {
    list.innerHTML = `<div class="empty-state"><span class="empty-icon">🏃</span><p>No workouts yet.<br/>Log your first one!</p></div>`;
    return;
  }
  list.innerHTML = workouts.map(w => {
    const m = TYPE_META[w.type] || TYPE_META.other;
    return `<div class="recent-item">
      <div class="recent-type-badge" style="background:${m.bg}">${m.emoji}</div>
      <div class="recent-info">
        <div class="recent-name">${esc(w.name)}</div>
        <div class="recent-meta">${formatDate(w.date)} · ${w.duration} min</div>
      </div>
      ${w.calories ? `<div class="recent-cals">${w.calories} kcal</div>` : ''}
    </div>`;
  }).join('');
}

function renderGoalRing() {
  const goal = parseInt(document.getElementById('weekly-goal').value) || 5;
  const now = new Date();
  const weekStart = new Date(now); weekStart.setDate(now.getDate() - now.getDay()); weekStart.setHours(0,0,0,0);
  const done = DB.get().filter(w => new Date(w.date) >= weekStart).length;
  const pct = Math.min(done / goal, 1);
  const circ = 314;
  const offset = circ - pct * circ;

  const ring = document.getElementById('ring-fill');
  // inject gradient
  let svg = ring.closest('svg');
  if (!svg.querySelector('defs')) {
    const defs = document.createElementNS('http://www.w3.org/2000/svg','defs');
    defs.innerHTML = `<linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#8b5cf6"/>
      <stop offset="100%" style="stop-color:#06b6d4"/>
    </linearGradient>`;
    svg.prepend(defs);
  }
  ring.setAttribute('stroke', 'url(#ringGrad)');
  setTimeout(() => { ring.style.strokeDashoffset = offset; }, 100);

  document.getElementById('ring-pct').textContent = Math.round(pct * 100) + '%';
  document.getElementById('goal-done').textContent = done;
  const dayOfWeek = now.getDay(); // 0=Sun
  document.getElementById('goal-days-left').textContent = 7 - dayOfWeek;
}

document.getElementById('weekly-goal').addEventListener('input', renderGoalRing);

// ══════════════════════════════════════════════════════════════
//  LOG WORKOUT FORM
// ══════════════════════════════════════════════════════════════

// Set today's date
document.getElementById('workout-date').value = new Date().toISOString().split('T')[0];

// Intensity picker
document.querySelectorAll('.int-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.int-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('workout-intensity').value = btn.dataset.val;
  });
});

// Add exercise row
document.getElementById('add-exercise-btn').addEventListener('click', addExerciseRow);

function addExerciseRow(prefill = {}) {
  const list = document.getElementById('exercise-list');
  const row = document.createElement('div'); row.className = 'exercise-row';
  row.innerHTML = `
    <input type="text" placeholder="Exercise name" value="${esc(prefill.name||'')}" class="ex-name"/>
    <input type="number" placeholder="weight" min="1" value="${prefill.weight||''}" class="ex-weight"/>
    <input type="number" placeholder="Sets" min="1" value="${prefill.sets||''}" class="ex-sets"/>
    <input type="number" placeholder="Reps" min="1" value="${prefill.reps||''}" class="ex-reps"/>
    <button type="button" class="remove-ex-btn">✕</button>
  `;
  row.querySelector('.remove-ex-btn').addEventListener('click', () => row.remove());
  list.appendChild(row);
}

// Presets
function loadPresets() {
  const ul = document.getElementById('preset-list');
  ul.innerHTML = PRESETS.map((p,i) => {
    const m = TYPE_META[p.type] || TYPE_META.other;
    return `<button class="preset-btn" id="preset-${i}">${m.emoji} ${p.name} <span style="margin-left:auto;opacity:.5;font-size:.78rem">${p.duration}min</span></button>`;
  }).join('');
  PRESETS.forEach((p,i) => {
    document.getElementById('preset-'+i).addEventListener('click', () => applyPreset(p));
  });
}

function applyPreset(p) {
  document.getElementById('workout-name').value = p.name;
  document.getElementById('workout-type').value = p.type;
  document.getElementById('workout-duration').value = p.duration;
  document.getElementById('workout-calories').value = p.calories;
  document.getElementById('workout-intensity').value = p.intensity;
  document.querySelectorAll('.int-btn').forEach(b => {
    b.classList.toggle('active', parseInt(b.dataset.val) === p.intensity);
  });
  showToast('Template loaded! Customise and save 🚀');
}

// Tip
document.getElementById('tip-text').textContent = TIPS[Math.floor(Math.random() * TIPS.length)];

// Submit
let editingId = null;
document.getElementById('workout-form').addEventListener('submit', e => {
  e.preventDefault();
  const exercises = [...document.querySelectorAll('.exercise-row')].map(r => ({
    name: r.querySelector('.ex-name').value.trim(),
    sets: r.querySelector('.ex-sets').value,
    reps: r.querySelector('.ex-reps').value,
  })).filter(x => x.name);

  const w = {
    id: editingId || Date.now().toString(),
    name: document.getElementById('workout-name').value.trim(),
    type: document.getElementById('workout-type').value,
    date: document.getElementById('workout-date').value,
    duration: parseInt(document.getElementById('workout-duration').value),
    calories: parseInt(document.getElementById('workout-calories').value) || 0,
    intensity: parseInt(document.getElementById('workout-intensity').value),
    notes: document.getElementById('workout-notes').value.trim(),
    exercises,
    createdAt: new Date().toISOString(),
  };

  if (editingId) {
    DB.update(w); showToast('Workout updated! ✏️');
    editingId = null;
    document.getElementById('submit-btn').querySelector('span').textContent = '💾 Save Workout';
  } else {
    DB.add(w); showToast('Workout logged! Great job! 🎉');
  }

  resetForm();
  updateStreak();
  renderDashboard();
});

function resetForm() {
  document.getElementById('workout-form').reset();
  document.getElementById('workout-date').value = new Date().toISOString().split('T')[0];
  document.getElementById('exercise-list').innerHTML = '';
  document.querySelectorAll('.int-btn').forEach((b,i) => b.classList.toggle('active', i===0));
  document.getElementById('workout-intensity').value = '1';
  editingId = null;
}

// ══════════════════════════════════════════════════════════════
//  HISTORY
// ══════════════════════════════════════════════════════════════

function renderHistory(filter = '') {
  const search = (document.getElementById('search-input').value || '').toLowerCase();
  const typeFilter = document.getElementById('filter-type').value;
  let workouts = DB.get();
  if (search) workouts = workouts.filter(w => w.name.toLowerCase().includes(search) || w.notes?.toLowerCase().includes(search));
  if (typeFilter) workouts = workouts.filter(w => w.type === typeFilter);

  const list = document.getElementById('history-list');
  if (!workouts.length) {
    list.innerHTML = `<div class="empty-state large"><span class="empty-icon big">📋</span><p>No workouts found.</p></div>`;
    return;
  }

  list.innerHTML = workouts.map(w => {
    const m = TYPE_META[w.type] || TYPE_META.other;
    const stars = Array.from({length:4}, (_,i) => `<span style="opacity:${i < w.intensity ? '1' : '.2'}">${INTENSITY_LABELS[i+1]}</span>`).join('');
    return `<div class="history-card" data-id="${w.id}">
      <div class="history-type-icon" style="background:${m.bg};color:${m.color}">${m.emoji}</div>
      <div class="history-info">
        <div class="history-name">${esc(w.name)}</div>
        <div class="history-meta">
          <span class="meta-pill">📅 ${formatDate(w.date)}</span>
          <span class="meta-pill">⏱ ${w.duration} min</span>
          ${w.calories ? `<span class="meta-pill">🔥 ${w.calories} kcal</span>` : ''}
          <span class="meta-pill">${m.emoji} ${capitalize(w.type)}</span>
        </div>
        <div class="intensity-stars">${stars}</div>
        ${w.notes ? `<div style="font-size:.8rem;color:var(--muted);margin-top:6px">"${esc(w.notes)}"</div>` : ''}
        ${w.exercises?.length ? `<div style="font-size:.78rem;color:var(--muted);margin-top:4px">🏋️ ${w.exercises.map(ex=>`${ex.name}${ex.sets?` ${ex.sets}×${ex.reps}`:''}`).join(' · ')}</div>` : ''}
      </div>
      <div class="history-actions">
        <button class="btn-edit" onclick="editWorkout('${w.id}')">✏️ Edit</button>
        <button class="btn-del" onclick="confirmDelete('${w.id}')">🗑️</button>
      </div>
    </div>`;
  }).join('');
}

document.getElementById('search-input').addEventListener('input', () => renderHistory());
document.getElementById('filter-type').addEventListener('change', () => renderHistory());

// ── Edit ──
function editWorkout(id) {
  const w = DB.get().find(x => x.id === id);
  if (!w) return;
  navigate('log');
  document.getElementById('workout-name').value = w.name;
  document.getElementById('workout-type').value = w.type;
  document.getElementById('workout-date').value = w.date;
  document.getElementById('workout-duration').value = w.duration;
  document.getElementById('workout-calories').value = w.calories || '';
  document.getElementById('workout-notes').value = w.notes || '';
  document.getElementById('workout-intensity').value = w.intensity;
  document.querySelectorAll('.int-btn').forEach(b => b.classList.toggle('active', parseInt(b.dataset.val) === w.intensity));
  document.getElementById('exercise-list').innerHTML = '';
  (w.exercises||[]).forEach(ex => addExerciseRow(ex));
  editingId = id;
  document.getElementById('submit-btn').querySelector('span').textContent = '✅ Update Workout';
  document.getElementById('workout-name').scrollIntoView({behavior:'smooth', block:'center'});
}
window.editWorkout = editWorkout;

// ── Delete ──
let pendingDeleteId = null;
function confirmDelete(id) {
  pendingDeleteId = id;
  document.getElementById('modal-overlay').classList.add('open');
}
window.confirmDelete = confirmDelete;

document.getElementById('modal-cancel').addEventListener('click', () => {
  document.getElementById('modal-overlay').classList.remove('open');
  pendingDeleteId = null;
});
document.getElementById('modal-confirm').addEventListener('click', () => {
  if (pendingDeleteId) {
    DB.remove(pendingDeleteId);
    showToast('Workout deleted', 'error');
    pendingDeleteId = null;
    document.getElementById('modal-overlay').classList.remove('open');
    renderHistory();
    renderDashboard();
    updateStreak();
  }
});

// ══════════════════════════════════════════════════════════════
//  STATS PAGE
// ══════════════════════════════════════════════════════════════

function renderStats() {
  renderPRs();
  renderDonut();
  renderCalendar();
  renderLineChart();
}

function renderPRs() {
  const workouts = DB.get();
  const el = document.getElementById('pr-list');
  if (!workouts.length) { el.innerHTML = `<div class="empty-state"><span>No data yet</span></div>`; return; }

  const maxCals    = workouts.reduce((m,w) => w.calories > (m?.calories||0) ? w : m, null);
  const maxDur     = workouts.reduce((m,w) => w.duration > (m?.duration||0) ? w : m, null);
  const maxStreak  = calcStreak();
  const totalSess  = workouts.length;
  const avgDur     = Math.round(workouts.reduce((s,w)=>s+w.duration,0)/totalSess);

  el.innerHTML = [
    { label: '🏅 Most Calories', val: maxCals ? `${maxCals.calories} kcal — ${esc(maxCals.name)}` : '—' },
    { label: '⏳ Longest Session', val: maxDur ? `${maxDur.duration} min — ${esc(maxDur.name)}` : '—' },
    { label: '🔥 Best Streak', val: `${maxStreak} days` },
    { label: '📊 Avg Duration', val: `${avgDur} min` },
    { label: '🏋️ Total Sessions', val: totalSess },
    { label: '🔥 Total Calories', val: `${workouts.reduce((s,w)=>s+(w.calories||0),0)} kcal` },
  ].map(r => `<div class="pr-item"><span class="pr-label">${r.label}</span><span class="pr-val">${r.val}</span></div>`).join('');
}

function renderDonut() {
  const workouts = DB.get();
  const canvas = document.getElementById('donut-canvas');
  const ctx = canvas.getContext('2d');
  const legend = document.getElementById('donut-legend');
  ctx.clearRect(0, 0, 200, 200);

  const counts = {};
  workouts.forEach(w => { counts[w.type] = (counts[w.type]||0)+1; });
  const entries = Object.entries(counts);
  const total = workouts.length;

  if (!total) {
    ctx.fillStyle = 'rgba(255,255,255,.08)';
    ctx.beginPath(); ctx.arc(100,100,70,0,Math.PI*2); ctx.fill();
    legend.innerHTML = '<span style="color:var(--muted);font-size:.8rem">No data yet</span>';
    return;
  }

  let startAngle = -Math.PI / 2;
  const colors = Object.fromEntries(Object.entries(TYPE_META).map(([k,v])=>[k,v.color]));

  entries.forEach(([type, count]) => {
    const angle = (count / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(100, 100);
    ctx.arc(100, 100, 80, startAngle, startAngle + angle);
    ctx.closePath();
    ctx.fillStyle = colors[type] || '#8b5cf6';
    ctx.fill();

    // gap
    ctx.beginPath(); ctx.arc(100,100,80,startAngle,startAngle+angle); ctx.closePath();
    ctx.strokeStyle = '#0a0b14'; ctx.lineWidth = 3; ctx.stroke();
    startAngle += angle;
  });

  // donut hole
  ctx.beginPath(); ctx.arc(100,100,46,0,Math.PI*2); ctx.fillStyle = '#0a0b14'; ctx.fill();

  // legend
  legend.innerHTML = entries.map(([type, count]) => {
    const m = TYPE_META[type] || TYPE_META.other;
    return `<div class="legend-item">
      <div class="legend-dot" style="background:${m.color}"></div>
      <span>${m.emoji} ${capitalize(type)}</span>
      <span style="margin-left:auto;font-weight:700;color:var(--text)">${count}</span>
    </div>`;
  }).join('');
}

// ── Calendar ──
let calYear, calMonth;
function renderCalendar() {
  const now = new Date();
  if (!calYear)  calYear  = now.getFullYear();
  if (!calMonth) calMonth = now.getMonth();

  document.getElementById('cal-month-label').textContent =
    new Date(calYear, calMonth, 1).toLocaleDateString('en-US', { month:'long', year:'numeric' });

  const workoutDates = new Set(DB.get().map(w => w.date));
  const today = now.toISOString().split('T')[0];
  const grid  = document.getElementById('calendar-grid');
  grid.innerHTML = '';

  ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].forEach(d => {
    const h = document.createElement('div'); h.className = 'cal-header-cell'; h.textContent = d;
    grid.appendChild(h);
  });

  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth+1, 0).getDate();

  for (let i = 0; i < firstDay; i++) {
    const e = document.createElement('div'); e.className = 'cal-day empty'; grid.appendChild(e);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${calYear}-${String(calMonth+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const el = document.createElement('div');
    el.className = 'cal-day' + (workoutDates.has(dateStr) ? ' has-workout' : '') + (dateStr === today ? ' today' : '');
    el.textContent = d;
    if (workoutDates.has(dateStr)) {
      const pip = document.createElement('div'); pip.className = 'cal-pip'; el.appendChild(pip);
    }
    grid.appendChild(el);
  }
}

document.getElementById('cal-prev').addEventListener('click', () => {
  calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } renderCalendar();
});
document.getElementById('cal-next').addEventListener('click', () => {
  calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } renderCalendar();
});

// ── Line chart (SVG) ──
function renderLineChart() {
  const workouts = DB.get();
  const wrap = document.getElementById('line-chart-wrap');
  const W = wrap.clientWidth || 600, H = 160;

  if (!workouts.length) {
    wrap.innerHTML = `<div class="empty-state"><span>No data yet</span></div>`; return;
  }

  // Last 30 days
  const now = new Date();
  const days = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now); d.setDate(now.getDate()-i);
    days.push(d.toISOString().split('T')[0]);
  }
  const cals = days.map(d => workouts.filter(w=>w.date===d).reduce((s,w)=>s+(w.calories||0),0));
  const max = Math.max(...cals, 1);

  const pts = days.map((_, i) => ({
    x: (i / (days.length-1)) * (W-40) + 20,
    y: H - 20 - ((cals[i]/max) * (H-40))
  }));

  const path = pts.map((p,i) => (i===0 ? `M${p.x},${p.y}` : `L${p.x},${p.y}`)).join(' ');
  const area = [...pts.map((p,i)=>(i===0?`M${p.x},${p.y}`:`L${p.x},${p.y}`)), `L${pts[pts.length-1].x},${H-20}`, `L${pts[0].x},${H-20}`, 'Z'].join(' ');

  wrap.innerHTML = `<svg class="line-chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    <defs>
      <linearGradient id="lineGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" style="stop-color:#8b5cf6;stop-opacity:.4"/>
        <stop offset="100%" style="stop-color:#8b5cf6;stop-opacity:0"/>
      </linearGradient>
    </defs>
    <path d="${area}" fill="url(#lineGrad)" />
    <path d="${path}" fill="none" stroke="#8b5cf6" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    ${pts.map((p,i) => cals[i] > 0 ? `<circle cx="${p.x}" cy="${p.y}" r="4" fill="#06b6d4" stroke="#0a0b14" stroke-width="2"><title>${days[i]}: ${cals[i]} kcal</title></circle>` : '').join('')}
  </svg>`;
}

// ══════════════════════════════════════════════════════════════
//  UTILS
// ══════════════════════════════════════════════════════════════

function esc(str) {
  return String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
function capitalize(s) { return s ? s[0].toUpperCase() + s.slice(1) : ''; }
function formatDate(dateStr) {
  return new Date(dateStr+'T00:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
}

// ══════════════════════════════════════════════════════════════
//  INIT
// ══════════════════════════════════════════════════════════════

function init() {
  initGreeting();
  loadPresets();
  renderDashboard();
}

init();
