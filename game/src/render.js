// Tidebound Isle — the painter. It reads the island's state and draws it:
// the sand, the grass, the lagoon, palms and tide pools, the castaway,
// campfires and sharks, the night and the storm, and the HUD. It holds no
// game rules and no randomness of its own: every flicker and shimmer is a
// function of the world's tick, so the same state always paints the same frame.
import { CRAFT, DAYLIGHT, DAY_LENGTH, FONT, NEEDS, PALETTE, VIEW, WORLD } from './config.js';
import { hash2 } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CRAFT_ORDER = ['campfire', 'spear', 'hut', 'barrel'];

export function craftButtons() {
  const buttons = [];
  const w = 148;
  const h = 44;
  const gap = 10;
  const x0 = VIEW.width - (w * 2 + gap) - 16;
  const y0 = VIEW.height - (h * 2 + gap) - 16;
  CRAFT_ORDER.forEach((kind, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    buttons.push({ kind, x: x0 + col * (w + gap), y: y0 + row * (h + gap), w, h });
  });
  return buttons;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    offsetX = (canvas.width - VIEW.width * scale) / 2;
    offsetY = (canvas.height - VIEW.height * scale) / 2;
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function bar(x, y, w, h, frac, fill, label, icon) {
    ctx.save();
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    roundRect(x, y, w, h, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = fill;
    const inner = Math.max(0, Math.min(1, frac));
    if (inner > 0) {
      roundRect(x + 3, y + 3, (w - 6) * inner, h - 6, 5);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${icon} ${label}`, x + 9, y + h / 2 + 0.5);
    ctx.restore();
  }

  function drawPalm(x, y, r, phase, tick) {
    const sway = Math.sin(tick * 0.02 + phase) * 3;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(x + 8, y + 8, r * 0.8, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    // Curved trunk.
    ctx.strokeStyle = PALETTE.palmTrunk;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y + 10);
    ctx.quadraticCurveTo(x + 6 + sway * 0.4, y - 18, x + 10 + sway, y - 34);
    ctx.stroke();
    // Fronds.
    const topX = x + 10 + sway;
    const topY = y - 34;
    ctx.fillStyle = PALETTE.palmLeaf;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + 0.3 + sway * 0.01;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(topX + Math.cos(a) * 26, topY + Math.sin(a) * 14 - 8, topX + Math.cos(a) * 34, topY + Math.sin(a) * 20 + 6);
      ctx.quadraticCurveTo(topX + Math.cos(a) * 16, topY + Math.sin(a) * 12 + 2, topX, topY);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.palmLeafLight;
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2 + 1.2 + sway * 0.01;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(topX + Math.cos(a) * 20, topY + Math.sin(a) * 10 - 8, topX + Math.cos(a) * 26, topY + Math.sin(a) * 14 + 4);
      ctx.quadraticCurveTo(topX + Math.cos(a) * 12, topY + Math.sin(a) * 9, topX, topY);
      ctx.fill();
    }
    // Coconuts under the crown.
    ctx.fillStyle = PALETTE.coconutBrown;
    ctx.beginPath(); ctx.arc(topX - 6, topY + 4, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(topX + 5, topY + 5, 4.4, 0, Math.PI * 2); ctx.fill();
  }

  function drawCoconutTree(x, y, r, hasNuts, tick, phase) {
    drawPalm(x, y, r, phase, tick);
    if (hasNuts) {
      ctx.fillStyle = '#8a5a34';
      const topX = x + 10 + Math.sin(tick * 0.02 + phase) * 3;
      const topY = y - 34;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(topX - 8 + i * 8, topY + 10 + (i % 2) * 3, 4.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawRock(x, y, r) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.beginPath(); ctx.ellipse(x + 4, y + 6, r, r * 0.36, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.moveTo(x - r, y + 4); ctx.lineTo(x - r * 0.5, y - r * 0.8); ctx.lineTo(x + r * 0.6, y - r * 0.9);
    ctx.lineTo(x + r, y + 2); ctx.lineTo(x + r * 0.4, y + r * 0.5); ctx.lineTo(x - r * 0.6, y + r * 0.5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.7, y + 1); ctx.lineTo(x - r * 0.3, y - r * 0.6); ctx.lineTo(x + r * 0.4, y - r * 0.65);
    ctx.lineTo(x + r * 0.7, y + 1); ctx.closePath(); ctx.fill();
  }

  function drawVine(x, y, tick, phase) {
    const sway = Math.sin(tick * 0.03 + phase) * 2.5;
    ctx.strokeStyle = PALETTE.vineGreen;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + i * 6, y + 5);
      ctx.quadraticCurveTo(x + i * 6 + sway, y - 8, x + i * 8 + sway * 1.6, y - 16);
      ctx.stroke();
    }
    ctx.fillStyle = '#8fbf67';
    ctx.beginPath(); ctx.arc(x - 4 + sway * 0.5, y - 12, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 5 + sway * 0.5, y - 8, 3, 0, Math.PI * 2); ctx.fill();
  }

  function drawPool(x, y, r, hasFish, tick, phase) {
    ctx.fillStyle = PALETTE.waterDeep;
    ctx.beginPath(); ctx.ellipse(x, y, r + 4, (r + 4) * 0.7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.water;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.waterShine;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.5, y - 2 + Math.sin(tick * 0.03 + phase) * 2);
    ctx.quadraticCurveTo(x, y - 5, x + r * 0.5, y - 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (hasFish) {
      for (let i = 0; i < 2; i += 1) {
        const fx = x + Math.sin(tick * 0.02 + phase + i * 2.1) * r * 0.45;
        const fy = y + Math.cos(tick * 0.017 + i * 1.4) * r * 0.28;
        ctx.fillStyle = PALETTE.fishSilver;
        ctx.beginPath();
        ctx.ellipse(fx, fy, 6, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(fx - 6, fy); ctx.lineTo(fx - 10, fy - 3); ctx.lineTo(fx - 10, fy + 3);
        ctx.closePath(); ctx.fill();
      }
    }
  }

  function drawFire(x, y, tick) {
    ctx.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 24, y + Math.sin(a) * 15, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = PALETTE.palmTrunk;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 14, y + 6); ctx.lineTo(x + 14, y - 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 14, y - 2); ctx.lineTo(x + 14, y + 6); ctx.stroke();
    const f1 = Math.sin(tick * 0.35) * 3 + Math.sin(tick * 0.13 + 2) * 2;
    const f2 = Math.cos(tick * 0.27 + 1) * 3;
    ctx.fillStyle = PALETTE.fireEdge;
    ctx.beginPath();
    ctx.moveTo(x - 13, y + 4);
    ctx.quadraticCurveTo(x - 10 + f2, y - 26, x + f1, y - 34 - f1);
    ctx.quadraticCurveTo(x + 10 + f2, y - 24, x + 13, y + 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.fireMid;
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 4);
    ctx.quadraticCurveTo(x - 6, y - 16, x + f1 * 0.5, y - 24 - f1 * 0.5);
    ctx.quadraticCurveTo(x + 7, y - 14, x + 8, y + 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.ellipse(x + f1 * 0.3, y - 4, 5, 8 + f1 * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ember;
    for (let i = 0; i < 6; i += 1) {
      const life = ((tick * 0.9 + i * 37) % 90) / 90;
      const ex = x + Math.sin(i * 2.4 + tick * 0.05) * 10 * (1 - life);
      const ey = y - 10 - life * 46;
      ctx.globalAlpha = 0.9 * (1 - life);
      ctx.fillRect(ex, ey, 2.4, 2.4);
    }
    ctx.globalAlpha = 1;
  }

  function drawHut(x, y) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath(); ctx.ellipse(x, y + 12, 54, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9a35a';
    ctx.beginPath();
    ctx.moveTo(x - 48, y + 10); ctx.lineTo(x, y - 46); ctx.lineTo(x + 48, y + 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a8823f';
    ctx.beginPath();
    ctx.moveTo(x - 48, y + 10); ctx.lineTo(x, y - 46); ctx.lineTo(x, y + 10);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8a6a35';
    ctx.lineWidth = 2;
    for (let i = 1; i <= 3; i += 1) {
      const yy = y + 10 - i * 15;
      const half = 48 * (i / 4);
      ctx.beginPath(); ctx.moveTo(x - half, yy); ctx.lineTo(x + half, yy); ctx.stroke();
    }
    ctx.fillStyle = '#5d4026';
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 10); ctx.lineTo(x, y - 18); ctx.lineTo(x + 12, y + 10);
    ctx.closePath(); ctx.fill();
  }

  function drawBarrel(x, y, water) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath(); ctx.ellipse(x, y + 12, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a6a44';
    ctx.fillRect(x - 13, y - 16, 26, 28);
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(x - 13, y - 4, 26, 3);
    ctx.fillRect(x - 13, y + 6, 26, 3);
    if (water > 0.05) {
      ctx.fillStyle = PALETTE.water;
      ctx.fillRect(x - 11, y - 14, 22, 5 + 8 * Math.min(1, water / 3));
    }
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(x - 11, y - 16, 4, 28);
  }

  function drawShark(sh, tick, inWater) {
    const bob = Math.sin(tick * 0.25 + sh.phase) * 2;
    ctx.save();
    ctx.translate(sh.x, sh.y + bob * 0.3);
    if (sh.hitTimer > 0) ctx.globalAlpha = 0.55;
    if (inWater) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 4, 30, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath(); ctx.ellipse(2, 12, 24, 6, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = PALETTE.shark;
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.quadraticCurveTo(-10, -14, 14, -8);
    ctx.quadraticCurveTo(28, -4, 30, 0);
    ctx.quadraticCurveTo(14, 8, -10, 8);
    ctx.quadraticCurveTo(-22, 6, -26, 0);
    ctx.fill();
    // Tail, dorsal fin, belly.
    ctx.beginPath(); ctx.moveTo(-24, -2); ctx.lineTo(-34, -12); ctx.lineTo(-30, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.sharkDark;
    ctx.beginPath(); ctx.moveTo(-2, -8); ctx.lineTo(4, -20); ctx.lineTo(10, -8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.sharkBelly;
    ctx.beginPath(); ctx.ellipse(4, 4, 18, 4, 0, 0, Math.PI * 2); ctx.fill();
    // Eye and teeth.
    ctx.fillStyle = '#10141a';
    ctx.beginPath(); ctx.arc(20, -3, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(24, 1); ctx.lineTo(27, 3); ctx.lineTo(24, 4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawPlayer(p, tick) {
    const bob = p.moving ? Math.sin(tick * 0.45) * 2.4 : Math.sin(tick * 0.08) * 1;
    ctx.save();
    ctx.translate(p.x, p.y + bob * 0.4);
    if (p.hurtTimer > 0 && Math.floor(tick / 3) % 2 === 0) ctx.globalAlpha = 0.55;
    if (p.wading) {
      // Only the top half shows above the water.
      ctx.fillStyle = 'rgba(47, 168, 160, 0.5)';
      ctx.beginPath(); ctx.ellipse(0, 12, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath(); ctx.ellipse(2, 14, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
    if (!p.wading) {
      ctx.strokeStyle = '#7a5a38';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      const stride = p.moving ? Math.sin(tick * 0.45) * 6 : 0;
      ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(-4 + stride, 14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(5, 2); ctx.lineTo(5 - stride, 14); ctx.stroke();
    }
    // Shirt.
    ctx.fillStyle = PALETTE.playerShirt;
    ctx.beginPath();
    ctx.moveTo(-11, -12); ctx.quadraticCurveTo(-14, 2, -9, 6); ctx.lineTo(9, 6);
    ctx.quadraticCurveTo(14, 2, 11, -12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fillRect(-11, -2, 22, 3);
    // Head and straw hat.
    ctx.fillStyle = PALETTE.playerSkin;
    ctx.beginPath(); ctx.arc(2 * p.dir, -18, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.playerHat;
    ctx.beginPath(); ctx.ellipse(0, -22, 13, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -23, 7, Math.PI, 0); ctx.fill();
    // Spear in hand, or the swing arc.
    if (p.hasSpear || p.swing > 0) {
      const ang = p.swing > 0 ? p.swingAngle : -0.5 * p.dir;
      const reach = 34;
      const hx = Math.cos(ang) * 10;
      const hy = Math.sin(ang) * 10 - 4;
      ctx.strokeStyle = '#8a6a44';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(ang) * reach, hy + Math.sin(ang) * reach); ctx.stroke();
      ctx.fillStyle = '#cfd6dd';
      ctx.beginPath();
      ctx.moveTo(hx + Math.cos(ang) * (reach + 10), hy + Math.sin(ang) * (reach + 10));
      ctx.lineTo(hx + Math.cos(ang + 2.6) * 6, hy + Math.sin(ang + 2.6) * 6);
      ctx.lineTo(hx + Math.cos(ang - 2.6) * 6, hy + Math.sin(ang - 2.6) * 6);
      ctx.closePath(); ctx.fill();
      if (p.swing > 0) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 46, p.swingAngle - 0.9, p.swingAngle + 0.9);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawWorld(state, camX, camY) {
    const { tick } = state;
    const p = state.player;
    // Sea around the island, then sand, then grass.
    ctx.fillStyle = PALETTE.waterDeep;
    ctx.fillRect(-40, -40, VIEW.width + 80, VIEW.height + 80);
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath();
    ctx.ellipse(WORLD.width / 2 - camX, WORLD.height / 2 - camY, WORLD.width * 0.48, WORLD.height * 0.47, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.grassA;
    ctx.beginPath();
    ctx.ellipse(WORLD.width / 2 - camX, WORLD.height / 2 - camY, WORLD.width * 0.44, WORLD.height * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const patch of state.patches) {
      const sx = patch.x - camX;
      const sy = patch.y - camY;
      if (sx < -200 || sx > VIEW.width + 200 || sy < -200 || sy > VIEW.height + 200) continue;
      ctx.fillStyle = patch.shade > 0.5 ? PALETTE.grassC : PALETTE.grassB;
      ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.ellipse(sx, sy, patch.r, patch.r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // Lagoon.
    const lag = state.lagoon;
    const lx = lag.x - camX;
    const ly = lag.y - camY;
    ctx.fillStyle = PALETTE.waterDeep;
    ctx.beginPath(); ctx.ellipse(lx, ly, lag.rx + 10, lag.ry + 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.lagoon;
    ctx.beginPath(); ctx.ellipse(lx, ly, lag.rx, lag.ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.waterShine;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const yy = ly - lag.ry * 0.5 + i * lag.ry * 0.32;
      const xx = lx - lag.rx * 0.4 + Math.sin(tick * 0.02 + i * 1.7) * 14;
      ctx.beginPath(); ctx.moveTo(xx, yy); ctx.quadraticCurveTo(xx + 22, yy - 3, xx + 46, yy); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Shells on the sand.
    for (const s of state.shells) {
      const fx = s.x - camX;
      const fy = s.y - camY;
      if (fx < -10 || fx > VIEW.width + 10 || fy < -10 || fy > VIEW.height + 10) continue;
      ctx.fillStyle = s.tint;
      ctx.beginPath(); ctx.arc(fx, fy, 3, 0, Math.PI * 2); ctx.fill();
    }
    // Surf line where sea meets sand.
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(WORLD.width / 2 - camX, WORLD.height / 2 - camY, WORLD.width * 0.48, WORLD.height * 0.47, 0, 0, Math.PI * 2);
    ctx.stroke();

    const drawables = [];
    for (const r of state.resources) {
      if (r.hits <= 0 && r.kind !== 'coconut' && r.kind !== 'pool') continue;
      drawables.push({ y: r.y, draw: () => {
        const sx = r.x - camX;
        const sy = r.y - camY;
        if (r.kind === 'palm') drawPalm(sx, sy, r.radius, r.phase, tick);
        else if (r.kind === 'coconut') drawCoconutTree(sx, sy, r.radius, r.hits > 0, tick, r.phase);
        else if (r.kind === 'rock') drawRock(sx, sy, r.radius);
        else if (r.kind === 'vine') drawVine(sx, sy, tick, r.phase);
        else drawPool(sx, sy, r.radius, r.hits > 0, tick, r.phase);
        if (r.hits > 0 && r.hits < r.maxHits) {
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.fillRect(sx - 14, sy - r.radius - 16, 28, 5);
          ctx.fillStyle = PALETTE.gold;
          ctx.fillRect(sx - 13, sy - r.radius - 15, 26 * (r.hits / r.maxHits), 3);
        }
      } });
    }
    for (const s of state.structures) {
      drawables.push({ y: s.y, draw: () => {
        if (s.kind === 'campfire') drawFire(s.x - camX, s.y - camY, tick);
        else if (s.kind === 'hut') drawHut(s.x - camX, s.y - camY);
        else drawBarrel(s.x - camX, s.y - camY, s.water || 0);
      } });
    }
    for (const sh of state.sharks) {
      drawables.push({ y: sh.y, draw: () => {
        ctx.save();
        ctx.translate(-camX, -camY);
        drawShark(sh, tick, sh.depth === 0);
        ctx.restore();
      } });
    }
    drawables.push({ y: p.y, draw: () => {
      ctx.save();
      ctx.translate(-camX, -camY);
      drawPlayer(p, tick);
      ctx.restore();
    } });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();
  }

  function drawNight(state, camX, camY) {
    const progress = (state.time % DAY_LENGTH) / DAY_LENGTH;
    const daylightFrac = DAYLIGHT / DAY_LENGTH;
    let alpha = 0;
    if (progress > daylightFrac) {
      const nightT = (progress - daylightFrac) / (1 - daylightFrac);
      alpha = nightT < 0.12 ? (nightT / 0.12) * 0.55 : 0.55;
      if (nightT > 0.88) alpha = 0.55 * ((1 - nightT) / 0.12);
    } else if (progress > daylightFrac - 0.06) {
      alpha = ((progress - (daylightFrac - 0.06)) / 0.06) * 0.22;
    } else if (progress < 0.05) {
      alpha = 0.22 * (1 - progress / 0.05);
    }
    if (state.storm) alpha = Math.max(alpha, 0.22);
    if (alpha <= 0.01) return;
    ctx.fillStyle = `rgba(10, 14, 38, ${alpha.toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = (x, y, r, strength) => {
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, `rgba(255, 176, 66, ${strength})`);
      g.addColorStop(0.5, `rgba(255, 120, 40, ${strength * 0.45})`);
      g.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    };
    for (const s of state.structures) {
      if (s.kind === 'campfire') glow(s.x - camX, s.y - camY, 240, 0.5);
    }
    const p = state.player;
    glow(p.x - camX, p.y - camY, 90, 0.2);
    ctx.restore();
    if (progress > daylightFrac + 0.1 && progress < 0.97) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      for (let i = 0; i < 40; i += 1) {
        const sx = hash2(i, 7, 3) * VIEW.width;
        const sy = hash2(i, 13, 5) * VIEW.height * 0.5;
        const tw = 0.35 + 0.35 * Math.sin(state.tick * 0.05 + i);
        ctx.globalAlpha = Math.max(0.1, tw);
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawStorm(state) {
    if (!state.storm) return;
    ctx.fillStyle = PALETTE.storm;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.strokeStyle = 'rgba(174, 194, 224, 0.55)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 90; i += 1) {
      const rx = (hash2(i, 11, 9) * (VIEW.width + 80) + state.tick * 3.4) % (VIEW.width + 80) - 40;
      const ry = (hash2(i, 23, 4) * (VIEW.height + 80) + state.tick * 11) % (VIEW.height + 80) - 40;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 6, ry + 16); ctx.stroke();
    }
    if (state.tick % 360 < 12) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  function drawHud(state, screen, best) {
    const p = state.player;
    ctx.textBaseline = 'alphabetic';
    bar(16, 14, 218, 26, p.health / NEEDS.maxHealth, p.health < 30 ? PALETTE.danger : '#e0524d', `${Math.ceil(p.health)}  Health`, '♥');
    bar(16, 46, 218, 26, p.hunger / NEEDS.maxHunger, '#e8a13c', `${Math.ceil(p.hunger)}  Hunger`, '🐟');
    bar(16, 78, 218, 26, p.thirst / NEEDS.maxThirst, '#4db2e8', `${Math.ceil(p.thirst)}  Thirst`, '💧');
    const progress = (state.time % DAY_LENGTH) / DAY_LENGTH;
    const daylightFrac = DAYLIGHT / DAY_LENGTH;
    const cx = VIEW.width / 2;
    ctx.save();
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    roundRect(cx - 150, 14, 300, 44, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`Day ${state.day}`, cx, 34);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - 118, 48); ctx.lineTo(cx + 118, 48); ctx.stroke();
    const dialX = cx - 118 + progress * 236;
    const isNight = progress >= daylightFrac;
    ctx.fillStyle = isNight ? '#e8e4f2' : PALETTE.gold;
    ctx.beginPath(); ctx.arc(dialX, 48, 8, 0, Math.PI * 2); ctx.fill();
    if (isNight) {
      ctx.fillStyle = 'rgba(10,14,38,0.85)';
      ctx.beginPath(); ctx.arc(dialX + 3.5, 46.5, 6.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText(isNight ? 'Night — sharks hunt' : (state.storm ? 'Storm!' : 'Daylight'), cx, 72);
    ctx.restore();
    ctx.save();
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    roundRect(VIEW.width - 216, 14, 200, 44, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`Score ${state.score}`, VIEW.width - 30, 33);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText(`Best ${Math.max(best, state.score)}   •   ${state.sharksDown} sharks driven off`, VIEW.width - 30, 50);
    ctx.restore();
    const inv = p.inv;
    const items = [
      ['🪵', 'Wood', inv.wood], ['🪨', 'Stone', inv.stone],
      ['🥥', 'Coconut', inv.coconut], ['🌾', 'Fiber', inv.fiber],
      ['🐟', 'Fish', inv.fish],
    ];
    ctx.save();
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    roundRect(16, VIEW.height - 58, 46 * items.length + 16, 44, 10); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center';
    items.forEach(([icon, label, count], i) => {
      const x = 16 + 24 + i * 46;
      ctx.font = '17px sans-serif';
      ctx.fillText(icon, x, VIEW.height - 36);
      ctx.fillStyle = count > 0 ? PALETTE.text : PALETTE.muted;
      ctx.font = `bold 13px ${FONT}`;
      ctx.fillText(String(count), x, VIEW.height - 20);
    });
    ctx.restore();
    for (const b of craftButtons()) {
      const recipe = CRAFT[b.kind];
      const cost = Object.entries(recipe).filter(([k]) => k !== 'label' && k !== 'key');
      const afford = cost.every(([item, need]) => (inv[item] ?? 0) >= need);
      ctx.save();
      ctx.fillStyle = afford ? 'rgba(20, 84, 88, 0.88)' : PALETTE.panel;
      ctx.strokeStyle = afford ? PALETTE.gold : PALETTE.panelEdge;
      ctx.lineWidth = afford ? 1.6 : 1;
      roundRect(b.x, b.y, b.w, b.h, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(`${recipe.key}  ${recipe.label}`, b.x + 10, b.y + 17);
      ctx.fillStyle = afford ? '#d8ecc9' : PALETTE.muted;
      ctx.font = `11px ${FONT}`;
      ctx.fillText(cost.map(([item, need]) => `${need} ${item}`).join(' + '), b.x + 10, b.y + 33);
      ctx.restore();
    }
    ctx.save();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('WASD move  •  E gather  •  Space strike  •  F eat  •  R drink  •  1–4 craft  •  P pause', VIEW.width / 2, VIEW.height - 8);
    ctx.restore();
    if (state.messageTimer > 0 && state.message) {
      ctx.save();
      ctx.font = `bold 15px ${FONT}`;
      const w = ctx.measureText(state.message).width + 28;
      ctx.fillStyle = PALETTE.panel;
      ctx.strokeStyle = PALETTE.panelEdge;
      roundRect((VIEW.width - w) / 2, VIEW.height - 118, w, 34, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      ctx.fillText(state.message, VIEW.width / 2, VIEW.height - 95);
      ctx.restore();
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(8, 10, 14, 0.55)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 44px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('Paused', VIEW.width / 2, VIEW.height / 2 - 8);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `17px ${FONT}`;
      ctx.fillText('Press P or click to carry on', VIEW.width / 2, VIEW.height / 2 + 26);
    }
  }

  function drawTitle(state, best) {
    const cx = VIEW.width / 2;
    ctx.fillStyle = 'rgba(8, 20, 24, 0.42)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText('—  A SURVIVAL GAME  —', cx, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 76px ${FONT}`;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.fillText('Tidebound Isle', cx, 248);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffe9b0';
    ctx.font = `21px ${FONT}`;
    ctx.fillText('Shipwrecked on a hungry island. Drink the rain. Mind the sharks.', cx, 292);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Gather palm wood, stone, coconuts and vine — craft a campfire, a fishing spear, a hut, a rain barrel.', cx, 322);
    ctx.fillText('Fish the tide pools, keep the sharks off, and see how many days you last.', cx, 346);
    const pulsing = 0.75 + 0.25 * Math.sin(state.tick * 0.06);
    ctx.globalAlpha = pulsing;
    ctx.fillStyle = '#14545c';
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    roundRect(cx - 170, 392, 340, 58, 12); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('▶  Press SPACE or click to play', cx, 428);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText('WASD / arrows move  •  E gather  •  Space strike  •  F eat  •  R drink  •  1–4 craft', cx, 486);
    if (best > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillText(`Best score: ${best}`, cx, 520);
    }
    ctx.restore();
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(8, 10, 12, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 54px ${FONT}`;
    ctx.fillText('The tide takes you', VIEW.width / 2, 238);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText(`You lasted until Day ${state.day}  •  Score ${state.score}`, VIEW.width / 2, 292);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    const g = state.gathered;
    ctx.fillText(`Gathered ${g.wood} wood, ${g.stone} stone, ${g.coconut} coconuts, ${g.fiber} fiber, ${g.fish} fish  •  Built ${state.crafted} things  •  Drove off ${state.sharksDown} sharks`, VIEW.width / 2, 330);
    if (state.score > best) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `bold 17px ${FONT}`;
      ctx.fillText('★ New best score! ★', VIEW.width / 2, 366);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('Press SPACE or click to try again', VIEW.width / 2, 424);
    ctx.restore();
  }

  function draw(state, screen, best) {
    resize();
    const p = state.player;
    const camX = Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2));
    const camY = Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2));
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    ctx.clearRect(-offsetX / scale, -offsetY / scale, canvas.width / scale, canvas.height / scale);
    drawWorld(state, camX, camY);
    drawNight(state, camX, camY);
    drawStorm(state);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawHud(state, screen, best);
    if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw, resize };
}
