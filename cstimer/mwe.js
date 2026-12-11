const cubeSelect = document.getElementById('cubeType');
const genBtn = document.getElementById('genBtn');
const scrambleEl = document.getElementById('scramble');
const cubeNetEl = document.getElementById('cubeNet');
const timerDisplay = document.getElementById('timer');
const diffBadge = document.getElementById('diffBadge');
const recordBanner = document.getElementById('recordBanner');
const btn = document.getElementById('btn');
const plus2CurrentBtn = document.getElementById('plus2CurrentBtn');
const dnfCurrentBtn = document.getElementById('dnfCurrentBtn');
const historyList = document.getElementById('historyList');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');

const curTimeEl = document.getElementById('curTime');
const bestTimeEl = document.getElementById('bestTime');
const curMo3El = document.getElementById('curMo3');
const bestMo3El = document.getElementById('bestMo3');
const curAo5El = document.getElementById('curAo5');
const bestAo5El = document.getElementById('bestAo5');
const curAo12El = document.getElementById('curAo12');
const bestAo12El = document.getElementById('bestAo12');
const solveCountEl = document.getElementById('solveCount');
const meanTimeEl = document.getElementById('meanTime');
const liveAo5El = document.getElementById('liveAo5');
const liveAo12El = document.getElementById('liveAo12');

const SUPPORTED_CUBES = ['2x2', '3x3', '4x4', '5x5', '6x6', '7x7', 'pyraminx', 'megaminx'];
const FACES_2X2 = ['U', 'R', 'F'];
const FACES_3X3 = ['U', 'D', 'R', 'L', 'F', 'B'];
const FACES_BIG_2 = ['U', 'D', 'R', 'L', 'F', 'B', 'Uw', 'Dw', 'Rw', 'Lw', 'Fw', 'Bw'];
const FACES_BIG_3 = [
  'U', 'D', 'R', 'L', 'F', 'B',
  'Uw', 'Dw', 'Rw', 'Lw', 'Fw', 'Bw',
  '3Uw', '3Dw', '3Rw', '3Lw', '3Fw', '3Bw'
];
const PYRA_MOVES = ['U', 'R', 'L', 'B'];
const PYRA_TIPS = ['u', 'r', 'l', 'b'];
const MODIFIERS = ['', "'"];
const CUBE_MODIFIERS = ['', "'", '2'];
const OPPOSITE = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };

const SESSION_KEY = 'wassaqwCubeSessionState';
const SOLVES_KEY = 'cubeSolves';

let startTime = 0;
let intervalId = null;
let step = 0; // 0 - готов, 1 - идёт, 2 - стоп
let holdingSpace = false;
let currentScramble = '';
let isRecordVisible = false;
let lastDiffText = '';
let lastDiffSlower = false;

let solves = (JSON.parse(localStorage.getItem(SOLVES_KEY)) || []).map(s => ({
  cube: s.cube,
  rawTime: typeof s.rawTime === 'number' ? s.rawTime : Number(s.time),
  penalty: s.penalty || 'none',
  scramble: s.scramble || ''
}));

function saveSolves() {
  localStorage.setItem(SOLVES_KEY, JSON.stringify(solves));
}

