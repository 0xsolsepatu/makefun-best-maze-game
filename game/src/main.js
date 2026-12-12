// Lantern of the Sunken Atrium — game state, input, sentries, and the counted run.
import { DEPTHS, generateMaze, isWall, findPath, key } from "./world.js";
import { drawGame, buttonsFor, VIEW, CELL } from "./render.js";
import { LanternAudio } from "./audio.js";
import { makeRandom } from "./random.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const audio = new LanternAudio();
const query = new URLSearchParams(location.search);
const shotMode = query.get("shot");
const baseSeed = Number(query.get("seed") || 20261212) >>> 0;

const state = {
  screen: "title",
  depth: 0,
  maze: null,
  player: { x: 1.5, y: 1.5, faceX: 1, walk: 0 },
  sentries: [],
  explored: new Set(),
  trail: [],
  chalk: true,
  time: 0,
  penalty: 0,
  steps: 0,
  shardsTaken: 0,
  flares: 3,
  stamina: 1,
  gateOpen: false,
  flarePulse: 0,
  message: "",
  messageUntil: 0,
  totalTime: 0,
  totalSteps: 0,
  totalPenalty: 0,
  grade: "B",
  started: false,
};

let keys = new Set();
let clickPath = [];
let lastCell = "";
let sentryRng = makeRandom(baseSeed ^ 0x5eed);
let invulnerableUntil = 0;

function say(text, now, holdMs = 2600) {
  state.message = text;
  state.messageUntil = now + holdMs;
}

function revealAround(cx, cy, radius) {
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) continue;
      if ((x - cx) ** 2 + (y - cy) ** 2 <= radius * radius + 2) {
        state.explored.add(key(x, y));
      }
    }
  }
}

function loadDepth(depth, keepTotals) {
  state.depth = depth;
  state.maze = generateMaze(depth, baseSeed);
  state.player = { x: state.maze.start.x + 0.5, y: state.maze.start.y + 0.5, faceX: 1, walk: 0 };
  state.explored = new Set();
  state.trail = [{ x: state.player.x, y: state.player.y }];
  state.time = 0;
  state.penalty = 0;
  state.steps = 0;
  state.shardsTaken = 0;
  state.flares = state.maze.spec.flares;
  state.stamina = 1;
  state.gateOpen = false;
  state.flarePulse = 0;
  state.started = false;
  clickPath = [];
  lastCell = key(state.maze.start.x, state.maze.start.y);
  state.sentries = state.maze.sentrySpawns.map((spawn, index) => ({
    x: spawn.x + 0.5, y: spawn.y + 0.5, path: [], wait: index * 0.7,
    stun: 0, phase: index * 1.7, speed: 1.55 + depth * 0.28,
  }));
  if (!keepTotals) {
    state.totalTime = 0;
    state.totalSteps = 0;
    state.totalPenalty = 0;
  }
  revealAround(state.maze.start.x, state.maze.start.y, 3);
}

function gradeFor(totalSeconds) {
  if (totalSeconds < 240) return "S";
  if (totalSeconds < 360) return "A";
  if (totalSeconds < 540) return "B";
  return "C";
}

function finishDepth(now) {
  state.totalTime += state.time + state.penalty;
  state.totalSteps += state.steps;
  state.totalPenalty += state.penalty;
  if (state.depth >= DEPTHS.length - 1) {
    state.grade = gradeFor(state.totalTime);
    state.screen = "won";
    audio.win();
  } else {
    state.screen = "depthDone";
    audio.gateOpen();
  }
  say("", now, 0);
}

function collectAtPlayer(now) {
  const cx = Math.floor(state.player.x);
  const cy = Math.floor(state.player.y);
  for (const shard of state.maze.shards) {
    if (!shard.taken && shard.x === cx && shard.y === cy) {
      shard.taken = true;
      state.shardsTaken += 1;
      audio.shard(state.shardsTaken);
      if (state.shardsTaken >= state.maze.shards.length) {
        state.gateOpen = true;
        audio.gateOpen();
        say("All shards gathered — the EXIT gate is open!", now, 3600);
        revealAround(state.maze.gate.x, state.maze.gate.y, 2);
      } else {
        say("Sun shard " + state.shardsTaken + " of " + state.maze.shards.length, now);
      }
    }
  }
  if (cx === state.maze.gate.x && cy === state.maze.gate.y) {
    if (state.gateOpen) finishDepth(now);
    else say("Barred. " + (state.maze.shards.length - state.shardsTaken) + " shard(s) still missing.", now);
  }
}

