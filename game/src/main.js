// Boot: ?shot=arena|replay|board|compare stages a fixed scene for a screenshot and
// sets window.__shotReady once it is painted; otherwise the interactive app runs.
import { BOTS, TaktikV2, botById } from './bots.js';
import { ORDERS_PER_DUEL, playDuel, compareVersions, computeLeaderboard } from './engine.js';
import { initApp, renderArena, renderBoard, renderCompare, renderReplay, showTab, state } from './app.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 42;

function stageShot(name) {
  if (name === 'replay') {
    state.replayDuel = playDuel(botById('taktik'), botById('zufall-fix'), 7);
    state.replayStep = 17;
    showTab('replay');
    renderReplay();
  } else if (name === 'board') {
    state.board = computeLeaderboard(BOTS);
    showTab('board');
    renderBoard();
  } else if (name === 'compare') {
    state.comparison = compareVersions(botById('taktik'), TaktikV2, [BOTS[0], BOTS[1], BOTS[3]], [5, 6, 7]);
    showTab('compare');
    renderCompare();
  } else {
    state.duel = playDuel(botById('sprint'), botById('marge'), seed);
    state.leg = 0;
    state.order = 11;
    showTab('arena');
    renderArena();
  }
  let painted = 0;
  function paint() {
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

initApp();
if (shot) stageShot(shot);
