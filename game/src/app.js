// BotArena's screens: the live duel, the replay, the leaderboard, the version
// comparison and the developer page. Every screen is driven by the same duel engine
// (engine.js) — nothing here is hard-coded, and the same seed always replays the same duel.
import { BOTS, TaktikV2, botById } from './bots.js';
import { ORDERS_PER_DUEL, START_CAPACITY, compareVersions, computeLeaderboard, exportDuelLog, importDuelLog, playDuel } from './engine.js';

const $ = (id) => document.getElementById(id);
const BOT_OPTIONS = [...BOTS, TaktikV2];
const TABS = ['arena', 'replay', 'board', 'compare', 'dev'];

/** The duel on screen now, and where the viewer is inside it. */
export const state = {
  duel: null,
  leg: 0,
  order: -1,
  playing: false,
  timer: null,
  replayDuel: null,
  replayStep: 0,
  board: null,
  comparison: null,
};

function botOptions(selectedId) {
  return BOT_OPTIONS.map((bot) => {
    const value = bot.id === 'taktik' && bot.version === '2.0' ? 'taktik-2.0' : bot.id;
    const label = `${bot.name} v${bot.version} — ${bot.tagline}`;
    return `<option value="${value}"${value === selectedId ? ' selected' : ''}>${label}</option>`;
  }).join('');
}