function collides(x, y) {
  const radius = 0.3;
  const corners = [
    [x - radius, y - radius], [x + radius, y - radius],
    [x - radius, y + radius], [x + radius, y + radius],
  ];
  return corners.some(([cx, cy]) => isWall(state.maze, Math.floor(cx), Math.floor(cy)));
}

function movePlayer(dx, dy, dt) {
  const dashing = (keys.has("shift")) && state.stamina > 0.02;
  const speed = dashing ? 6.4 : 4.1;
  if (dashing && (dx || dy)) state.stamina = Math.max(0, state.stamina - dt * 0.55);
  else state.stamina = Math.min(1, state.stamina + dt * 0.3);
  const length = Math.hypot(dx, dy) || 1;
  const vx = (dx / length) * speed * dt;
  const vy = (dy / length) * speed * dt;
  let moved = false;
  if (!collides(state.player.x + vx, state.player.y)) { state.player.x += vx; moved = true; }
  if (!collides(state.player.x, state.player.y + vy)) { state.player.y += vy; moved = true; }
  if (moved) {
    state.player.walk += dt * (dashing ? 1.7 : 1.15);
    if (dx) state.player.faceX = dx > 0 ? 1 : -1;
    state.started = true;
  }
  return moved;
}

function updateSentries(dt, now) {
  for (const sentry of state.sentries) {
    if (sentry.stun > 0) { sentry.stun -= dt; continue; }
    if (sentry.wait > 0) { sentry.wait -= dt; continue; }
    if (!sentry.path.length) {
      // Patrol: pick a far floor cell and drift there; near the keeper, hunt.
      const playerCell = { x: Math.floor(state.player.x), y: Math.floor(state.player.y) };
      const here = { x: Math.floor(sentry.x), y: Math.floor(sentry.y) };
      const hunting = Math.abs(playerCell.x - here.x) + Math.abs(playerCell.y - here.y) <= 6;
      let target = playerCell;
      if (!hunting) {
        for (let tries = 0; tries < 24; tries++) {
          const x = 1 + sentryRng.int(state.maze.cols - 2);
          const y = 1 + sentryRng.int(state.maze.rows - 2);
          if (!isWall(state.maze, x, y)
              && Math.abs(x - here.x) + Math.abs(y - here.y) > 7) { target = { x, y }; break; }
        }
      }
      const path = findPath(state.maze, here, target);
      sentry.path = path ? path.slice(1) : [];
      if (!sentry.path.length) sentry.wait = 0.6;
    }
    const next = sentry.path[0];
    if (next) {
      const tx = next.x + 0.5;
      const ty = next.y + 0.5;
      const dx = tx - sentry.x;
      const dy = ty - sentry.y;
      const distance = Math.hypot(dx, dy);
      const step = sentry.speed * dt;
      if (distance <= step) {
        sentry.x = tx;
        sentry.y = ty;
        sentry.path.shift();
      } else {
        sentry.x += (dx / distance) * step;
        sentry.y += (dy / distance) * step;
      }
    }
    const touch = Math.hypot(sentry.x - state.player.x, sentry.y - state.player.y);
    if (touch < 0.62 && now > invulnerableUntil && state.started) {
      state.penalty += 5;
      invulnerableUntil = now + 2200;
      sentry.stun = 2.4;
      sentry.path = [];
      audio.caught();
      say("A sentry caught you! +5 seconds.", now, 3000);
    }
  }
}

function useFlare(now) {
  if (state.flares <= 0) { say("No flares left in this hall.", now); return; }
  state.flares -= 1;
  state.flarePulse = 1;
  revealAround(Math.floor(state.player.x), Math.floor(state.player.y), 7);
  for (const sentry of state.sentries) {
    if (Math.hypot(sentry.x - state.player.x, sentry.y - state.player.y) < 7) sentry.stun = 3.2;
  }
  audio.flare();
  say("Flare! The map drinks the light; sentries reel.", now);
}