function saveSessionState() {
  const session = {
    cubeType: cubeSelect.value,
    currentScramble,
    timerText: timerDisplay.textContent,
    step: step === 1 ? 0 : step,
    isRecordVisible,
    lastDiffText,
    lastDiffSlower
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

function loadSessionState() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}

function getEffectiveTime(solve) {
  if (solve.penalty === 'dnf') return Infinity;
  if (solve.penalty === '+2') return Number((solve.rawTime + 2).toFixed(2));
  return Number(solve.rawTime.toFixed(2));
}

function formatSolveTime(solve) {
  if (!solve) return '-';
  if (solve.penalty === 'dnf') return 'DNF';
  const eff = getEffectiveTime(solve);
  return solve.penalty === '+2' ? `${eff.toFixed(2)}+` : eff.toFixed(2);
}

function formatNumeric(val) {
  if (val === null || val === undefined) return '-';
  if (!Number.isFinite(val)) return 'DNF';
  return Number(val).toFixed(2);
}

function setTimerColor(mode) {
  timerDisplay.classList.remove('ready', 'running');
  if (mode === 'ready') timerDisplay.classList.add('ready');
  if (mode === 'running') timerDisplay.classList.add('running');
}

function setDiffBadge(text = '', slower = false) {
  lastDiffText = text;
  lastDiffSlower = slower;
  diffBadge.textContent = text;
  diffBadge.classList.toggle('slower', slower);
}

function showRecordBanner(isRecord) {
  isRecordVisible = Boolean(isRecord);
  if (isRecordVisible) {
    recordBanner.textContent = 'ты побил рекорд';
    recordBanner.classList.add('show');
  } else {
    recordBanner.textContent = '';
    recordBanner.classList.remove('show');
  }
}

function getCubeSize(type) {
  return Number(type[0]) || 3;
}

function getBaseFace(move) {
  const match = move.match(/^[2-9]?([UDLRFB])w?$/);
  return match ? match[1] : move[0];
}

function generatePyraminxScramble() {
  const moves = [];
  let prev = null;
  for (let i = 0; i < 10; i++) {
    let face = PYRA_MOVES[Math.floor(Math.random() * PYRA_MOVES.length)];
    while (face === prev) {
      face = PYRA_MOVES[Math.floor(Math.random() * PYRA_MOVES.length)];
    }
    prev = face;
    const mod = MODIFIERS[Math.floor(Math.random() * MODIFIERS.length)];
    moves.push(face + mod);
  }
  PYRA_TIPS.forEach(tip => {
    if (Math.random() < 0.7) {
      const mod = MODIFIERS[Math.floor(Math.random() * MODIFIERS.length)];
      moves.push(tip + mod);
    }
  });
  return moves.join(' ');
}

function generateMegaminxScramble() {
  const lines = [];
  for (let r = 0; r < 7; r++) {
    const seq = [];
    for (let k = 0; k < 5; k++) {
      const dir = Math.random() < 0.5 ? '++' : '--';
      seq.push((k % 2 === 0 ? 'R' : 'D') + dir);
    }
    const endMove = Math.random() < 0.5 ? 'U' : "U'";
    lines.push(`${seq.join(' ')} ${endMove}`);
  }
  return lines.join(' / ');
}

function generateCubeScramble(type) {
  const configMap = {
    '2x2': { faces: FACES_2X2, length: 9, is2x2: true },
    '3x3': { faces: FACES_3X3, length: 20, is2x2: false },
    '4x4': { faces: FACES_BIG_2, length: 40, is2x2: false },
    '5x5': { faces: FACES_BIG_2, length: 60, is2x2: false },
    '6x6': { faces: FACES_BIG_3, length: 80, is2x2: false },
    '7x7': { faces: FACES_BIG_3, length: 100, is2x2: false }
  };
  const { faces, length, is2x2 } = configMap[type] || configMap['3x3'];
  const moves = [];
  let prevMove = null;
  let prevAxisOpposite = false;

  while (moves.length < length) {
    const face = faces[Math.floor(Math.random() * faces.length)];
    if (face === prevMove) continue;

    const base = getBaseFace(face);
    const prevBase = prevMove ? getBaseFace(prevMove) : null;

    if (!is2x2 && prevBase && OPPOSITE[base] === prevBase && prevAxisOpposite) continue;

    const mod = CUBE_MODIFIERS[Math.floor(Math.random() * CUBE_MODIFIERS.length)];
    moves.push(face + mod);

    prevAxisOpposite = Boolean(prevBase && OPPOSITE[base] === prevBase);
    prevMove = face;
  }

  return moves.join(' ');
}

function generateScramble(type) {
  if (type === 'pyraminx') return generatePyraminxScramble();
  if (type === 'megaminx') return generateMegaminxScramble();
  return generateCubeScramble(type);
}

function createSolvedCube(size) {
  const count = size * size;
  return {
    U: Array(count).fill('U'),
    D: Array(count).fill('D'),
    F: Array(count).fill('F'),
    B: Array(count).fill('B'),
    R: Array(count).fill('R'),
    L: Array(count).fill('L')
  };
}

function rotateFaceCW(arr, size) {
  const res = Array(size * size);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      res[c * size + (size - 1 - r)] = arr[r * size + c];
    }
  }
  return res;
}

function idx(r, c, n) {
  return r * n + c;
}

function rowCoords(r, n, reverse = false) {
  const coords = [];
  for (let c = 0; c < n; c++) {
    coords.push([r, reverse ? n - 1 - c : c]);
  }
  return coords;
}

function colCoords(c, n, reverse = false) {
  const coords = [];
  for (let r = 0; r < n; r++) {
    coords.push([reverse ? n - 1 - r : r, c]);
  }
  return coords;
}