function esc(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** The big seed + log-hash line: the proof that a replay is the same duel. */
function seedLine(duel) {
  return `<div class="seedline">SEED ${duel.seed} &nbsp;·&nbsp; LOG #${duel.hash}</div>
  <div class="seedsub">Same seed + same bots = same duel log. Seat A has fixed priority on equal bids.</div>`;
}

function capacityBar(capacity) {
  const pct = Math.round((capacity / START_CAPACITY) * 100);
  return `<div class="capbar"><div class="capfill" style="width:${pct}%"></div></div>
  <div class="captext">${capacity} / ${START_CAPACITY} capacity left</div>`;
}

function orderRow(order, duel, leg, highlight) {
  const winner = order.winner === 'A' ? duel.botA.name : order.winner === 'B' ? duel.botB.name : '—';
  return `<tr class="${highlight ? 'current' : ''}">
    <td>${order.index + 1}</td><td>${order.size}</td><td>${order.ceiling}</td><td>${order.cost}</td>
    <td>${order.validA ? order.bidA : 'pass'}</td><td>${order.validB ? order.bidB : 'pass'}</td>
    <td>${winner}</td><td>${order.scoreA} – ${order.scoreB}</td></tr>`;
}

/** Render the arena screen from the current duel and position. */
export function renderArena() {
  const duel = state.duel;
  if (!duel) { $('arena-body').innerHTML = '<p class="hint">Pick two bots and a seed, then press New duel.</p>'; return; }
  const leg = duel.legs[state.leg];
  const shown = state.order >= 0 ? leg.orders[state.order] : null;
  const totalSteps = ORDERS_PER_DUEL * 2;
  const step = state.leg * ORDERS_PER_DUEL + Math.max(0, state.order + 1);
  $('arena-body').innerHTML = `
    ${seedLine(duel)}
    <div class="duelhead"><span class="botcard bot-a">${esc(duel.botA.name)} v${duel.botA.version} — ${duel.totalA} pts</span>
    <span class="vs">VS</span>
    <span class="botcard bot-b">${esc(duel.botB.name)} v${duel.botB.version} — ${duel.totalB} pts</span></div>
    <div class="duelhead"><span>${capacityBar(shown ? shown.capA : START_CAPACITY)}</span>
    <span class="stepcount">Leg ${state.leg + 1} of 2 · order ${Math.max(0, state.order + 1)} of ${ORDERS_PER_DUEL} · step ${step} of ${totalSteps}</span>
    <span>${capacityBar(shown ? shown.capB : START_CAPACITY)}</span></div>
    ${shown ? `<div class="reason"><strong>Order ${shown.index + 1}:</strong> size ${shown.size}, ceiling ${shown.ceiling}, cost ${shown.cost}. ${esc(shown.reason)} — score now ${shown.scoreA} – ${shown.scoreB}.</div>` : '<div class="reason">Press Play to run the duel order by order, or Step to go one order at a time.</div>'}
    <table class="orders"><thead><tr><th>#</th><th>Size</th><th>Ceiling</th><th>Cost</th><th>${esc(duel.botA.name)} bid</th><th>${esc(duel.botB.name)} bid</th><th>Winner</th><th>Score</th></tr></thead>
    <tbody>${leg.orders.map((o) => orderRow(o, duel, state.leg, state.order === o.index)).join('')}</tbody></table>
    <p class="hint">Winner: ${duel.winner === 'draw' ? 'Draw' : duel.winner === 'A' ? duel.botA.name : duel.botB.name} — ${duel.totalA} vs ${duel.totalB} over both legs.</p>`;
}

function newDuel() {
  const botA = botById($('bot-a').value);
  const botB = botById($('bot-b').value);
  const seed = Number.parseInt($('seed').value, 10) || 42;
  state.duel = playDuel(botA, botB, seed);
  state.leg = 0;
  state.order = -1;
  stopPlaying();
  renderArena();
}

function stepForward() {
  if (!state.duel) return;
  if (state.order < ORDERS_PER_DUEL - 1) state.order += 1;
  else if (state.leg === 0) { state.leg = 1; state.order = -1; }
  else stopPlaying();
  renderArena();
}

function stepBack() {
  if (!state.duel) return;
  if (state.order > 0) state.order -= 1;
  else if (state.leg === 1) { state.leg = 0; state.order = ORDERS_PER_DUEL - 1; }
  renderArena();
}

function stopPlaying() {
  state.playing = false;
  if (state.timer) { clearInterval(state.timer); state.timer = null; }
  const btn = $('play-btn');
  if (btn) btn.textContent = '▶ Play';
}

function togglePlay() {
  if (!state.duel) newDuel();
  if (state.playing) { stopPlaying(); renderArena(); return; }
  state.playing = true;
  $('play-btn').textContent = '⏸ Pause';
  state.timer = setInterval(() => {
    const done = state.leg === 1 && state.order === ORDERS_PER_DUEL - 1;
    if (done) { stopPlaying(); renderArena(); return; }
    stepForward();
  }, 500);
}

/** Render the replay screen: any finished duel, reopened from its seed. */
export function renderReplay() {
  const duel = state.replayDuel;
  if (!duel) { $('replay-body').innerHTML = '<p class="hint">Load a finished duel to step through it order by order.</p>'; return; }
  const legIndex = Math.floor(state.replayStep / ORDERS_PER_DUEL);
  const orderIndex = state.replayStep % ORDERS_PER_DUEL;
  const leg = duel.legs[legIndex];
  const order = leg.orders[orderIndex];
  $('replay-body').innerHTML = `
    ${seedLine(duel)}
    <div class="duelhead"><span class="botcard bot-a">${esc(duel.botA.name)} — ${duel.totalA} pts</span>
    <span class="vs">${duel.winner === 'draw' ? 'DRAW' : duel.winner === 'A' ? duel.botA.name + ' WINS' : duel.botB.name + ' WINS'}</span>
    <span class="botcard bot-b">${esc(duel.botB.name)} — ${duel.totalB} pts</span></div>
    <div class="reason big"><strong>Leg ${legIndex + 1}, order ${order.index + 1} of ${ORDERS_PER_DUEL}:</strong> size ${order.size}, ceiling ${order.ceiling}, cost ${order.cost}. ${esc(order.reason)}. Score now ${order.scoreA} – ${order.scoreB}.</div>
    <div class="replayctl"><button id="replay-prev">◀ Prev order</button>
    <input id="replay-slider" type="range" min="0" max="59" value="${state.replayStep}">
    <button id="replay-next">Next order ▶</button>
    <span>step ${state.replayStep + 1} of 60</span></div>
    <table class="orders"><thead><tr><th>#</th><th>Size</th><th>Ceiling</th><th>Cost</th><th>${esc(duel.botA.name)} bid</th><th>${esc(duel.botB.name)} bid</th><th>Winner</th><th>Score</th></tr></thead>
    <tbody>${leg.orders.map((o) => orderRow(o, duel, legIndex, orderIndex === o.index)).join('')}</tbody></table>`;
  $('replay-prev').onclick = () => { state.replayStep = Math.max(0, state.replayStep - 1); renderReplay(); };
  $('replay-next').onclick = () => { state.replayStep = Math.min(59, state.replayStep + 1); renderReplay(); };
  $('replay-slider').oninput = (event) => { state.replayStep = Number(event.target.value); renderReplay(); };
}

function loadReplay() {
  const botA = botById($('replay-bot-a').value);
  const botB = botById($('replay-bot-b').value);
  const seed = Number.parseInt($('replay-seed').value, 10) || 7;
  state.replayDuel = playDuel(botA, botB, seed);
  state.replayStep = 0;
  renderReplay();
}

/** Render the leaderboard: round-robin of all built-in bots, both seat orders. */
export function renderBoard() {
  if (!state.board) state.board = computeLeaderboard(BOTS);
  $('board-body').innerHTML = `
    <p class="hint">Round-robin of all built-in bots — each pair, both seat orders, fixed seeds. 3 league points per win, 1 per draw.</p>
    <table class="orders"><thead><tr><th>#</th><th>Bot</th><th>W</th><th>D</th><th>L</th><th>League pts</th><th>Avg score</th></tr></thead>
    <tbody>${state.board.map((row, i) => `<tr><td>${i + 1}</td><td><strong>${esc(row.name)}</strong> v${row.version}</td><td>${row.wins}</td><td>${row.draws}</td><td>${row.losses}</td><td><strong>${row.points}</strong></td><td>${row.avgScore.toFixed(1)}</td></tr>`).join('')}</tbody></table>
    <h3>The four built-in bots</h3>
    <table class="orders"><thead><tr><th>Bot</th><th>Strategy</th><th>How it bids</th></tr></thead>
    <tbody>${BOTS.map((bot) => `<tr><td><strong>${esc(bot.name)}</strong> v${bot.version}</td><td>${esc(bot.tagline)}</td><td>${bot.id === 'sprint' ? 'Always cost + 1, whenever it can — wins orders, earns 1 point each' : bot.id === 'marge' ? 'Takes 40% of the headroom between cost and ceiling as margin' : bot.id === 'taktik' ? 'Skips low-headroom orders, bids cost + 3 on the good ones, spends freely late' : 'Seeded random bid between cost + 1 and the ceiling'}</td></tr>`).join('')}</tbody></table>
    <div class="devstrip"><strong>Developer:</strong> a bot is <code>bid(order, ctx) → integer | null</code> — see the Developer tab for the full interface, <code>exportDuelLog(log)</code> and <code>importDuelLog(json)</code>.</div>`;
}

/** Render the version comparison: X vs Y against the same opponents, same seeds. */
export function renderCompare() {
  const cmp = state.comparison;
  if (!cmp) { $('compare-body').innerHTML = '<p class="hint">Pick two versions and press Run comparison.</p>'; return; }
  const changed = cmp.changedOrders.slice(0, 12);
  $('compare-body').innerHTML = `
    <p class="hint">${esc(cmp.botX.name)} v${cmp.botX.version} vs ${esc(cmp.botY.name)} v${cmp.botY.version} — same three opponents, same seeds ${cmp.seeds.join(', ')}. Total difference: <strong>${cmp.totalDiff > 0 ? '+' : ''}${cmp.totalDiff} points for v${cmp.botY.version}</strong>. ${cmp.changedOrders.length} orders changed winner.</p>
    <table class="orders"><thead><tr><th>Opponent</th><th>v${cmp.botX.version} total</th><th>v${cmp.botY.version} total</th><th>Difference</th></tr></thead>
    <tbody>${cmp.perOpponent.map((row) => `<tr><td>${esc(row.opponent)}</td><td>${row.totalX}</td><td>${row.totalY}</td><td><strong>${row.diff > 0 ? '+' : ''}${row.diff}</strong></td></tr>`).join('')}</tbody></table>
    <h3>Orders where the result changed (${cmp.changedOrders.length})</h3>
    <table class="orders"><thead><tr><th>Opponent</th><th>Seed</th><th>Leg</th><th>Order</th><th>v${cmp.botX.version} winner</th><th>v${cmp.botY.version} winner</th></tr></thead>
    <tbody>${changed.map((c) => `<tr><td>${esc(c.opponent)}</td><td>${c.seed}</td><td>${c.leg}</td><td>${c.order}</td><td>${esc(c.winnerX ?? 'nobody')}</td><td>${esc(c.winnerY ?? 'nobody')}</td></tr>`).join('')}</tbody></table>
    ${cmp.changedOrders.length > 12 ? `<p class="hint">Showing 12 of ${cmp.changedOrders.length} changed orders.</p>` : ''}`;
}

function runCompare() {
  const botX = botById($('compare-x').value);
  const botY = botById($('compare-y').value);
  state.comparison = compareVersions(botX, botY, [BOTS[0], BOTS[1], BOTS[3]], [5, 6, 7]);
  renderCompare();
}

/** The developer page: the bot interface, plus JSON export and import of a duel log. */
export function renderDev() {
  $('dev-body').innerHTML = `
    <h3>Bot interface</h3>
    <p class="hint">A bot is a JavaScript object with a <code>bid(order, ctx)</code> function. It sees the order size, the price ceiling and its own remaining capacity — never the rival's bid. It returns one hidden integer bid, or <code>null</code> to pass.</p>
    <pre><code>// order: { size, ceiling, cost }   cost = 3 points per capacity unit
// ctx: { capacityLeft, ordersLeft, scoreDiff, leg, rng }
const MyBot = {
  id: 'my-bot', name: 'MyBot', version: '1.0',
  bid(order, ctx) {
    if (order.ceiling - order.cost < 4) return null; // save capacity
    return order.cost + 1; // lowest bid above cost
  },
};</code></pre>
    <h3>Export / import a duel log</h3>
    <p class="hint"><code>exportDuelLog(log)</code> writes the full duel log as JSON; <code>importDuelLog(json)</code> reads one back and opens it in the Replay tab. The log holds the seed, both bots, every bid and the hash — replaying it needs nothing else.</p>
    <div class="devgrid">
      <div><button id="export-btn">Export current duel ↓</button><textarea id="export-box" rows="8" readonly placeholder="Run a duel in the Arena tab, then export it here."></textarea></div>
      <div><button id="import-btn">Import into Replay ↑</button><textarea id="import-box" rows="8" placeholder="Paste an exported duel log JSON here."></textarea></div>
    </div>`;
  $('export-btn').onclick = () => {
    const duel = state.duel ?? state.replayDuel;
    $('export-box').value = duel ? exportDuelLog(duel) : 'No duel yet — run one in the Arena tab first.';
  };
  $('import-btn').onclick = () => {
    try {
      state.replayDuel = importDuelLog($('import-box').value);
      state.replayStep = 0;
      showTab('replay');
      renderReplay();
    } catch (err) {
      $('import-box').value = `Import failed: ${err.message}`;
    }
  };
}

export function showTab(name) {
  for (const tab of TABS) {
    $(`tab-${tab}`).classList.toggle('active', tab === name);
    $(`screen-${tab}`).classList.toggle('active', tab === name);
  }
  if (name === 'arena') renderArena();
  if (name === 'replay') renderReplay();
  if (name === 'board') renderBoard();
  if (name === 'compare') renderCompare();
  if (name === 'dev') renderDev();
}

/** Wire up the controls once the page loads. */
export function initApp() {
  $('bot-a').innerHTML = botOptions('sprint');
  $('bot-b').innerHTML = botOptions('marge');
  $('replay-bot-a').innerHTML = botOptions('taktik');
  $('replay-bot-b').innerHTML = botOptions('zufall-fix');
  $('compare-x').innerHTML = '<option value="taktik">Taktik v1.0</option>';
  $('compare-y').innerHTML = '<option value="taktik-2.0">Taktik v2.0</option>';
  for (const tab of TABS) $(`tab-${tab}`).onclick = () => showTab(tab);
  $('new-duel-btn').onclick = newDuel;
  $('play-btn').onclick = togglePlay;
  $('step-btn').onclick = () => { stopPlaying(); stepForward(); };
  $('back-btn').onclick = () => { stopPlaying(); stepBack(); };
  $('run-end-btn').onclick = () => { stopPlaying(); if (!state.duel) newDuel(); state.leg = 1; state.order = ORDERS_PER_DUEL - 1; renderArena(); };
  $('load-replay-btn').onclick = loadReplay;
  $('run-compare-btn').onclick = runCompare;
  state.duel = playDuel(BOTS[0], BOTS[1], 42);
  renderArena();
  renderBoard();
}
