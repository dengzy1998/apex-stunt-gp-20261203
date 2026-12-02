// render.js — every pixel APEX STUNT GP draws. A neon dusk sky over canyon
// mesas, the strata-cut track, glowing pads, rings and coins, four cars with
// boost flames and speed streaks, six HUD panels, the event ticker, and the
// title / countdown / pause / finish overlays. All art is drawn in code;
// there are no image assets.
import { CANVAS, COLORS, RACE, RIVALS, PLAYER } from './config.js';
import { formatTime, formatLap, positionLabel } from './config.js';
import { speedKmh } from './physics.js';
import { makeSpeckles, makeRng, hashSeed } from './random.js';

const W = CANVAS.width;
const H = CANVAS.height;
const GROUND_Y = CANVAS.groundScreenY;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = COLORS.panelBg;
  ctx.strokeStyle = COLORS.panelBorder;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  if (title) {
    ctx.fillStyle = COLORS.textDim;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title, x + 12, y + 8);
  }
}

/** Build once-per-game static scenery: stars, mesa ridges, rock speckles. */
export function buildScenery(seed) {
  const rng = makeRng(hashSeed(`sky:${seed}`));
  const stars = [];
  for (let i = 0; i < 90; i++) {
    stars.push({ x: rng.range(0, W), y: rng.range(0, 300), r: rng.range(0.6, 1.8), a: rng.range(0.3, 0.9) });
  }
  const ridge = (baseY, minH, maxH, step) => {
    const points = [];
    for (let x = 0; x <= 2560; x += step) {
      points.push({ x, h: rng.range(minH, maxH) });
    }
    return { baseY, points, width: 2560 };
  };
  return {
    stars,
    mesaFar: ridge(470, 60, 170, 140),
    mesaNear: ridge(520, 30, 110, 110),
    speckles: makeSpeckles(seed, 260, 0, RACE.lapLength, 50, 210),
  };
}

function drawSky(ctx, game) {
  const grad = ctx.createLinearGradient(0, 0, 0, 520);
  grad.addColorStop(0, COLORS.skyTop);
  grad.addColorStop(0.55, COLORS.skyMid);
  grad.addColorStop(1, COLORS.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 520);
  for (const star of game.scenery.stars) {
    ctx.globalAlpha = star.a;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(star.x, star.y, star.r, star.r);
  }
  ctx.globalAlpha = 1;
  // Low sun with a warm glow.
  const sunX = 1020;
  const sunY = 150;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 130);
  glow.addColorStop(0, 'rgba(255, 122, 89, 0.55)');
  glow.addColorStop(1, 'rgba(255, 122, 89, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 130, sunY - 130, 260, 260);
  ctx.fillStyle = COLORS.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44, 0, Math.PI);
  ctx.fill();
}

function drawRidge(ctx, ridge, camX, parallax, color) {
  ctx.fillStyle = color;
  const offset = -((camX * parallax) % ridge.width);
  for (let tile = 0; tile < 2; tile++) {
    const baseX = offset + tile * ridge.width;
    ctx.beginPath();
    ctx.moveTo(baseX - 140, ridge.baseY);
    for (const point of ridge.points) {
      ctx.lineTo(baseX + point.x, ridge.baseY - point.h);
    }
    ctx.lineTo(baseX + ridge.width + 140, ridge.baseY);
    ctx.closePath();
    ctx.fill();
  }
}