function getLayerStrips(baseFace, depth, n) {
  const last = n - 1;
  switch (baseFace) {
    case 'U':
      return [
        ['B', rowCoords(depth, n, true)],
        ['R', rowCoords(depth, n, true)],
        ['F', rowCoords(depth, n, true)],
        ['L', rowCoords(depth, n, true)]
      ];
    case 'D':
      return [
        ['F', rowCoords(last - depth, n, false)],
        ['R', rowCoords(last - depth, n, false)],
        ['B', rowCoords(last - depth, n, false)],
        ['L', rowCoords(last - depth, n, false)]
      ];
    case 'F':
      return [
        ['U', rowCoords(last - depth, n, false)],
        ['R', colCoords(depth, n, false)],
        ['D', rowCoords(depth, n, true)],
        ['L', colCoords(last - depth, n, true)]
      ];
    case 'B':
      return [
        ['U', rowCoords(depth, n, true)],
        ['L', colCoords(depth, n, false)],
        ['D', rowCoords(last - depth, n, false)],
        ['R', colCoords(last - depth, n, true)]
      ];
    case 'R':
      return [
        ['U', colCoords(last - depth, n, true)],
        ['B', colCoords(depth, n, false)],
        ['D', colCoords(last - depth, n, true)],
        ['F', colCoords(last - depth, n, true)]
      ];
    case 'L':
      return [
        ['U', colCoords(depth, n, false)],
        ['F', colCoords(depth, n, false)],
        ['D', colCoords(depth, n, false)],
        ['B', colCoords(last - depth, n, true)]
      ];
    default:
      return [];
  }
}

function cycleLayer(state, baseFace, depth, n) {
  const strips = getLayerStrips(baseFace, depth, n);
  const saved = strips.map(([face, coords]) => coords.map(([r, c]) => state[face][idx(r, c, n)]));

  for (let i = 0; i < 4; i++) {
    const [targetFace, targetCoords] = strips[(i + 1) % 4];
    const values = saved[i];
    targetCoords.forEach(([r, c], pos) => {
      state[targetFace][idx(r, c, n)] = values[pos];
    });
  }
}

function turnCW(state, moveToken, n) {
  const match = moveToken.match(/^([2-9])?([UDLRFB])(w)?$/);
  if (!match) return;

  const explicitDepth = match[1] ? Number(match[1]) : null;
  const baseFace = match[2];
  const isWide = Boolean(match[3]) || Boolean(explicitDepth);

  if (!isWide || explicitDepth === 1) {
    state[baseFace] = rotateFaceCW(state[baseFace], n);
    cycleLayer(state, baseFace, 0, n);
    return;
  }

  const layersCount = explicitDepth || Math.min(2, n);
  for (let d = 0; d < layersCount; d++) {
    if (d === 0) {
      state[baseFace] = rotateFaceCW(state[baseFace], n);
    }
    cycleLayer(state, baseFace, d, n);
  }
}