function update(dt, now) {
  if (state.screen !== "playing") return;
  if (state.started) state.time += dt;
  if (state.flarePulse > 0) state.flarePulse = Math.max(0, state.flarePulse - dt * 1.4);
  let dx = 0;
  let dy = 0;
  if (keys.has("arrowleft") || keys.has("a")) dx -= 1;
  if (keys.has("arrowright") || keys.has("d")) dx += 1;
  if (keys.has("arrowup") || keys.has("w")) dy -= 1;
  if (keys.has("arrowdown") || keys.has("s")) dy += 1;
  if (dx || dy) {
    clickPath = [];
    movePlayer(dx, dy, dt);
  } else if (clickPath.length) {
    const next = clickPath[0];
    const tx = next.x + 0.5;
    const ty = next.y + 0.5;
    const ox = tx - state.player.x;
    const oy = ty - state.player.y;
    if (Math.hypot(ox, oy) < 0.09) clickPath.shift();
    else movePlayer(ox, oy, dt);
  } else {
    state.stamina = Math.min(1, state.stamina + dt * 0.3);
  }
  const cell = key(Math.floor(state.player.x), Math.floor(state.player.y));
  if (cell !== lastCell) {
    lastCell = cell;
    state.steps += 1;
    state.trail.push({ x: state.player.x, y: state.player.y });
    if (state.trail.length > 900) state.trail.shift();
    audio.step();
    revealAround(Math.floor(state.player.x), Math.floor(state.player.y), 3);
    collectAtPlayer(now);
  }
  updateSentries(dt, now);
}

function activate(buttonId, now) {
  audio.wake();
  if (buttonId === "start" || buttonId === "again") {
    loadDepth(0, false);
    state.screen = "playing";
    say("Gather every ◆ shard, then reach the EXIT gate.", now, 3400);
  } else if (buttonId === "next") {
    loadDepth(state.depth + 1, true);
    state.screen = "playing";
    say(state.maze.spec.name + " — shards: " + state.maze.shards.length, now, 3400);
  } else if (buttonId === "flare" && state.screen === "playing") useFlare(now);
  else if (buttonId === "chalk") {
    state.chalk = !state.chalk;
    say(state.chalk ? "Chalk trail on." : "Chalk trail off.", now, 1400);
  } else if (buttonId === "pause") {
    state.screen = state.screen === "paused" ? "playing" : "paused";
  } else if (buttonId === "restart") {
    loadDepth(state.depth, state.depth > 0);
    state.screen = "playing";
    say("Hall reset. The lantern relights.", now);
  }
}

canvas.addEventListener("pointerdown", (event) => {
  audio.wake();
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * (canvas.width / rect.width);
  const y = (event.clientY - rect.top) * (canvas.height / rect.height);
  const now = performance.now();
  for (const button of buttonsFor(state.screen)) {
    if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
      activate(button.id, now);
      return;
    }
  }
  if (state.screen !== "playing") return;
  if (x < VIEW.x || x > VIEW.x + VIEW.w || y < VIEW.y || y > VIEW.y + VIEW.h) return;
  const camX = Math.min(Math.max(state.player.x * CELL - VIEW.w / 2, 0),
    Math.max(0, state.maze.cols * CELL - VIEW.w));
  const camY = Math.min(Math.max(state.player.y * CELL - VIEW.h / 2, 0),
    Math.max(0, state.maze.rows * CELL - VIEW.h));
  const target = {
    x: Math.floor((x - VIEW.x + camX) / CELL),
    y: Math.floor((y - VIEW.y + camY) / CELL),
  };
  const path = findPath(state.maze,
    { x: Math.floor(state.player.x), y: Math.floor(state.player.y) }, target);
  if (path && path.length > 1) {
    clickPath = path.slice(1);
    state.started = true;
  } else if (isWall(state.maze, target.x, target.y)) {
    audio.bump();
    say("Solid stone. Click a corridor floor to walk there.", now, 1800);
  }
});

window.addEventListener("keydown", (event) => {
  const pressed = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(pressed)) event.preventDefault();
  audio.wake();
  keys.add(pressed);
  const now = performance.now();
  if ((pressed === "enter" || pressed === " ") && state.screen !== "playing" && state.screen !== "paused") {
    activate(state.screen === "depthDone" ? "next" : state.screen === "won" ? "again" : "start", now);
  } else if (pressed === "f" && state.screen === "playing") useFlare(now);
  else if (pressed === "c") activate("chalk", now);
  else if (pressed === "p" || pressed === "escape") activate("pause", now);
  else if (pressed === "r" && state.screen === "playing") activate("restart", now);
  else if (pressed === "m") say(audio.toggleMute() ? "Sound off." : "Sound on.", now, 1400);
});
window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));