function drawGround(ctx, game) {
  const camX = game.cameraX;
  const step = 20;
  const startX = camX - 40;
  const endX = camX + W + 40;
  // Rock body: the ground profile down to the bottom of the frame.
  ctx.beginPath();
  ctx.moveTo(startX - camX, H);
  for (let wx = startX; wx <= endX; wx += step) {
    ctx.lineTo(wx - camX, GROUND_Y - game.track.groundAt(wx));
  }
  ctx.lineTo(endX - camX, H);
  ctx.closePath();
  const rock = ctx.createLinearGradient(0, GROUND_Y - 260, 0, H);
  rock.addColorStop(0, COLORS.rockTop);
  rock.addColorStop(0.5, COLORS.rockMid);
  rock.addColorStop(1, COLORS.rockDeep);
  ctx.fillStyle = rock;
  ctx.fill();
  // Canyon strata: coloured seams following the surface.
  const strata = [
    { depth: 46, color: COLORS.strataA, width: 3 },
    { depth: 96, color: COLORS.strataB, width: 3 },
    { depth: 152, color: COLORS.strataC, width: 2 },
  ];
  for (const seam of strata) {
    ctx.strokeStyle = seam.color;
    ctx.lineWidth = seam.width;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    for (let wx = startX; wx <= endX; wx += step) {
      const sy = GROUND_Y - game.track.groundAt(wx) + seam.depth;
      if (wx === startX) ctx.moveTo(wx - camX, sy);
      else ctx.lineTo(wx - camX, sy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Speckles for rock texture.
  ctx.fillStyle = '#ffffff';
  for (const speck of game.scenery.speckles) {
    const sx = speck.x - camX;
    if (sx < -10 || sx > W + 10) continue;
    const sy = GROUND_Y - game.track.groundAt(speck.x) + speck.y;
    if (sy > H) continue;
    ctx.globalAlpha = speck.a;
    ctx.fillRect(sx, sy, speck.r, speck.r);
  }
  ctx.globalAlpha = 1;
  // Asphalt ribbon on the surface + neon edge.
  ctx.strokeStyle = COLORS.trackSurface;
  ctx.lineWidth = 10;
  ctx.beginPath();
  for (let wx = startX; wx <= endX; wx += step) {
    const sy = GROUND_Y - game.track.groundAt(wx) - 2;
    if (wx === startX) ctx.moveTo(wx - camX, sy);
    else ctx.lineTo(wx - camX, sy);
  }
  ctx.stroke();
  ctx.strokeStyle = COLORS.trackEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let wx = startX; wx <= endX; wx += step) {
    const sy = GROUND_Y - game.track.groundAt(wx) - 7;
    if (wx === startX) ctx.moveTo(wx - camX, sy);
    else ctx.lineTo(wx - camX, sy);
  }
  ctx.stroke();
}

// ---- track furniture -------------------------------------------------------

function worldToScreenX(game, worldX) {
  return worldX - game.cameraX;
}

function drawGantry(ctx, game) {
  // Start/finish gantry at every lap boundary inside the view.
  const lap = RACE.lapLength;
  const firstLine = Math.floor(game.cameraX / lap) * lap;
  for (let line = firstLine; line < game.cameraX + W + lap; line += lap) {
    const sx = worldToScreenX(game, line);
    if (sx < -60 || sx > W + 60) continue;
    const gy = GROUND_Y - game.track.groundAt(line);
    // Checkered beam.
    ctx.save();
    ctx.translate(sx, gy - 148);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#f8fafc' : '#0f172a';
      ctx.fillRect(-34 + i * 9, 0, 9, 16);
    }
    ctx.fillStyle = COLORS.textMain;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('START / FINISH', 0, -8);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-34, 16);
    ctx.lineTo(-34, 148);
    ctx.moveTo(38, 16);
    ctx.lineTo(38, 148);
    ctx.stroke();
    ctx.restore();
    // Checkered strip on the ground.
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = (row + i) % 2 === 0 ? '#f8fafc' : '#0f172a';
        ctx.fillRect(sx - 8 + i * 4, gy - 10 + row * 5, 4, 5);
      }
    }
  }
}