function applyScrambleToCube(scrambleStr, type) {
  const size = getCubeSize(type);
  const state = createSolvedCube(size);
  const moves = scrambleStr.trim().split(/\s+/).filter(Boolean);

  moves.forEach(move => {
    const match = move.match(/^([2-9]?[UDLRFB]w?)('|2)?$/);
    if (!match) return;

    const faceToken = match[1];
    const mod = match[2] || '';
    const turns = mod === '2' ? 2 : mod === "'" ? 3 : 1;

    for (let i = 0; i < turns; i++) {
      turnCW(state, faceToken, size);
    }
  });

  return { state, size };
}

function renderCubeGridNet(scrambleStr, type) {
  cubeNetEl.className = '';
  const { state, size } = applyScrambleToCube(scrambleStr, type);
  cubeNetEl.innerHTML = '';

  ['U', 'L', 'F', 'R', 'B', 'D'].forEach(face => {
    const faceDiv = document.createElement('div');
    faceDiv.className = `face-grid size-${size} face-${face}`;

    state[face].forEach(colorCode => {
      const cell = document.createElement('div');
      cell.className = `sticker color-${colorCode}`;
      faceDiv.appendChild(cell);
    });

    cubeNetEl.appendChild(faceDiv);
  });
}

function renderPyraminxNet(scrambleStr) {
  cubeNetEl.className = 'pyraminx-mode';
  const palette = ['#ffd500', '#009e60', '#c41e3a', '#0051ba'];
  const tokens = scrambleStr.trim().split(/\s+/).filter(Boolean);

  const faceColors = palette.map((baseColor, fIdx) => {
    const cells = Array(9).fill(baseColor);
    tokens.forEach((tok, idxTok) => {
      const ch = tok[0].toLowerCase();
      if ((ch === 'u' && fIdx === 0) || (ch === 'l' && fIdx === 1) || (ch === 'r' && fIdx === 2) || (ch === 'b' && fIdx === 3)) {
        const shift = tok.includes("'") ? 2 : 1;
        const nextCol = palette[(fIdx + shift) % palette.length];
        cells[(idxTok * 3) % 9] = nextCol;
        cells[(idxTok * 3 + 1) % 9] = nextCol;
      }
    });
    return cells;
  });

  const offsets = [
    [5, 6],
    [45, 74],
    [85, 74],
    [125, 74]
  ];

  const polys = faceColors.map((cells, fIdx) => {
    const [ox, oy] = offsets[fIdx];
    const flip = fIdx > 0;
    const pts = flip
      ? [
          [ox, oy - 62],
          [ox - 34, oy],
          [ox + 34, oy]
        ]
      : [
          [ox + 34, oy],
          [ox, oy + 62],
          [ox + 68, oy + 62]
        ];
    return `<polygon points="${pts.map(p => p.join(',')).join(' ')}" fill="${cells[4]}" stroke="#111" stroke-width="1.6"/>`;
  }).join('');

  cubeNetEl.innerHTML = `<svg class="pyra-svg" viewBox="0 0 170 105">${polys}</svg>`;
}

function renderMegaminxNet(scrambleStr) {
  cubeNetEl.className = 'megaminx-mode';
  const colors = [
    '#ffffff', '#0051ba', '#c41e3a', '#009e60', '#ffd500', '#ff5800',
    '#9333ea', '#14b8a6', '#f472b6', '#a3e635', '#60a5fa', '#64748b'
  ];
  const plusCount = (scrambleStr.match(/\+\+/g) || []).length;
  const minusCount = (scrambleStr.match(/--/g) || []).length;
  const shift = (plusCount - minusCount) % colors.length;

  function pentagonPoints(cx, cy, r) {
    const list = [];
    for (let i = 0; i < 5; i++) {
      const angle = (-90 + i * 72) * (Math.PI / 180);
      list.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
    }
    return list.join(' ');
  }

  const centers = [
    [55, 58, 22],
    [55, 22, 13],
    [88, 44, 13],
    [76, 84, 13],
    [34, 84, 13],
    [22, 44, 13],
    [162, 58, 22],
    [162, 22, 13],
    [195, 44, 13],
    [183, 84, 13],
    [141, 84, 13],
    [129, 44, 13]
  ];

  const shapes = centers.map(([cx, cy, r], i) => {
    const idxColor = ((i + shift) % colors.length + colors.length) % colors.length;
    return `<polygon points="${pentagonPoints(cx, cy, r)}" fill="${colors[idxColor]}" stroke="#111" stroke-width="1.3"/>`;
  }).join('');

  cubeNetEl.innerHTML = `<svg class="mega-svg" viewBox="0 0 220 120">${shapes}</svg>`;
}

function renderVisualNet(scrambleStr, type) {
  if (type === 'pyraminx') {
    renderPyraminxNet(scrambleStr);
  } else if (type === 'megaminx') {
    renderMegaminxNet(scrambleStr);
  } else {
    renderCubeGridNet(scrambleStr, type);
  }
}

function renderScramble(existingScramble = null) {
  currentScramble = existingScramble || generateScramble(cubeSelect.value);
  scrambleEl.textContent = currentScramble;
  renderVisualNet(currentScramble, cubeSelect.value);
  saveSessionState();
}

function calcMo3(windowNewestFirst) {
  if (windowNewestFirst.length < 3) return null;
  const vals = windowNewestFirst.slice(0, 3).map(getEffectiveTime);
  if (vals.some(v => !Number.isFinite(v))) return Infinity;
  return (vals[0] + vals[1] + vals[2]) / 3;
}

function calcTrimmedAvg(windowNewestFirst, size) {
  if (windowNewestFirst.length < size) return null;
  const vals = windowNewestFirst.slice(0, size).map(getEffectiveTime);
  const dnfCount = vals.filter(v => !Number.isFinite(v)).length;
  if (dnfCount >= 2) return Infinity;
  const sorted = [...vals].sort((a, b) => a - b);
  const middle = sorted.slice(1, size - 1);
  return middle.reduce((acc, v) => acc + v, 0) / middle.length;
}

function calcBestFinite(arr) {
  const finite = arr.filter(v => typeof v === 'number' && Number.isFinite(v));
  if (!finite.length) return null;
  return Math.min(...finite);
}

function calcSessionMean(filteredNewestFirst) {
  const finite = filteredNewestFirst
    .map(getEffectiveTime)
    .filter(v => Number.isFinite(v));
  if (!finite.length) return '-';
  return (finite.reduce((a, b) => a + b, 0) / finite.length).toFixed(2);
}

function syncQuickPenaltyButtons() {
  const currentCube = cubeSelect.value;
  const latestSolve = solves.find(s => s.cube === currentCube);
  plus2CurrentBtn.classList.toggle('active-plus2', Boolean(latestSolve && latestSolve.penalty === '+2'));
  dnfCurrentBtn.classList.toggle('active-dnf', Boolean(latestSolve && latestSolve.penalty === 'dnf'));
}

function togglePenalty(originalIndex, type) {
  const target = solves[originalIndex];
  if (!target) return;

  target.penalty = target.penalty === type ? 'none' : type;
  saveSolves();
  renderHistory();
}

function renderHistory() {
  const currentCube = cubeSelect.value;
  const filtered = solves
    .map((item, originalIndex) => ({ ...item, originalIndex }))
    .filter(item => item.cube === currentCube);

  const validCount = filtered.filter(s => s.penalty !== 'dnf').length;
  solveCountEl.textContent = `${validCount}/${filtered.length}`;
  meanTimeEl.textContent = calcSessionMean(filtered);

  const latestSolve = filtered[0] || null;
  const allEff = filtered.map(getEffectiveTime);
  const bestSingle = calcBestFinite(allEff);

  const mo3Values = [];
  const ao5Values = [];
  const ao12Values = [];

  for (let i = 0; i < filtered.length; i++) {
    const slice = filtered.slice(i);
    mo3Values.push(calcMo3(slice));
    ao5Values.push(calcTrimmedAvg(slice, 5));
    ao12Values.push(calcTrimmedAvg(slice, 12));
  }

  curTimeEl.textContent = latestSolve ? formatSolveTime(latestSolve) : '-';
  bestTimeEl.textContent = bestSingle !== null ? formatNumeric(bestSingle) : '-';

  curMo3El.textContent = formatNumeric(mo3Values[0]);
  bestMo3El.textContent = formatNumeric(calcBestFinite(mo3Values));

  curAo5El.textContent = formatNumeric(ao5Values[0]);
  bestAo5El.textContent = formatNumeric(calcBestFinite(ao5Values));

  curAo12El.textContent = formatNumeric(ao12Values[0]);
  bestAo12El.textContent = formatNumeric(calcBestFinite(ao12Values));

  liveAo5El.textContent = formatNumeric(ao5Values[0]);
  liveAo12El.textContent = formatNumeric(ao12Values[0]);

  syncQuickPenaltyButtons();

  historyList.innerHTML = '';

  filtered.forEach((solve, idx) => {
    const li = document.createElement('li');
    li.className = 'solve-item';

    const idxSpan = document.createElement('span');
    idxSpan.className = 'solve-idx';
    idxSpan.textContent = filtered.length - idx;
    idxSpan.title = `Кликни, чтобы удалить #${filtered.length - idx}`;
    idxSpan.addEventListener('click', () => {
      solves.splice(solve.originalIndex, 1);
      saveSolves();
      renderHistory();
    });

    const timeSpan = document.createElement('span');
    const eff = getEffectiveTime(solve);
    const isBest = bestSingle !== null && Number.isFinite(eff) && eff === bestSingle;
    timeSpan.className = `solve-time${isBest ? ' best-val' : ''}`;
    timeSpan.textContent = formatSolveTime(solve);
    timeSpan.title = `Скрамбл: ${solve.scramble} | Клик: +2`;
    timeSpan.addEventListener('click', () => togglePenalty(solve.originalIndex, '+2'));

    const ao5Span = document.createElement('span');
    ao5Span.className = 'solve-sub';
    ao5Span.textContent = formatNumeric(ao5Values[idx]);

    const ao12Span = document.createElement('span');
    ao12Span.className = 'solve-sub';
    ao12Span.textContent = formatNumeric(ao12Values[idx]);

    li.append(idxSpan, timeSpan, ao5Span, ao12Span);
    historyList.appendChild(li);
  });
}

function startTimer() {
  showRecordBanner(false);
  setDiffBadge('', false);
  startTime = performance.now();
  setTimerColor('running');
  intervalId = setInterval(() => {
    const elapsed = (performance.now() - startTime) / 1000;
    timerDisplay.textContent = elapsed.toFixed(2);
  }, 10);

  btn.textContent = 'Стоп';
  step = 1;
}

function stopTimer() {
  clearInterval(intervalId);
  setTimerColor(null);
  const finalTime = Number(((performance.now() - startTime) / 1000).toFixed(2));
  timerDisplay.textContent = finalTime.toFixed(2);

  const prevValidTimes = solves
    .filter(s => s.cube === cubeSelect.value)
    .map(getEffectiveTime)
    .filter(t => Number.isFinite(t));

  const prevBest = prevValidTimes.length > 0 ? Math.min(...prevValidTimes) : null;
  const isNewRecord = prevBest !== null && finalTime < prevBest;
  showRecordBanner(isNewRecord);

  if (prevBest !== null) {
    const diff = Number((finalTime - prevBest).toFixed(2));
    if (diff < 0) {
      setDiffBadge(`(${diff.toFixed(2)})`, false);
    } else {
      setDiffBadge(`(+${diff.toFixed(2)})`, true);
    }
  } else {
    setDiffBadge('', false);
  }

  solves.unshift({
    cube: cubeSelect.value,
    rawTime: finalTime,
    penalty: 'none',
    scramble: currentScramble
  });
  saveSolves();
  renderHistory();

  btn.textContent = 'Сброс';
  step = 2;
  renderScramble();
}

function resetTimer() {
  setTimerColor(null);
  showRecordBanner(false);
  setDiffBadge('', false);
  timerDisplay.textContent = '0.00';
  btn.textContent = 'Старт';
  step = 0;
  saveSessionState();
}

plus2CurrentBtn.addEventListener('click', () => {
  const idxSolve = solves.findIndex(s => s.cube === cubeSelect.value);
  if (idxSolve !== -1) togglePenalty(idxSolve, '+2');
});

dnfCurrentBtn.addEventListener('click', () => {
  const idxSolve = solves.findIndex(s => s.cube === cubeSelect.value);
  if (idxSolve !== -1) togglePenalty(idxSolve, 'dnf');
});

btn.addEventListener('click', () => {
  if (step === 0) startTimer();
  else if (step === 1) stopTimer();
  else if (step === 2) resetTimer();
});

document.addEventListener('keydown', (e) => {
  if (e.code !== 'Space') return;
  e.preventDefault();
  if (e.repeat) return;

  if (step === 0) {
    holdingSpace = true;
    setTimerColor('ready');
  } else if (step === 1) {
    stopTimer();
  } else if (step === 2) {
    resetTimer();
    holdingSpace = true;
    setTimerColor('ready');
  }
});

document.addEventListener('keyup', (e) => {
  if (e.code !== 'Space') return;
  e.preventDefault();

  if (holdingSpace && step === 0) {
    holdingSpace = false;
    startTimer();
  }
});

genBtn.addEventListener('click', () => renderScramble());

cubeSelect.addEventListener('change', () => {
  showRecordBanner(false);
  setDiffBadge('', false);
  timerDisplay.textContent = '0.00';
  btn.textContent = 'Старт';
  step = 0;
  renderScramble();
  renderHistory();
});

clearHistoryBtn.addEventListener('click', () => {
  solves = solves.filter(s => s.cube !== cubeSelect.value);
  saveSolves();
  showRecordBanner(false);
  setDiffBadge('', false);
  saveSessionState();
  renderHistory();
});

function initApp() {
  const savedSession = loadSessionState();

  if (savedSession) {
    if (SUPPORTED_CUBES.includes(savedSession.cubeType)) {
      cubeSelect.value = savedSession.cubeType;
    }

    if (savedSession.timerText) {
      timerDisplay.textContent = savedSession.timerText;
    }

    if (savedSession.step === 2) {
      step = 2;
      btn.textContent = 'Сброс';
    } else {
      step = 0;
      btn.textContent = 'Старт';
    }

    setDiffBadge(savedSession.lastDiffText || '', Boolean(savedSession.lastDiffSlower));
    showRecordBanner(savedSession.isRecordVisible);
    renderScramble(savedSession.currentScramble || null);
  } else {
    renderScramble();
  }

  renderHistory();
}

initApp();