// All drawing: the lantern-lit maze, the filling map, and the counted run.
import { isWall, key } from "./world.js";
import { hashCell } from "./random.js";

export const VIEW = { x: 24, y: 24, w: 916, h: 672 };
export const SIDE = { x: 964, y: 24, w: 292, h: 672 };
export const CELL = 46;

export function formatTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = String(Math.floor(whole / 60)).padStart(2, "0");
  const rest = String(whole % 60).padStart(2, "0");
  return minutes + ":" + rest;
}

export function buttonsFor(screen) {
  if (screen === "title") {
    return [
      { id: "start", label: "▶  Begin the descent", x: 92, y: 470, w: 340, h: 58 },
      { id: "depths", label: "3 depths · shards open the gate", x: 92, y: 542, w: 340, h: 40 },
    ];
  }
  if (screen === "depthDone") {
    return [{ id: "next", label: "Descend deeper  ▼", x: 330, y: 470, w: 320, h: 58 }];
  }
  if (screen === "won") {
    return [{ id: "again", label: "↻  Run it again", x: 330, y: 500, w: 320, h: 58 }];
  }
  return [
    { id: "flare", label: "✦ Flare (F)", x: SIDE.x + 18, y: 584, w: 122, h: 42 },
    { id: "chalk", label: "✎ Chalk (C)", x: SIDE.x + 152, y: 584, w: 122, h: 42 },
    { id: "pause", label: "❚❚ Pause (P)", x: SIDE.x + 18, y: 636, w: 122, h: 42 },
    { id: "restart", label: "↻ Restart (R)", x: SIDE.x + 152, y: 636, w: 122, h: 42 },
  ];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill) {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = "#8a6a35";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawButton(ctx, button, accent) {
  roundRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.fillStyle = accent ? "#8a5a1d" : "rgba(10, 26, 30, 0.82)";
  ctx.fill();
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold 19px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + 1);
}