function drawPads(ctx, game, now) {
  const pulse = 0.55 + 0.35 * Math.sin(now * 6);
  for (const pad of game.track.pads) {
    for (let lap = 0; lap < RACE.laps; lap++) {
      const x0 = lap * RACE.lapLength + pad.x0;
      const sx0 = worldToScreenX(game, x0);
      if (sx0 < -200 || sx0 > W + 50) continue;
      const gy = GROUND_Y - game.track.groundAt(x0);
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#ff2d78';
      for (let i = 0; i < 3; i++) {
        const cx = sx0 + 20 + i * 44;
        const cy = gy - 8;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 12);
        ctx.lineTo(cx + 16, cy);
        ctx.lineTo(cx, cy + 12);
        ctx.lineTo(cx + 8, cy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

function drawOil(ctx, game) {
  for (const oil of game.track.oils) {
    for (let lap = 0; lap < RACE.laps; lap++) {
      const x0 = lap * RACE.lapLength + oil.x0;
      const sx = worldToScreenX(game, x0 + 65);
      if (sx < -150 || sx > W + 150) continue;
      const gy = GROUND_Y - game.track.groundAt(x0 + 65);
      ctx.fillStyle = 'rgba(5, 5, 12, 0.85)';
      ctx.beginPath();
      ctx.ellipse(sx, gy - 4, 62, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sx, gy - 5, 44, 4, 0, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
  }
}

function drawBarriers(ctx, game) {
  for (const barrier of game.track.barriers) {
    for (let lap = 0; lap < RACE.laps; lap++) {
      const x = lap * RACE.lapLength + barrier.x;
      const sx = worldToScreenX(game, x);
      if (sx < -60 || sx > W + 60) continue;
      const gy = GROUND_Y - game.track.groundAt(x);
      ctx.save();
      ctx.translate(sx, gy);
      ctx.fillStyle = '#334155';
      ctx.fillRect(-3, -42, 6, 42);
      ctx.fillRect(17, -42, 6, 42);
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#f97316' : '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(-22 + i * 9, -38);
        ctx.lineTo(-13 + i * 9, -38);
        ctx.lineTo(-22 + i * 9, -14);
        ctx.lineTo(-31 + i * 9, -14);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

function drawRings(ctx, game, now) {
  for (const ring of game.track.rings) {
    if (ring.taken) continue;
    const sx = worldToScreenX(game, ring.x);
    if (sx < -40 || sx > W + 40) continue;
    const sy = GROUND_Y - ring.y;
    const shimmer = 0.75 + 0.25 * Math.sin(now * 4 + ring.x * 0.01);
    ctx.save();
    ctx.globalAlpha = shimmer;
    ctx.strokeStyle = COLORS.ringGold;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(sx, sy, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#fff7d6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 24, now * 2, now * 2 + 1.1);
    ctx.stroke();
    ctx.fillStyle = '#78350f';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('-2s', sx, sy);
    ctx.restore();
  }
}

function drawCoins(ctx, game, now) {
  for (const coin of game.track.coins) {
    if (coin.taken) continue;
    const sx = worldToScreenX(game, coin.x);
    if (sx < -20 || sx > W + 20) continue;
    const sy = GROUND_Y - coin.y;
    const bob = Math.sin(now * 3 + coin.x * 0.05) * 2;
    const squish = 0.7 + 0.3 * Math.abs(Math.sin(now * 2.4 + coin.x * 0.02));
    ctx.save();
    ctx.translate(sx, sy + bob);
    ctx.scale(squish, 1);
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// ---- cars ------------------------------------------------------------------

function drawCar(ctx, sx, sy, angle, color, number, speed, boosting, now, isPlayer) {
  ctx.save();
  ctx.translate(sx, sy);
  // Underglow.
  const glow = ctx.createRadialGradient(0, 10, 4, 0, 10, 46);
  glow.addColorStop(0, color);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(0, 10, 46, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.rotate((angle * Math.PI) / 180);
  // Boost flame at the rear.
  if (boosting) {
    const flick = 26 + Math.random() * 16;
    const flame = ctx.createLinearGradient(-32, 0, -32 - flick, 0);
    flame.addColorStop(0, '#fef08a');
    flame.addColorStop(0.5, '#fb923c');
    flame.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-32, -7);
    ctx.lineTo(-32 - flick, 0);
    ctx.lineTo(-32, 7);
    ctx.closePath();
    ctx.fill();
  }
  // Body.
  const body = ctx.createLinearGradient(0, -20, 0, 6);
  body.addColorStop(0, color);
  body.addColorStop(1, '#0f172a');
  ctx.fillStyle = body;
  roundRect(ctx, -34, -20, 68, 20, 8);
  ctx.fill();
  // Cabin + spoiler.
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  roundRect(ctx, -12, -32, 28, 14, 6);
  ctx.fill();
  ctx.fillStyle = '#e0f2fe';
  roundRect(ctx, -8, -30, 20, 8, 3);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillRect(-36, -30, 6, 12);
  ctx.fillRect(-36, -30, 16, 4);
  // Number roundel.
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(4, -10, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(number), 4, -10);
  // Wheels with spin.
  const spin = (now * speed) / 9;
  for (const wx of [-20, 20]) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(wx, 2, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wx, 2, 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx - Math.cos(spin) * 8, 2 - Math.sin(spin) * 8);
    ctx.lineTo(wx + Math.cos(spin) * 8, 2 + Math.sin(spin) * 8);
    ctx.stroke();
  }
  ctx.restore();
  // Speed streaks behind a fast car.
  if (speed > 700) {
    ctx.save();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const y = sy - 26 + i * 12 + Math.random() * 4;
      const len = 40 + Math.random() * 60;
      ctx.beginPath();
      ctx.moveTo(sx - 44 - len, y);
      ctx.lineTo(sx - 44, y);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawDriver(ctx, game, now, rival, isPlayer) {
  const sx = worldToScreenX(game, rival.dist);
  if (sx < -80 || sx > W + 80) return;
  const sy = GROUND_Y - rival.h;
  drawCar(ctx, sx, sy, rival.angle, rival.color, rival.number, rival.speed, false, now, isPlayer);
}

// ---- HUD -------------------------------------------------------------------

function drawHud(ctx, game) {
  const score = game.score;
  const position = game.state === 'finish' ? score.finishPosition : game.position;
  const total = game.state === 'finish' ? score.finalTime : score.totalTime;
  // Panel 1: race status.
  panel(ctx, 10, 10, 450, 56, 'NEON RUSH CHAMPIONSHIP');
  ctx.fillStyle = COLORS.textMain;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`TOTAL ${formatTime(total)}`, 22, 32);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`LAP ${game.lap}/3`, 250, 36);
  ctx.fillStyle = position === 1 ? COLORS.gold : COLORS.textMain;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(positionLabel(position), 360, 32);
  // Panel 2: speed + boost meter.
  panel(ctx, 470, 10, 340, 56, 'SPEED');
  ctx.fillStyle = COLORS.textMain;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${Math.round(speedKmh(game.car))} km/h`, 484, 28);
  ctx.fillStyle = '#1e293b';
  roundRect(ctx, 640, 30, 150, 14, 7);
  ctx.fill();
  const meter = game.car.boostMeter / 100;
  ctx.fillStyle = meter > 0.25 ? '#f472b6' : '#ef4444';
  if (meter > 0) {
    roundRect(ctx, 640, 30, 150 * meter, 14, 7);
    ctx.fill();
  }
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('BOOST', 640, 46);
  // Panel 3: score, coins, rings.
  panel(ctx, 840, 10, 308, 56, 'SCORE');
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(score.score.toLocaleString('en-US'), 852, 30);
  ctx.fillStyle = COLORS.textMain;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`COINS ${score.coins}   RINGS ${score.rings}`, 1136, 34);
  ctx.textAlign = 'left';
  // Panel 4: standings.
  panel(ctx, 10, 78, 250, 122, 'STANDINGS');
  const order = game.standings;
  order.forEach((entry, i) => {
    const y = 106 + i * 22;
    ctx.fillStyle = entry.isPlayer ? COLORS.gold : COLORS.textMain;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`P${i + 1}  ${entry.name} #${entry.number}`, 22, y);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'right';
    const leader = order[0];
    ctx.fillText(i === 0 ? 'Leader' : `+${((leader.dist - entry.dist) / Math.max(200, game.car.speed || 600)).toFixed(1)}s`, 248, y);
    ctx.textAlign = 'left';
  });
  // Panel 5: lap times.
  panel(ctx, 10, 212, 250, 108, 'LAP TIMES');
  for (let i = 0; i < 3; i++) {
    const y = 240 + i * 22;
    ctx.fillStyle = COLORS.textMain;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`LAP ${i + 1}`, 22, y);
    ctx.fillStyle = COLORS.textDim;
    ctx.textAlign = 'right';
    ctx.fillText(formatLap(score.lapTimes[i]), 248, y);
    ctx.textAlign = 'left';
  }
  // Panel 6: race-progress minimap.
  panel(ctx, 10, 600, 380, 100, 'RACE PROGRESS');
  const barX = 26;
  const barY = 648;
  const barW = 348;
  ctx.fillStyle = '#1e293b';
  roundRect(ctx, barX, barY, barW, 10, 5);
  ctx.fill();
  for (let lap = 1; lap < 3; lap++) {
    ctx.fillStyle = COLORS.textDim;
    ctx.fillRect(barX + (barW * lap) / 3 - 1, barY - 3, 2, 16);
  }
  const totalDist = RACE.lapLength * RACE.laps;
  const dots = [...game.rivals.map((r) => ({ dist: r.dist, color: r.color, r: 5 })), { dist: game.car.x, color: PLAYER.color, r: 7 }];
  for (const dot of dots) {
    const dx = barX + (Math.max(0, Math.min(totalDist, dot.dist)) / totalDist) * barW;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dx, barY + 5, dot.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('LAP 1', barX, 672);
  ctx.textAlign = 'right';
  ctx.fillText('FINISH', barX + barW, 672);
  ctx.textAlign = 'left';
  // Event ticker.
  if (game.ticker.length > 0) {
    const latest = game.ticker[game.ticker.length - 1];
    ctx.fillStyle = 'rgba(10, 6, 24, 0.78)';
    roundRect(ctx, 400, 682, 470, 26, 8);
    ctx.fill();
    ctx.strokeStyle = COLORS.panelBorder;
    ctx.lineWidth = 1;
    roundRect(ctx, 400, 682, 470, 26, 8);
    ctx.stroke();
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(latest.text, 635, 688);
    ctx.textAlign = 'left';
  }
}

// ---- overlays ---------------------------------------------------------------

function dimScreen(ctx, alpha) {
  ctx.fillStyle = `rgba(8, 4, 20, ${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

function drawCountdown(ctx, game) {
  const t = game.countdownT;
  const label = t > 2.0 ? '3' : t > 1.0 ? '2' : t > 0.25 ? '1' : 'GO!';
  ctx.fillStyle = label === 'GO!' ? '#4ade80' : COLORS.textMain;
  ctx.font = 'bold 130px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ff2d78';
  ctx.shadowBlur = 40;
  ctx.fillText(label, W / 2, 300);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('GET READY', W / 2, 400);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
}

function drawTitle(ctx, game) {
  dimScreen(ctx, 0.62);
  // Title card.
  ctx.fillStyle = 'rgba(10, 6, 24, 0.88)';
  ctx.strokeStyle = COLORS.panelBorder;
  ctx.lineWidth = 2;
  roundRect(ctx, 290, 56, 700, 470, 16);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('APEX STUNT GP', 640, 84);
  ctx.fillStyle = '#f0abfc';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('NEON RUSH CHAMPIONSHIP', 640, 152);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('3 laps of the Neon Canyon Circuit - ramps, rings, coins and three rivals.', 640, 186);
  // Roster.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.textMain;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('STARTING GRID', 330, 224);
  const roster = [
    { name: 'YOU', number: 1, color: PLAYER.color, note: 'Neon rookie, home favourite' },
    ...RIVALS.map((r) => ({ name: r.name, number: r.number, color: r.color, note: `Pace ${r.pace} px/s` })),
  ];
  roster.forEach((driver, i) => {
    const y = 252 + i * 28;
    ctx.fillStyle = driver.color;
    ctx.beginPath();
    ctx.arc(344, y + 7, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.textMain;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`#${driver.number}  ${driver.name}`, 362, y);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(driver.note, 560, y);
  });
  // Controls.
  ctx.fillStyle = COLORS.textMain;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('CONTROLS', 330, 380);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('W / UP gas    S / DOWN brake    A / D tilt in the air    SHIFT boost', 330, 406);
  ctx.fillText('P pause    R restart    M mute    On-screen buttons work too', 330, 430);
  ctx.fillText('Rings bank 2.0s off your total - clean landings and air time pay points.', 330, 454);
  if (game.score.bestTime !== null && game.score.bestTime !== undefined) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`BEST TIME  ${formatTime(game.score.bestTime)}`, 330, 484);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textMain;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Press ENTER or tap START RACE', 640, 502);
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  dimScreen(ctx, 0.6);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.textMain;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('PAUSED', 640, 300);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('P to resume   -   R to restart   -   M to mute', 640, 390);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
}

function drawFinish(ctx, game) {
  dimScreen(ctx, 0.55);
  const score = game.score;
  const champion = score.finishPosition === 1;
  ctx.fillStyle = 'rgba(10, 6, 24, 0.92)';
  ctx.strokeStyle = champion ? COLORS.gold : COLORS.panelBorder;
  ctx.lineWidth = 2;
  roundRect(ctx, 320, 76, 640, 504, 16);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = champion ? COLORS.gold : COLORS.textMain;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(champion ? 'CHAMPION!' : `P${score.finishPosition} FINISH`, 640, 96);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('NEON RUSH CHAMPIONSHIP  -  NEON CANYON CIRCUIT', 640, 142);
  ctx.fillStyle = COLORS.textMain;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('FINAL TIME', 640, 168);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(formatTime(score.finalTime), 640, 190);
  if (score.isNewBest) {
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('NEW BEST TIME!', 640, 242);
  }
  // Lap times.
  let y = 268;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.textMain;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('LAP TIMES', 360, y);
  score.lapTimes.forEach((lapTime, i) => {
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`Lap ${i + 1}`, 360, y + 22 + i * 20);
    ctx.textAlign = 'right';
    ctx.fillText(formatLap(lapTime), 920, y + 22 + i * 20);
    ctx.textAlign = 'left';
  });
  // Breakdown: five rows that add up to the total.
  y = 352;
  ctx.fillStyle = COLORS.textMain;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('SCORE BREAKDOWN', 360, y);
  score.breakdown.forEach((row, i) => {
    const rowY = y + 22 + i * 20;
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`${row.label}  (${row.detail})`, 360, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = row.points < 0 ? '#f87171' : COLORS.textMain;
    ctx.fillText(row.points.toLocaleString('en-US'), 920, rowY);
    ctx.textAlign = 'left';
  });
  const totalY = y + 22 + 5 * 20 + 4;
  ctx.strokeStyle = COLORS.panelBorder;
  ctx.beginPath();
  ctx.moveTo(360, totalY - 8);
  ctx.lineTo(920, totalY - 8);
  ctx.stroke();
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('TOTAL SCORE', 360, totalY);
  ctx.textAlign = 'right';
  ctx.fillText(score.score.toLocaleString('en-US'), 920, totalY);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.textMain;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`CHAMPIONSHIP POINTS  +${score.championshipPoints}`, 360, totalY + 30);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Press R or tap RACE AGAIN to run it back.', 360, totalY + 54);
  ctx.textAlign = 'left';
}

// ---- main entry ---------------------------------------------------------------

export function render(ctx, game) {
  const now = game.time;
  ctx.clearRect(0, 0, W, H);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  drawSky(ctx, game);
  drawRidge(ctx, game.scenery.mesaFar, game.cameraX, 0.3, COLORS.mesaFar);
  drawRidge(ctx, game.scenery.mesaNear, game.cameraX, 0.6, COLORS.mesaNear);
  drawGround(ctx, game);
  drawGantry(ctx, game);
  drawPads(ctx, game, now);
  drawOil(ctx, game);
  drawBarriers(ctx, game);
  drawRings(ctx, game, now);
  drawCoins(ctx, game, now);
  for (const rival of game.rivals) drawDriver(ctx, game, now, rival, false);
  const carSy = GROUND_Y - game.car.h;
  drawCar(ctx, CANVAS.carScreenX, carSy, game.car.angle, PLAYER.color, PLAYER.number, game.car.speed, game.car.boost, now, true);
  if (game.state !== 'title') drawHud(ctx, game);
  if (game.state === 'countdown') drawCountdown(ctx, game);
  else if (game.state === 'title') drawTitle(ctx, game);
  else if (game.state === 'paused') drawPaused(ctx);
  else if (game.state === 'finish') drawFinish(ctx, game);
}