// Staged, deterministic scenes for the entry screenshots: real renders of
// this same code, posed mid-run so the maze, gate, map and counters show.
function stageShot(mode, now) {
  if (mode === "title") {
    loadDepth(0, false);
    state.screen = "title";
    const path = findPath(state.maze, state.maze.start, state.maze.gate) || [];
    path.slice(0, Math.floor(path.length * 0.5)).forEach((cell) => revealAround(cell.x, cell.y, 2));
    const pose = path[Math.floor(path.length * 0.42)] || state.maze.start;
    state.player.x = pose.x + 0.5;
    state.player.y = pose.y + 0.5;
    state.trail = path.slice(0, Math.floor(path.length * 0.42))
      .map((cell) => ({ x: cell.x + 0.5, y: cell.y + 0.5 }));
    return;
  }
  if (mode === "deep") {
    loadDepth(2, false);
    state.screen = "playing";
    state.started = true;
    const path = findPath(state.maze, state.maze.start, state.maze.gate) || [];
    const poseIndex = Math.floor(path.length * 0.55);
    path.slice(0, poseIndex).forEach((cell) => revealAround(cell.x, cell.y, 2));
    const pose = path[poseIndex] || state.maze.start;
    state.player.x = pose.x + 0.5;
    state.player.y = pose.y + 0.5;
    state.trail = path.slice(0, poseIndex).map((cell) => ({ x: cell.x + 0.5, y: cell.y + 0.5 }));
    state.time = 167;
    state.steps = 231;
    state.penalty = 5;
    state.shardsTaken = 3;
    state.maze.shards.forEach((shard, index) => { shard.taken = index < 3; });
    state.flares = 2;
    state.flarePulse = 0.55;
    revealAround(pose.x, pose.y, 7);
    if (state.sentries[0]) {
      const near = path[Math.min(path.length - 1, poseIndex + 4)] || pose;
      state.sentries[0].x = near.x + 0.5;
      state.sentries[0].y = near.y + 0.5;
      state.sentries[0].stun = 2;
    }
    say("Flare! The map drinks the light; sentries reel.", now, 999999);
    return;
  }
  if (mode === "won") {
    loadDepth(2, false);
    state.screen = "won";
    const path = findPath(state.maze, state.maze.start, state.maze.gate) || [];
    path.forEach((cell) => revealAround(cell.x, cell.y, 2));
    state.player.x = state.maze.gate.x + 0.5;
    state.player.y = state.maze.gate.y + 0.5;
    state.trail = path.map((cell) => ({ x: cell.x + 0.5, y: cell.y + 0.5 }));
    state.time = 118;
    state.steps = 176;
    state.shardsTaken = state.maze.shards.length;
    state.maze.shards.forEach((shard) => { shard.taken = true; });
    state.gateOpen = true;
    state.totalTime = 331;
    state.totalSteps = 512;
    state.totalPenalty = 10;
    state.grade = gradeFor(state.totalTime);
    state.flares = 1;
    return;
  }
  // cover: late in Depth I, gate open and in frame, map well filled.
  loadDepth(0, false);
  state.screen = "playing";
  state.started = true;
  const path = findPath(state.maze, state.maze.start, state.maze.gate) || [];
  path.forEach((cell) => revealAround(cell.x, cell.y, 2));
  for (const shard of state.maze.shards) {
    const detour = findPath(state.maze, state.maze.start, shard) || [];
    detour.forEach((cell) => revealAround(cell.x, cell.y, 2));
    shard.taken = true;
  }
  const pose = path[Math.max(0, path.length - 6)] || state.maze.start;
  state.player.x = pose.x + 0.5;
  state.player.y = pose.y + 0.5;
  state.trail = path.slice(0, Math.max(1, path.length - 5))
    .map((cell) => ({ x: cell.x + 0.5, y: cell.y + 0.5 }));
  state.time = 84;
  state.steps = 187;
  state.shardsTaken = state.maze.shards.length;
  state.gateOpen = true;
  state.flares = 2;
  say("All shards gathered — the EXIT gate is open!", now, 999999);
}

loadDepth(0, false);
if (shotMode) stageShot(shotMode, performance.now());

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  if (!shotMode) update(dt, now);
  drawGame(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