function drawFloorAndWalls(ctx, state, camX, camY, now) {
  const { maze } = state;
  const palette = maze.spec.palette;
  const x0 = Math.max(0, Math.floor(camX / CELL));
  const y0 = Math.max(0, Math.floor(camY / CELL));
  const x1 = Math.min(maze.cols - 1, Math.ceil((camX + VIEW.w) / CELL));
  const y1 = Math.min(maze.rows - 1, Math.ceil((camY + VIEW.h) / CELL));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const px = VIEW.x + x * CELL - camX;
      const py = VIEW.y + y * CELL - camY;
      if (isWall(maze, x, y)) continue;
      ctx.fillStyle = (x + y) % 2 ? palette.floorA : palette.floorB;
      ctx.fillRect(px, py, CELL, CELL);
      ctx.strokeStyle = "rgba(255, 240, 200, 0.05)";
      ctx.strokeRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);
      const roll = hashCell(x, y, maze.seed + maze.depthIndex * 31);
      if (roll > 0.86) {
        // Ferns and crystals sprout in the damp corners of the atrium.
        ctx.strokeStyle = palette.decor;
        ctx.lineWidth = 2;
        const cx = px + 10 + roll * 24;
        const cy = py + CELL - 8;
        for (let blade = -2; blade <= 2; blade++) {
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.quadraticCurveTo(cx + blade * 4, cy - 10, cx + blade * 7, cy - 16 - Math.abs(blade) * -2);
          ctx.stroke();
        }
      } else if (roll < 0.05) {
        ctx.fillStyle = "rgba(140, 220, 230, 0.35)";
        ctx.beginPath();
        ctx.ellipse(px + CELL / 2, py + CELL / 2, 15, 8, roll * 9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Chalk trail: the route you have actually walked, drawn on the stones.
  if (state.chalk && state.trail.length > 1) {
    ctx.strokeStyle = "rgba(255, 246, 214, 0.75)";
    ctx.lineWidth = 3;
    ctx.setLineDash([2, 9]);
    ctx.lineCap = "round";
    ctx.beginPath();
    state.trail.forEach((point, index) => {
      const px = VIEW.x + point.x * CELL - camX;
      const py = VIEW.y + point.y * CELL - camY;
      if (index === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Walls last, with a raised top face so corridors read at a glance.
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!isWall(maze, x, y)) continue;
      const px = VIEW.x + x * CELL - camX;
      const py = VIEW.y + y * CELL - camY;
      ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
      ctx.fillRect(px + 3, py + 8, CELL, CELL);
      ctx.fillStyle = palette.wallFace;
      ctx.fillRect(px, py + 7, CELL, CELL - 7);
      ctx.fillStyle = palette.wallTop;
      roundRect(ctx, px + 1, py - 3, CELL - 2, CELL - 8, 7);
      ctx.fill();
      ctx.strokeStyle = palette.wallEdge;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      const roll = hashCell(x, y, maze.seed + 977);
      if (roll > 0.8) {
        ctx.fillStyle = palette.decor;
        ctx.beginPath();
        ctx.arc(px + 10 + roll * 24, py + 8, 4.5, 0, Math.PI * 2);
        ctx.arc(px + 16 + roll * 20, py + 5, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  drawGate(ctx, state, camX, camY, now);
  for (const shard of maze.shards) {
    if (!shard.taken) drawShard(ctx, state, shard, camX, camY, now);
  }
}

function drawGate(ctx, state, camX, camY, now) {
  const { maze } = state;
  const px = VIEW.x + (maze.gate.x + 0.5) * CELL - camX;
  const py = VIEW.y + (maze.gate.y + 0.5) * CELL - camY;
  const open = state.gateOpen;
  const pulse = 1 + Math.sin(now / 320) * 0.06;
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(pulse, pulse);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 46);
  glow.addColorStop(0, open ? "rgba(255, 224, 138, 0.95)" : "rgba(255, 170, 80, 0.45)");
  glow.addColorStop(1, "rgba(255, 170, 80, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = open ? "#ffe08a" : "#c98a3d";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-17, 20);
  ctx.lineTo(-17, -8);
  ctx.quadraticCurveTo(0, -30, 17, -8);
  ctx.lineTo(17, 20);
  ctx.stroke();
  ctx.fillStyle = open ? "#fff7dd" : "#5d4630";
  roundRect(ctx, -13, -12, 26, 32, 12);
  ctx.fill();
  if (!open) {
    ctx.strokeStyle = "#2b1d12";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-13, -2); ctx.lineTo(13, -2);
    ctx.moveTo(-13, 8); ctx.lineTo(13, 8);
    ctx.stroke();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(0, 3, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = open ? "#ffe08a" : "#f0c98a";
  ctx.font = "bold 15px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(open ? "EXIT · OPEN" : "EXIT · LOCKED", px, py - 38);
}

function drawShard(ctx, state, shard, camX, camY, now) {
  const px = VIEW.x + (shard.x + 0.5) * CELL - camX;
  const py = VIEW.y + (shard.y + 0.5) * CELL - camY + Math.sin(now / 380 + shard.x) * 3;
  const glow = ctx.createRadialGradient(px, py, 1, px, py, 30);
  glow.addColorStop(0, "rgba(125, 240, 255, 0.9)");
  glow.addColorStop(1, "rgba(125, 240, 255, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(px, py, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#aef4ff";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.6;
  ctx.shadowColor = "rgba(125, 240, 255, 0.9)";
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(px, py - 15);
  ctx.lineTo(px + 10, py);
  ctx.lineTo(px, py + 15);
  ctx.lineTo(px - 10, py);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawSentry(ctx, sentry, camX, camY, now) {
  const px = VIEW.x + sentry.x * CELL - camX;
  const py = VIEW.y + sentry.y * CELL - camY + Math.sin(now / 260 + sentry.phase) * 3;
  const glow = ctx.createRadialGradient(px, py, 2, px, py, 38);
  glow.addColorStop(0, "rgba(255, 80, 80, 0.55)");
  glow.addColorStop(1, "rgba(255, 80, 80, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(px, py, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = sentry.stun > 0 ? "#6b5a72" : "#3a2438";
  ctx.beginPath();
  ctx.moveTo(px - 15, py + 16);
  ctx.quadraticCurveTo(px - 18, py - 16, px, py - 19);
  ctx.quadraticCurveTo(px + 18, py - 16, px + 15, py + 16);
  ctx.quadraticCurveTo(px + 8, py + 9, px + 3, py + 17);
  ctx.quadraticCurveTo(px - 3, py + 9, px - 8, py + 17);
  ctx.quadraticCurveTo(px - 12, py + 9, px - 15, py + 16);
  ctx.fill();
  ctx.fillStyle = sentry.stun > 0 ? "#cfc4d8" : "#ff5a5a";
  ctx.beginPath();
  ctx.arc(px - 6, py - 5, 3.2, 0, Math.PI * 2);
  ctx.arc(px + 6, py - 5, 3.2, 0, Math.PI * 2);
  ctx.fill();
  if (sentry.stun > 0) {
    ctx.fillStyle = "#ffe08a";
    ctx.font = "bold 15px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("✦ ✦", px, py - 26);
  }
}

function drawKeeper(ctx, state, camX, camY, now) {
  const player = state.player;
  const px = VIEW.x + player.x * CELL - camX;
  const py = VIEW.y + player.y * CELL - camY;
  const bob = Math.sin(player.walk * 9) * 2;
  ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
  ctx.beginPath();
  ctx.ellipse(px, py + 17, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak
  ctx.fillStyle = "#b3402e";
  ctx.beginPath();
  ctx.moveTo(px - 14, py + 18 + bob * 0.3);
  ctx.quadraticCurveTo(px - 16, py - 8 + bob, px, py - 15 + bob);
  ctx.quadraticCurveTo(px + 16, py - 8 + bob, px + 14, py + 18 + bob * 0.3);
  ctx.quadraticCurveTo(px, py + 12, px - 14, py + 18 + bob * 0.3);
  ctx.fill();
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Hood and face
  ctx.fillStyle = "#7e2a1e";
  ctx.beginPath();
  ctx.arc(px, py - 11 + bob, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffd9b0";
  ctx.beginPath();
  ctx.arc(px + player.faceX * 3, py - 9 + bob, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#33241c";
  ctx.beginPath();
  ctx.arc(px + player.faceX * 3 - 2.6, py - 10 + bob, 1.5, 0, Math.PI * 2);
  ctx.arc(px + player.faceX * 3 + 2.6, py - 10 + bob, 1.5, 0, Math.PI * 2);
  ctx.fill();
  // Lantern, held toward the facing side
  const lx = px + player.faceX * 19;
  const ly = py + 3 + bob;
  const flicker = 30 + Math.sin(now / 90) * 2.5;
  const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, flicker);
  glow.addColorStop(0, "rgba(255, 230, 160, 0.95)");
  glow.addColorStop(1, "rgba(255, 190, 90, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(lx, ly, flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#5d4630";
  ctx.lineWidth = 2.4;
  roundRect(ctx, lx - 6, ly - 8, 12, 16, 3);
  ctx.stroke();
  ctx.fillStyle = "#ffe9a8";
  ctx.shadowColor = "rgba(255, 205, 110, 0.95)";
  ctx.shadowBlur = 18;
  roundRect(ctx, lx - 4, ly - 5, 8, 10, 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawDarkness(ctx, state, camX, camY) {
  const px = VIEW.x + state.player.x * CELL - camX;
  const py = VIEW.y + state.player.y * CELL - camY;
  const radius = state.flarePulse > 0 ? 580 : 440;
  const shade = ctx.createRadialGradient(px, py, radius * 0.42, px, py, radius);
  shade.addColorStop(0, "rgba(3, 10, 14, 0)");
  shade.addColorStop(1, "rgba(3, 10, 14, 0.5)");
  ctx.fillStyle = shade;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  if (state.flarePulse > 0) {
    const ring = (1 - state.flarePulse) * 340 + 40;
    ctx.strokeStyle = "rgba(255, 224, 138, " + (state.flarePulse * 0.8) + ")";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(px, py, ring, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawEdgeMarker(ctx, state, camX, camY) {
  const { maze } = state;
  const target = state.gateOpen
    ? maze.gate
    : maze.shards.find((shard) => !shard.taken) || maze.gate;
  const tx = VIEW.x + (target.x + 0.5) * CELL - camX;
  const ty = VIEW.y + (target.y + 0.5) * CELL - camY;
  if (tx > VIEW.x + 30 && tx < VIEW.x + VIEW.w - 30 && ty > VIEW.y + 30 && ty < VIEW.y + VIEW.h - 30) return;
  const px = VIEW.x + state.player.x * CELL - camX;
  const py = VIEW.y + state.player.y * CELL - camY;
  const angle = Math.atan2(ty - py, tx - px);
  const mx = Math.min(VIEW.x + VIEW.w - 34, Math.max(VIEW.x + 34, px + Math.cos(angle) * 330));
  const my = Math.min(VIEW.y + VIEW.h - 34, Math.max(VIEW.y + 34, py + Math.sin(angle) * 250));
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(angle);
  ctx.fillStyle = state.gateOpen ? "#ffe08a" : "#aef4ff";
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, -10);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold 13px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(state.gateOpen ? "EXIT" : "SHARD", mx, my + 26);
}

function drawMinimap(ctx, state) {
  const { maze } = state;
  const box = { x: SIDE.x + 18, y: 292, w: SIDE.w - 36, h: 172 };
  panel(ctx, box.x - 6, box.y - 30, box.w + 12, box.h + 42, "rgba(6, 18, 22, 0.88)");
  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 16px Georgia, serif";
  ctx.textAlign = "left";
  const exploredShare = Math.round((state.explored.size / (maze.cols * maze.rows)) * 100);
  ctx.fillText("MAP — fills as you walk · " + exploredShare + "%", box.x, box.y - 10);
  const cellW = box.w / maze.cols;
  const cellH = box.h / maze.rows;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!state.explored.has(key(x, y))) continue;
      ctx.fillStyle = isWall(maze, x, y) ? maze.spec.palette.wallTop : "#d8c690";
      ctx.fillRect(box.x + x * cellW, box.y + y * cellH, Math.ceil(cellW), Math.ceil(cellH));
    }
  }
  for (const shard of maze.shards) {
    if (shard.taken || !state.explored.has(key(shard.x, shard.y))) continue;
    ctx.fillStyle = "#57e6ff";
    ctx.beginPath();
    ctx.arc(box.x + (shard.x + 0.5) * cellW, box.y + (shard.y + 0.5) * cellH, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.explored.has(key(maze.gate.x, maze.gate.y)) || state.gateOpen) {
    ctx.fillStyle = "#ffb703";
    ctx.strokeStyle = "#fff3d6";
    ctx.lineWidth = 1.6;
    const gx = box.x + (maze.gate.x + 0.5) * cellW;
    const gy = box.y + (maze.gate.y + 0.5) * cellH;
    ctx.beginPath();
    ctx.arc(gx, gy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = "#ff5a3c";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(box.x + state.player.x * cellW, box.y + state.player.y * cellH, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawSidebar(ctx, state) {
  const { maze } = state;
  panel(ctx, SIDE.x, SIDE.y, SIDE.w, SIDE.h, maze.spec.palette.panel);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 21px Georgia, serif";
  ctx.fillText("LANTERN OF THE", SIDE.x + 18, SIDE.y + 34);
  ctx.fillText("SUNKEN ATRIUM", SIDE.x + 18, SIDE.y + 60);
  ctx.fillStyle = "#cfe3d2";
  ctx.font = "italic 16px Georgia, serif";
  ctx.fillText(maze.spec.name, SIDE.x + 18, SIDE.y + 86);

  const stats = [
    ["⏱ TIME", formatTime(state.time + state.penalty)],
    ["👣 STEPS", String(state.steps)],
    ["◆ SHARDS", state.shardsTaken + " / " + maze.shards.length],
    ["✦ FLARES", String(state.flares)],
  ];
  stats.forEach(([label, value], index) => {
    const x = SIDE.x + 18 + (index % 2) * 136;
    const y = SIDE.y + 102 + Math.floor(index / 2) * 56;
    roundRect(ctx, x, y, 122, 48, 10);
    ctx.fillStyle = "rgba(255, 243, 214, 0.09)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 209, 102, 0.45)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = "#b9c9bd";
    ctx.font = "bold 13px Georgia, serif";
    ctx.fillText(label, x + 10, y + 19);
    ctx.fillStyle = "#fff3d6";
    ctx.font = "bold 25px Georgia, serif";
    ctx.fillText(value, x + 10, y + 42);
  });
  if (state.penalty > 0) {
    ctx.fillStyle = "#ff9d8a";
    ctx.font = "bold 14px Georgia, serif";
    ctx.fillText("sentry penalty +" + state.penalty + "s included", SIDE.x + 18, SIDE.y + 230);
  }
  drawMinimap(ctx, state);
  ctx.fillStyle = "#cfe3d2";
  ctx.font = "15px Georgia, serif";
  const lines = [
    state.gateOpen ? "Gate open — reach the EXIT!" : "Gather every ◆ shard to",
    state.gateOpen ? "Sentries still hunt you." : "unlock the EXIT gate.",
    "WASD / arrows · click to walk",
    "Shift dash · F flare · C chalk",
  ];
  lines.forEach((line, index) => ctx.fillText(line, SIDE.x + 18, 494 + index * 20));
  // Dash stamina
  roundRect(ctx, SIDE.x + 18, 564, SIDE.w - 36, 12, 6);
  ctx.fillStyle = "rgba(255, 243, 214, 0.14)";
  ctx.fill();
  roundRect(ctx, SIDE.x + 18, 564, (SIDE.w - 36) * state.stamina, 12, 6);
  ctx.fillStyle = "#57c98b";
  ctx.fill();
  for (const button of buttonsFor(state.screen)) {
    if (button.x >= SIDE.x) drawButton(ctx, button, false);
  }
}

function drawOverlay(ctx, state) {
  const { screen } = state;
  if (screen === "playing") return;
  ctx.fillStyle = screen === "title" ? "rgba(4, 14, 18, 0.45)" : "rgba(4, 14, 18, 0.66)";
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  ctx.textAlign = "left";
  if (screen === "title") {
    panel(ctx, 64, 84, 560, 540, "rgba(8, 28, 33, 0.92)");
    ctx.fillStyle = "#ffd166";
    ctx.font = "bold 52px Georgia, serif";
    ctx.fillText("Lantern of the", 92, 158);
    ctx.fillText("Sunken Atrium", 92, 214);
    ctx.fillStyle = "#f3e5c3";
    ctx.font = "20px Georgia, serif";
    const story = [
      "Three flooded halls sleep below the city.",
      "Gather every sun shard to unbar the EXIT",
      "gate, and slip past the sentries (+5s a touch).",
      "Your map fills in as you walk; flares reveal",
      "the dark and stun sentries; chalk marks your",
      "route; dash when a corridor turns on you.",
      "WASD / arrows, or click a floor tile to walk.",
      "Every run is timed and every step counted.",
    ];
    story.forEach((line, index) => ctx.fillText(line, 92, 258 + index * 26));
    for (const button of buttonsFor(screen)) drawButton(ctx, button, button.id === "start");
    return;
  }
  panel(ctx, 230, 150, 520, 420, "rgba(8, 28, 33, 0.94)");
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 44px Georgia, serif";
  if (screen === "paused") {
    ctx.fillText("Paused", 490, 250);
    ctx.fillStyle = "#f3e5c3";
    ctx.font = "20px Georgia, serif";
    ctx.fillText("Press P or click Pause to keep walking.", 490, 300);
    ctx.fillText("Time " + formatTime(state.time + state.penalty) + " · Steps " + state.steps, 490, 340);
    return;
  }
  if (screen === "depthDone") {
    ctx.fillText("Gate reached!", 490, 228);
    ctx.fillStyle = "#f3e5c3";
    ctx.font = "22px Georgia, serif";
    ctx.fillText(state.maze.spec.name + " cleared", 490, 278);
    ctx.fillText("Time " + formatTime(state.time + state.penalty) + "   ·   Steps " + state.steps
      + "   ·   Shards " + state.shardsTaken + "/" + state.maze.shards.length, 490, 322);
    ctx.fillText("The next hall is larger, darker, and better guarded.", 490, 364);
    ctx.fillText("Flares refilled. The clock keeps its total.", 490, 398);
    for (const button of buttonsFor(screen)) drawButton(ctx, button, true);
    return;
  }
  if (screen === "won") {
    ctx.fillText("You escaped the atrium!", 490, 222);
    ctx.fillStyle = "#ffe08a";
    ctx.font = "bold 84px Georgia, serif";
    ctx.fillText(state.grade, 490, 322);
    ctx.fillStyle = "#f3e5c3";
    ctx.font = "23px Georgia, serif";
    ctx.fillText("Total time " + formatTime(state.totalTime) + "   ·   Total steps " + state.totalSteps, 490, 378);
    ctx.fillText("Penalty +" + state.totalPenalty + "s   ·   Flares left " + state.flares, 490, 416);
    ctx.font = "italic 19px Georgia, serif";
    ctx.fillText("S under 4:00 · A under 6:00 · B under 9:00 — run it leaner.", 490, 456);
    for (const button of buttonsFor(screen)) drawButton(ctx, button, true);
  }
}

export function drawGame(ctx, state, now) {
  ctx.fillStyle = "#071114";
  ctx.fillRect(0, 0, 1280, 720);
  const camX = Math.min(Math.max(state.player.x * CELL - VIEW.w / 2, 0),
    Math.max(0, state.maze.cols * CELL - VIEW.w));
  const camY = Math.min(Math.max(state.player.y * CELL - VIEW.h / 2, 0),
    Math.max(0, state.maze.rows * CELL - VIEW.h));
  ctx.save();
  roundRect(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 14);
  ctx.clip();
  ctx.fillStyle = state.maze.spec.palette.floorB;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  drawFloorAndWalls(ctx, state, camX, camY, now);
  for (const sentry of state.sentries) drawSentry(ctx, sentry, camX, camY, now);
  drawKeeper(ctx, state, camX, camY, now);
  drawDarkness(ctx, state, camX, camY);
  drawEdgeMarker(ctx, state, camX, camY);
  ctx.restore();
  ctx.strokeStyle = "#8a6a35";
  ctx.lineWidth = 2;
  roundRect(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 14);
  ctx.stroke();
  if (state.message && now < state.messageUntil) {
    ctx.font = "bold 21px Georgia, serif";
    const width = ctx.measureText(state.message).width + 44;
    panel(ctx, VIEW.x + (VIEW.w - width) / 2, VIEW.y + VIEW.h - 64, width, 46, "rgba(8, 28, 33, 0.92)");
    ctx.fillStyle = "#ffe08a";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(state.message, VIEW.x + VIEW.w / 2, VIEW.y + VIEW.h - 40);
    ctx.textBaseline = "alphabetic";
  }
  drawSidebar(ctx, state);
  drawOverlay(ctx, state);
}
