'use strict';

// ── Difficulty presets ──────────────────────────────────────────────────────
const PRESETS = {
  beginner:     { cols: 9,  rows: 9,  mines: 10 },
  intermediate: { cols: 16, rows: 16, mines: 40 },
  expert:       { cols: 30, rows: 16, mines: 99 },
};

// ── State ───────────────────────────────────────────────────────────────────
let config = { ...PRESETS.beginner };
let board = [];        // 2-D array of cell objects
let gameState = 'idle'; // idle | playing | won | lost
let timerInterval = null;
let elapsedSeconds = 0;
let firstClick = true;
let flagCount = 0;

// ── DOM refs ─────────────────────────────────────────────────────────────────
const boardEl       = document.getElementById('board');
const mineCounterEl = document.getElementById('mine-counter');
const timerEl       = document.getElementById('timer');
const faceBtnEl     = document.getElementById('face-btn');
const menuItem      = document.getElementById('menu-game');
const dropdown      = document.getElementById('dropdown-game');

// ── Helpers ──────────────────────────────────────────────────────────────────
function pad3(n) {
  return String(Math.min(Math.max(n, 0), 999)).padStart(3, '0');
}

function idx(row, col) {
  return row * config.cols + col;
}

function inBounds(row, col) {
  return row >= 0 && row < config.rows && col >= 0 && col < config.cols;
}

function neighbours(row, col) {
  const result = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = row + dr, nc = col + dc;
      if (inBounds(nr, nc)) result.push([nr, nc]);
    }
  }
  return result;
}

// ── Timer ────────────────────────────────────────────────────────────────────
function startTimer() {
  clearInterval(timerInterval);
  elapsedSeconds = 0;
  timerEl.textContent = '000';
  timerInterval = setInterval(() => {
    elapsedSeconds = Math.min(elapsedSeconds + 1, 999);
    timerEl.textContent = pad3(elapsedSeconds);
  }, 1000);
}

function stopTimer() {
  clearInterval(timerInterval);
}

// ── Board initialisation ──────────────────────────────────────────────────────
function createBoard() {
  board = [];
  for (let r = 0; r < config.rows; r++) {
    board.push([]);
    for (let c = 0; c < config.cols; c++) {
      board[r].push({ mine: false, revealed: false, flagged: false, adjacent: 0 });
    }
  }
}

function placeMines(safeRow, safeCol) {
  const safe = new Set();
  // Safe zone: the clicked cell and its neighbours
  for (const [nr, nc] of [[safeRow, safeCol], ...neighbours(safeRow, safeCol)]) {
    safe.add(idx(nr, nc));
  }

  let placed = 0;
  while (placed < config.mines) {
    const r = Math.floor(Math.random() * config.rows);
    const c = Math.floor(Math.random() * config.cols);
    const i = idx(r, c);
    if (!board[r][c].mine && !safe.has(i)) {
      board[r][c].mine = true;
      placed++;
    }
  }

  // Count adjacent mines
  for (let r = 0; r < config.rows; r++) {
    for (let c = 0; c < config.cols; c++) {
      if (board[r][c].mine) continue;
      board[r][c].adjacent = neighbours(r, c).filter(([nr, nc]) => board[nr][nc].mine).length;
    }
  }
}

// ── Rendering ─────────────────────────────────────────────────────────────────
function renderBoard() {
  boardEl.style.gridTemplateColumns = `repeat(${config.cols}, 30px)`;
  boardEl.innerHTML = '';

  for (let r = 0; r < config.rows; r++) {
    for (let c = 0; c < config.cols; c++) {
      const el = document.createElement('div');
      el.className = 'cell';
      el.dataset.row = r;
      el.dataset.col = c;

      el.addEventListener('click', onLeftClick);
      el.addEventListener('contextmenu', onRightClick);
      el.addEventListener('dblclick', onDoubleClick);

      boardEl.appendChild(el);
    }
  }
  updateAllCells();
}

function cellEl(r, c) {
  return boardEl.children[idx(r, c)];
}

function updateCell(r, c) {
  const cell = board[r][c];
  const el = cellEl(r, c);
  el.className = 'cell';
  el.textContent = '';
  delete el.dataset.n;

  if (cell.flagged && !cell.revealed) {
    el.classList.add('flagged');
    el.textContent = '🚩';
  } else if (!cell.revealed) {
    // Unrevealed — default style
  } else {
    el.classList.add('revealed');
    if (cell.mine) {
      el.textContent = '💣';
    } else if (cell.adjacent > 0) {
      el.textContent = cell.adjacent;
      el.dataset.n = cell.adjacent;
    }
  }
}

function updateAllCells() {
  for (let r = 0; r < config.rows; r++) {
    for (let c = 0; c < config.cols; c++) {
      updateCell(r, c);
    }
  }
}

function updateCounter() {
  mineCounterEl.textContent = pad3(config.mines - flagCount);
}

// ── Game logic ────────────────────────────────────────────────────────────────
function reveal(r, c) {
  const cell = board[r][c];
  if (cell.revealed || cell.flagged) return;
  cell.revealed = true;
  updateCell(r, c);

  if (cell.adjacent === 0 && !cell.mine) {
    for (const [nr, nc] of neighbours(r, c)) {
      reveal(nr, nc);
    }
  }
}

function revealAllMines(hitRow, hitCol) {
  for (let r = 0; r < config.rows; r++) {
    for (let c = 0; c < config.cols; c++) {
      const cell = board[r][c];
      const el = cellEl(r, c);
      if (cell.mine) {
        if (!cell.flagged) {
          cell.revealed = true;
          updateCell(r, c);
        }
      } else if (cell.flagged) {
        // Wrong flag
        el.textContent = '❌';
      }
    }
  }
  // Highlight the mine that was hit
  if (hitRow !== undefined) {
    cellEl(hitRow, hitCol).classList.add('mine-hit');
  }
}

function checkWin() {
  for (let r = 0; r < config.rows; r++) {
    for (let c = 0; c < config.cols; c++) {
      const cell = board[r][c];
      if (!cell.mine && !cell.revealed) return false;
    }
  }
  return true;
}

function triggerWin() {
  gameState = 'won';
  stopTimer();
  faceBtnEl.textContent = '😎';
  // Auto-flag remaining mines
  for (let r = 0; r < config.rows; r++) {
    for (let c = 0; c < config.cols; c++) {
      if (board[r][c].mine && !board[r][c].flagged) {
        board[r][c].flagged = true;
        flagCount++;
        updateCell(r, c);
      }
    }
  }
  updateCounter();
  showOverlay('🎉 You Win!');
}

function triggerLoss(r, c) {
  gameState = 'lost';
  stopTimer();
  faceBtnEl.textContent = '😵';
  revealAllMines(r, c);
  showOverlay('💥 Game Over');
}

// ── Overlay ───────────────────────────────────────────────────────────────────
function showOverlay(message) {
  // Remove existing overlay if any
  const existing = boardEl.parentElement.querySelector('.overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.className = 'overlay visible';
  overlay.innerHTML = `<span>${message}</span><button id="overlay-new">Play Again</button>`;
  boardEl.parentElement.appendChild(overlay);

  document.getElementById('overlay-new').addEventListener('click', newGame);
}

// ── Event handlers ────────────────────────────────────────────────────────────
function onLeftClick(e) {
  if (gameState === 'won' || gameState === 'lost') return;

  const r = +e.currentTarget.dataset.row;
  const c = +e.currentTarget.dataset.col;
  const cell = board[r][c];

  if (cell.revealed || cell.flagged) return;

  if (firstClick) {
    firstClick = false;
    placeMines(r, c);
    gameState = 'playing';
    startTimer();
  }

  if (cell.mine) {
    cell.revealed = true;
    triggerLoss(r, c);
    return;
  }

  reveal(r, c);

  if (checkWin()) {
    triggerWin();
  }
}

function onRightClick(e) {
  e.preventDefault();
  if (gameState === 'won' || gameState === 'lost') return;
  if (gameState === 'idle') return;

  const r = +e.currentTarget.dataset.row;
  const c = +e.currentTarget.dataset.col;
  const cell = board[r][c];

  if (cell.revealed) return;

  cell.flagged = !cell.flagged;
  flagCount += cell.flagged ? 1 : -1;
  updateCell(r, c);
  updateCounter();
}

function onDoubleClick(e) {
  // Chord: if a revealed number cell is double-clicked and its flag count
  // matches the adjacent mine count, reveal all unflagged neighbours.
  if (gameState !== 'playing') return;

  const r = +e.currentTarget.dataset.row;
  const c = +e.currentTarget.dataset.col;
  const cell = board[r][c];

  if (!cell.revealed || cell.adjacent === 0) return;

  const nbrs = neighbours(r, c);
  const flags = nbrs.filter(([nr, nc]) => board[nr][nc].flagged).length;
  if (flags !== cell.adjacent) return;

  let hitMine = false;
  let hitR, hitC;
  for (const [nr, nc] of nbrs) {
    const nb = board[nr][nc];
    if (!nb.flagged && !nb.revealed) {
      if (nb.mine) {
        hitMine = true;
        hitR = nr; hitC = nc;
        nb.revealed = true;
      } else {
        reveal(nr, nc);
      }
    }
  }

  if (hitMine) {
    triggerLoss(hitR, hitC);
    return;
  }

  if (checkWin()) triggerWin();
}

// ── New game / reset ──────────────────────────────────────────────────────────
function newGame() {
  stopTimer();
  timerEl.textContent = '000';
  flagCount = 0;
  firstClick = true;
  gameState = 'idle';
  faceBtnEl.textContent = '🙂';

  // Remove overlay
  const overlay = boardEl.parentElement.querySelector('.overlay');
  if (overlay) overlay.remove();

  createBoard();
  renderBoard();
  updateCounter();
}

// ── Menu / dropdown ───────────────────────────────────────────────────────────
menuItem.addEventListener('click', (e) => {
  e.stopPropagation();
  menuItem.classList.toggle('open');
  dropdown.classList.toggle('visible');
});

document.addEventListener('click', () => {
  menuItem.classList.remove('open');
  dropdown.classList.remove('visible');
});

dropdown.addEventListener('click', (e) => {
  const action = e.target.dataset.action;
  if (!action) return;

  if (action === 'new') {
    newGame();
  } else if (PRESETS[action]) {
    config = { ...PRESETS[action] };
    newGame();
  }
  dropdown.classList.remove('visible');
  menuItem.classList.remove('open');
});

faceBtnEl.addEventListener('click', newGame);

// ── Boot ──────────────────────────────────────────────────────────────────────
newGame();
