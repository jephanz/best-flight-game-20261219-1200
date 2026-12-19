'use strict';
/* Lit instruments and panels: ALT / SPD / HDG big enough to read shrunk,
   compass tape, artificial horizon, variometer, fuel, throttle, wind,
   cargo condition — plus briefing, refit hangar, career and end cards. */
window.KP = window.KP || {};

function hudPanel(ctx, x, y, w, h, alpha) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fillStyle = 'rgba(7,26,36,' + (alpha || 0.78) + ')'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
}
function hudText(ctx, text, x, y, size, color, align, weight) {
  ctx.font = (weight || 700) + ' ' + size + 'px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.fillStyle = color || '#eaf6f2';
  ctx.fillText(text, x, y);
}
function hudBar(ctx, x, y, w, h, frac, color, back) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2);
  ctx.fillStyle = back || 'rgba(255,255,255,0.16)'; ctx.fill();
  if (frac > 0.01) {
    ctx.beginPath(); ctx.roundRect(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fillStyle = color; ctx.fill();
  }
}
KP.hudPanel = hudPanel; KP.hudText = hudText; KP.hudBar = hudBar;

/* Word-wrap a line to a pixel width, returning at most maxLines lines. */
KP.wrapHudText = function wrapHudText(ctx, text, maxWidth, size, maxLines) {
  ctx.font = '600 ' + size + 'px "Segoe UI", system-ui, sans-serif';
  var words = String(text).split(' '), lines = [], line = '';
  words.forEach(function (word) {
    var trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  });
  if (line) lines.push(line);
  return lines.slice(0, maxLines || 3);
};

KP.drawCompassTape = function drawCompassTape(ctx, W, plane, targetBearing) {
  var w = 380, x = W / 2 - w / 2, y = 52;
  hudPanel(ctx, x, y, w, 40, 0.72);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 6, y + 3, w - 12, 34); ctx.clip();
  for (var d = -60; d <= 60; d += 5) {
    var hdg = ((Math.round(plane.hdg / 5) * 5 + d) % 360 + 360) % 360;
    var px = W / 2 + (d - (plane.hdg - Math.round(plane.hdg / 5) * 5)) * 3.4;
    var major = hdg % 45 === 0;
    ctx.strokeStyle = major ? '#ffd166' : 'rgba(234,246,242,0.6)';
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(px, y + 26); ctx.lineTo(px, y + (major ? 12 : 19)); ctx.stroke();
    if (major) hudText(ctx, KP.compassLabel(hdg), px, y + 11, 12, '#ffd166', 'center', 800);
    else if (hdg % 30 === 0) hudText(ctx, String(hdg / 10), px, y + 11, 10, 'rgba(234,246,242,0.75)', 'center');
  }
  var rel = KP.angleDiffDeg(targetBearing, plane.hdg);
  if (Math.abs(rel) < 62) {
    var tx = W / 2 + rel * 3.4;
    ctx.beginPath();
    ctx.moveTo(tx, y + 30); ctx.lineTo(tx - 7, y + 39); ctx.lineTo(tx + 7, y + 39); ctx.closePath();
    ctx.fillStyle = '#2ec4b6'; ctx.fill();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(W / 2, y + 34); ctx.lineTo(W / 2 - 8, y + 44); ctx.lineTo(W / 2 + 8, y + 44); ctx.closePath();
  ctx.fillStyle = '#ffd166'; ctx.fill();
};

KP.drawArtificialHorizon = function drawArtificialHorizon(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll * Math.PI / 180);
  var pitchPx = plane.pitch * 1.5;
  ctx.fillStyle = '#3d8fb5'; ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, pitchPx); ctx.lineTo(r * 1.6, pitchPx); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.4;
  [-20, -10, 10, 20].forEach(function (p) {
    var yy = pitchPx - p * 1.5;
    ctx.beginPath(); ctx.moveTo(-r * 0.42, yy); ctx.lineTo(r * 0.42, yy); ctx.stroke();
  });
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7);
  ctx.strokeStyle = 'rgba(255,209,102,0.8)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.18, cy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + r * 0.18, cy); ctx.lineTo(cx + r * 0.62, cy); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, 7); ctx.fillStyle = '#ffd166'; ctx.fill();
};

KP.drawPrimaryInstruments = function drawPrimaryInstruments(ctx, H, plane) {
  var x = 16, y = H - 218;
  hudPanel(ctx, x, y, 318, 202, 0.82);
  hudText(ctx, 'ALT', x + 18, y + 34, 15, '#8fd8d2', 'left', 800);
  hudText(ctx, Math.round(plane.alt).toLocaleString('en-US'), x + 66, y + 44, 40, '#ffffff', 'left', 800);
  hudText(ctx, 'FT', x + 196, y + 44, 16, '#8fd8d2', 'left', 800);
  hudText(ctx, 'SPD', x + 18, y + 84, 15, '#8fd8d2', 'left', 800);
  hudText(ctx, String(Math.round(plane.speed)), x + 66, y + 94, 40, plane.stallWarn ? '#ff6b5e' : '#ffffff', 'left', 800);
  hudText(ctx, 'KT', x + 150, y + 94, 16, '#8fd8d2', 'left', 800);
  hudText(ctx, 'HDG', x + 18, y + 134, 15, '#8fd8d2', 'left', 800);
  hudText(ctx, String(Math.round(plane.hdg)).padStart(3, '0') + '°', x + 66, y + 144, 40, '#ffd166', 'left', 800);
  hudText(ctx, KP.compassLabel(plane.hdg), x + 182, y + 144, 20, '#ffd166', 'left', 800);
  var vs = Math.round(plane.vs / 10) * 10;
  hudText(ctx, 'V/S ' + (vs > 0 ? '+' : '') + vs + ' FPM', x + 18, y + 180, 17,
    vs < -650 ? '#ff6b5e' : '#bfe6ef', 'left', 800);
  hudText(ctx, plane.flap > 0.5 ? 'FLAPS ▼' : 'FLAPS ▲', x + 172, y + 180, 14,
    plane.flap > 0.5 ? '#2ec4b6' : 'rgba(234,246,242,0.55)', 'left', 800);
  KP.drawArtificialHorizon(ctx, x + 262, y + 58, 42, plane);
  /* Variometer needle beside the horizon ball. */
  var vx = x + 262, vy = y + 146;
  ctx.beginPath(); ctx.arc(vx, vy, 34, 0, 7);
  ctx.fillStyle = 'rgba(10,34,46,0.9)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  var ang = Math.max(-2.2, Math.min(2.2, plane.vs / 900)) * 0.9 - Math.PI / 2;
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(vx, vy);
  ctx.lineTo(vx + Math.cos(ang) * 26, vy + Math.sin(ang) * 26); ctx.stroke();
  hudText(ctx, 'VSI', vx, vy + 26, 10, '#8fd8d2', 'center', 800);
};

KP.drawSystemsPanel = function drawSystemsPanel(ctx, W, H, game) {
  var plane = game.plane, sortie = game.sortie;
  var w = 302, x = W - w - 16, y = H - 218;
  hudPanel(ctx, x, y, w, 202, 0.82);
  var fuelFrac = plane.fuel / plane.fuelCap;
  hudText(ctx, 'FUEL', x + 16, y + 30, 14, '#8fd8d2', 'left', 800);
  hudBar(ctx, x + 76, y + 17, 150, 15, fuelFrac, fuelFrac < 0.18 ? '#ff6b5e' : '#2ec4b6');
  hudText(ctx, Math.round(fuelFrac * 100) + '%', x + 234, y + 30, 16, '#ffffff', 'left', 800);
  hudText(ctx, 'THR', x + 16, y + 60, 14, '#8fd8d2', 'left', 800);
  hudBar(ctx, x + 76, y + 47, 150, 15, plane.throttle, '#ffd166');
  hudText(ctx, Math.round(plane.throttle * 100) + '%', x + 234, y + 60, 16, '#ffffff', 'left', 800);
  var cargoColor = plane.cargo > 70 ? '#38e08a' : plane.cargo > 40 ? '#ffd166' : '#ff6b5e';
  hudText(ctx, 'CARGO', x + 16, y + 90, 14, '#8fd8d2', 'left', 800);
  hudBar(ctx, x + 76, y + 77, 150, 15, plane.cargo / 100, cargoColor);
  hudText(ctx, Math.round(plane.cargo) + '%', x + 234, y + 90, 16, cargoColor, 'left', 800);
  hudText(ctx, KP.CARGO_KINDS[sortie.cargo].label, x + 16, y + 114, 14, '#ffd9a0', 'left', 800);
  if (sortie.cargo === 'goat') {
    hudText(ctx, 'GOAT PANIC', x + 16, y + 138, 13, '#ffb3c7', 'left', 800);
    hudBar(ctx, x + 116, y + 126, 110, 12, plane.goatPanic / 100, '#ff7aa8');
    hudText(ctx, plane.goatPanic > 55 ? 'BLEATING!' : plane.goatPanic > 25 ? 'uneasy' : 'calm',
      x + 234, y + 138, 13, '#ffb3c7', 'left', 800);
  } else {
    hudText(ctx, KP.CARGO_KINDS[sortie.cargo].rule, x + 16, y + 138, 12.5, 'rgba(234,246,242,0.78)', 'left', 600);
  }
  /* Wind arrow relative to the nose. */
  var wx = x + 52, wy = y + 172;
  ctx.beginPath(); ctx.arc(wx, wy, 24, 0, 7);
  ctx.fillStyle = 'rgba(10,34,46,0.9)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  var rel = (sortie.windFrom - plane.hdg) * Math.PI / 180;
  ctx.strokeStyle = '#2ec4b6'; ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(wx + Math.sin(rel) * 17, wy - Math.cos(rel) * 17);
  ctx.lineTo(wx - Math.sin(rel) * 13, wy + Math.cos(rel) * 13);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(wx - Math.sin(rel) * 15, wy + Math.cos(rel) * 15, 4, 0, 7);
  ctx.fillStyle = '#2ec4b6'; ctx.fill();
  hudText(ctx, 'WIND ' + String(sortie.windFrom).padStart(3, '0') + '° / ' + sortie.windKt + ' KT',
    x + 88, y + 166, 15, '#bfe6ef', 'left', 800);
  var cross = Math.abs(Math.sin((sortie.windFrom - plane.hdg) * Math.PI / 180)) * sortie.windKt;
  hudText(ctx, 'X-WIND ' + cross.toFixed(0) + ' KT' + (plane.ashHere > 0.3 ? ' · ASH ' + Math.round(plane.ashHere * 100) + '%' : ''),
    x + 88, y + 190, 14, cross > 15 ? '#ff6b5e' : '#8fd8d2', 'left', 800);
};

KP.drawTopBar = function drawTopBar(ctx, W, game) {
  var sortie = game.sortie;
  var dest = KP.airstripById(sortie.to);
  hudPanel(ctx, 16, 12, 404, 76, 0.80);
  hudText(ctx, '✉ KRAKATAU POST', 32, 40, 21, '#ffd166', 'left', 800);
  hudText(ctx, 'SORTIE ' + sortie.n + '/8 · ' + KP.CARGO_KINDS[sortie.cargo].label + ' → ' + dest.name,
    32, 66, 15.5, '#ffffff', 'left', 800);
  var distKm = Math.hypot(game.plane.x - dest.x, game.plane.y - dest.y);
  hudText(ctx, distKm.toFixed(1) + ' KM', 404, 40, 20, '#2ec4b6', 'right', 800);
  var rx = W - 316;
  hudPanel(ctx, rx, 12, 300, 76, 0.80);
  var erupt = game.eruptionSec;
  hudText(ctx, '🌋 ERUPTION IN', rx + 16, 38, 14, '#ffb3a0', 'left', 800);
  hudText(ctx, KP.formatClock(erupt), rx + 284, 42, 26, erupt < 300 ? '#ff6b5e' : '#ffd166', 'right', 800);
  hudText(ctx, 'SORTIE ' + KP.formatClock(game.sortieTimeLeft) + ' · ✉ ' + game.postmarks + ' postmarks · SCORE ' + game.score,
    rx + 16, 68, 13.5, '#ffffff', 'left', 700);
};

KP.drawTargetArrow = function drawTargetArrow(ctx, W, H, game) {
  var dest = KP.airstripById(game.sortie.to);
  var ring = KP.sortieRingPoint(game.sortie);
  var goal = game.plane.ringThreaded ? dest : ring;
  var bearing = KP.bearingDeg(game.plane.x, game.plane.y, goal.x, goal.y);
  var rel = KP.angleDiffDeg(bearing, game.plane.hdg);
  var cx = W / 2, cy = 116;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rel * Math.PI / 180);
  ctx.beginPath();
  ctx.moveTo(0, -17); ctx.lineTo(11, 10); ctx.lineTo(0, 4); ctx.lineTo(-11, 10); ctx.closePath();
  ctx.fillStyle = game.plane.ringThreaded ? '#2ec4b6' : '#ffd166'; ctx.fill();
  ctx.strokeStyle = 'rgba(7,26,36,0.8)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  var dist = Math.hypot(game.plane.x - goal.x, game.plane.y - goal.y);
  hudText(ctx, (game.plane.ringThreaded ? 'RUNWAY ' : 'RING ') + dist.toFixed(1) + ' KM',
    cx, cy + 34, 14, '#ffffff', 'center', 800);
};

KP.drawWarnings = function drawWarnings(ctx, W, game) {
  var plane = game.plane;
  var warnings = [];
  if (plane.stallWarn) warnings.push(['⚠ STALL — nose down, add power', '#ff6b5e']);
  if (plane.overSpeed) warnings.push(['⚠ OVERSPEED — cargo is suffering', '#ff6b5e']);
  if (plane.fuel <= 0 && !plane.onGround) warnings.push(['⚠ TANK DRY — glide her home', '#ff6b5e']);
  else if (plane.fuel / plane.fuelCap < 0.15) warnings.push(['LOW FUEL', '#ffd166']);
  if (plane.ashHere > 0.55) warnings.push(['ASH FRONT — turbulence, poor visibility', '#ffb3a0']);
  if (game.sortie.cargo === 'goat' && plane.goatPanic > 55) warnings.push(['🐐 BERLIAN IS PANICKING — level the wings', '#ffb3c7']);
  warnings.slice(0, 2).forEach(function (w, i) {
    var y = 224 + i * 34;
    hudPanel(ctx, W / 2 - 215, y - 24, 430, 32, 0.72);
    hudText(ctx, w[0], W / 2, y, 16, w[1], 'center', 800);
  });
};

KP.drawTutorialStrip = function drawTutorialStrip(ctx, W, H, game) {
  var plane = game.plane;
  var msg;
  if (game.mode !== 'fly') return;
  if (plane.onGround && plane.speed < 8) msg = 'W throttle up · ↑ climb at 65 kt · A/D bank · F flaps · B brake · N mouse steer';
  else if (plane.onGround) msg = 'Rolling… ease ↑ at 65 kt, then follow the gold ring arrow';
  else if (!plane.ringThreaded) msg = 'Thread the TARGET RING, mind the crosswind, watch cargo condition';
  else if (Math.hypot(plane.x - KP.airstripById(game.sortie.to).x, plane.y - KP.airstripById(game.sortie.to).y) < 7)
    msg = 'Final: F flaps, throttle back, sink under 220 fpm, gold strip';
  else msg = 'Ring threaded ✓ — line up on the runway, crab into the wind';
  hudPanel(ctx, W / 2 - 310, H - 44, 620, 32, 0.66);
  hudText(ctx, msg, W / 2, H - 22, 14.5, '#eaf6f2', 'center', 700);
};

KP.drawToast = function drawToast(ctx, W, game) {
  if (!game.toast || game.elapsed > game.toast.until) return;
  hudPanel(ctx, W / 2 - 300, 158, 600, 40, 0.85);
  hudText(ctx, game.toast.text, W / 2, 185, 18, '#ffd166', 'center', 800);
};

KP.drawHud = function drawHud(ctx, game) {
  var W = ctx.canvas.width, H = ctx.canvas.height;
  var dest = KP.airstripById(game.sortie.to);
  KP.drawTopBar(ctx, W, game);
  KP.drawCompassTape(ctx, W, game.plane, KP.bearingDeg(game.plane.x, game.plane.y, dest.x, dest.y));
  KP.drawTargetArrow(ctx, W, H, game);
  KP.drawPrimaryInstruments(ctx, H, game.plane);
  KP.drawSystemsPanel(ctx, W, H, game);
  KP.drawWarnings(ctx, W, game);
  KP.drawTutorialStrip(ctx, W, H, game);
  KP.drawToast(ctx, W, game);
  if (game.banner && game.elapsed < game.banner.until) {
    hudText(ctx, game.banner.title, W / 2, 262, 34, '#ffffff', 'center', 800);
    hudText(ctx, game.banner.sub, W / 2, 292, 17, '#ffd9a0', 'center', 700);
  }
};

/* Sortie briefing card, shown over live flight for the first seconds. */
KP.drawBriefingCard = function drawBriefingCard(ctx, W, game) {
  if (game.mode !== 'fly' || game.sortieElapsed > 11) return;
  var sortie = game.sortie, cust = KP.customerById(sortie.customer);
  var x = W / 2 - 330, y = 300, w = 660, h = 138;
  hudPanel(ctx, x, y, w, h, 0.84);
  hudText(ctx, 'SORTIE ' + sortie.n + ' — ' + KP.airstripById(sortie.from).name + ' → ' + KP.airstripById(sortie.to).name,
    x + 20, y + 28, 17, '#ffd166', 'left', 800);
  KP.wrapHudText(ctx, cust.name + ': “' + cust.story + '”', w - 40, 13.5, 2).forEach(function (line, i) {
    hudText(ctx, line, x + 20, y + 52 + i * 19, 13.5, '#ffffff', 'left', 600);
  });
  KP.wrapHudText(ctx, sortie.brief, w - 40, 13.5, 2).forEach(function (line, i) {
    hudText(ctx, line, x + 20, y + 92 + i * 19, 13.5, 'rgba(234,246,242,0.88)', 'left', 600);
  });
  hudText(ctx, 'Pay ' + sortie.pay + ' postmarks · wind ' + sortie.windFrom + '°/' + sortie.windKt +
    'kt · ' + KP.CARGO_KINDS[sortie.cargo].rule, x + 20, y + h - 10, 13, '#8fd8d2', 'left', 700);
};

/* Mini strait map with all sixteen strips for the refit hangar. */
KP.drawStraitMap = function drawStraitMap(ctx, x, y, w, h, game) {
  hudPanel(ctx, x, y, w, h, 0.88);
  hudText(ctx, 'SUNDA STRAIT — 16 AIRSTRIPS', x + 14, y + 24, 14, '#ffd166', 'left', 800);
  function mx(wx) { return x + 16 + (wx + 56) / 116 * (w - 32); }
  function my(wy) { return y + h - 14 - (wy + 38) / 104 * (h - 48); }
  KP.ASH_FRONTS.forEach(function (f) {
    ctx.beginPath();
    ctx.ellipse(mx(f.x), my(f.y), f.r / 116 * (w - 32), f.r / 104 * (h - 48), 0, 0, 7);
    ctx.fillStyle = 'rgba(120,112,105,0.35)'; ctx.fill();
  });
  ctx.beginPath(); ctx.arc(mx(0), my(0), 11, 0, 7);
  ctx.fillStyle = '#c94f38'; ctx.fill();
  hudText(ctx, '🌋', mx(0), my(0) + 5, 13, '#fff', 'center');
  KP.AIRSTRIPS.forEach(function (a) {
    var isFrom = a.id === game.sortie.from, isTo = a.id === game.sortie.to;
    ctx.beginPath(); ctx.arc(mx(a.x), my(a.y), isTo ? 6 : 4, 0, 7);
    ctx.fillStyle = isTo ? '#ffd166' : isFrom ? '#2ec4b6' : '#eaf6f2'; ctx.fill();
    if (isTo || isFrom) hudText(ctx, a.name.split(' ')[0], mx(a.x) + 8, my(a.y) + 4, 11, '#ffffff', 'left', 700);
  });
  var from = KP.airstripById(game.sortie.from), to = KP.airstripById(game.sortie.to);
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.moveTo(mx(from.x), my(from.y)); ctx.lineTo(mx(to.x), my(to.y)); ctx.stroke();
  ctx.setLineDash([]);
  hudText(ctx, 'grey = 3 ash fronts · dashed = next sortie', x + 14, y + h - 8, 11,
    'rgba(234,246,242,0.75)', 'left', 600);
};

/* Between sorties: spend postmarks on the twelve refits. */
KP.drawRefitHangar = function drawRefitHangar(ctx, game) {
  var W = ctx.canvas.width, H = ctx.canvas.height;
  game.buttons = [];
  ctx.fillStyle = 'rgba(5,18,26,0.38)'; ctx.fillRect(0, 0, W, H);
  var x = 44, y = 96, w = W - 88, h = 400;
  hudPanel(ctx, x, y, w, h, 0.93);
  hudText(ctx, '🔧 REFIT HANGAR — ' + KP.airstripById(game.sortie.from).name, x + 24, y + 34, 23, '#ffd166', 'left', 800);
  hudText(ctx, '✉ ' + game.postmarks + ' postmarks · click a refit or press 1–9, 0, -, = · Enter to fly sortie ' + game.sortie.n,
    x + 24, y + 58, 14.5, '#ffffff', 'left', 700);
  var cols = 3, cardW = (w - 380 - 48) / cols, cardH = 74;
  KP.REFITS.forEach(function (r, i) {
    var cxp = x + 24 + (i % cols) * (cardW + 10);
    var cyp = y + 70 + Math.floor(i / cols) * (cardH + 8);
    var owned = !!game.owned[r.id];
    var afford = game.postmarks >= r.cost;
    ctx.beginPath(); ctx.roundRect(cxp, cyp, cardW, cardH, 12);
    ctx.fillStyle = owned ? 'rgba(46,196,182,0.20)' : afford ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
    ctx.fill();
    ctx.strokeStyle = owned ? '#2ec4b6' : afford ? 'rgba(255,209,102,0.6)' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.6; ctx.stroke();
    hudText(ctx, '[' + (i < 9 ? i + 1 : i === 9 ? '0' : i === 10 ? '-' : '=') + '] ' + r.icon + ' ' + r.name,
      cxp + 12, cyp + 24, 14.5, owned ? '#2ec4b6' : '#ffffff', 'left', 800);
    hudText(ctx, owned ? 'FITTED ✓' : r.cost + ' ✉', cxp + cardW - 12, cyp + 24, 13.5,
      owned ? '#2ec4b6' : afford ? '#ffd166' : '#ff6b5e', 'right', 800);
    KP.wrapHudText(ctx, r.blurb, cardW - 24, 12.5, 2).forEach(function (line, li) {
      hudText(ctx, line, cxp + 12, cyp + 46 + li * 17, 12.5, 'rgba(234,246,242,0.88)', 'left', 600);
    });
    game.buttons.push({ x: cxp, y: cyp, w: cardW, h: cardH, action: 'refit', id: r.id });
  });
  KP.drawStraitMap(ctx, x + w - 348, y + 70, 324, 196, game);
  var cust = KP.customerById(game.sortie.customer);
  hudText(ctx, 'NEXT: SORTIE ' + game.sortie.n + ' · ' + KP.CARGO_KINDS[game.sortie.cargo].label, x + w - 348, y + 288, 15, '#ffd166', 'left', 800);
  hudText(ctx, cust.name, x + w - 348, y + 310, 13.5, '#ffffff', 'left', 700);
  KP.wrapHudText(ctx, game.sortie.brief, 324, 12.5, 2).forEach(function (line, li) {
    hudText(ctx, line, x + w - 348, y + 328 + li * 17, 12.5, 'rgba(234,246,242,0.85)', 'left', 600);
  });
  var bx = x + w - 348, by = y + h - 46;
  ctx.beginPath(); ctx.roundRect(bx, by, 324, 38, 12);
  ctx.fillStyle = '#c94f38'; ctx.fill();
  hudText(ctx, '▶ FLY SORTIE ' + game.sortie.n + '  (Enter)', bx + 162, by + 26, 17, '#ffffff', 'center', 800);
  game.buttons.push({ x: bx, y: by, w: 324, h: 38, action: 'fly' });
  /* PK-KPT herself, parked between the instrument clusters. */
  KP.drawMailPlane(ctx, W, H, game.plane, game.sortie, game.owned, game.elapsed,
    { cy: H - 92, scale: 0.44, flat: true, noShadow: true });
};

KP.drawLandedCard = function drawLandedCard(ctx, game) {
  var W = ctx.canvas.width;
  var v = game.lastVerdict, sortie = game.sortie;
  var x = W / 2 - 320, y = 210, w = 640, h = 252;
  hudPanel(ctx, x, y, w, h, 0.92);
  hudText(ctx, v.atDestination ? '✉ DELIVERED — ' + KP.airstripById(sortie.to).name : 'DOWN SAFE — ' + v.stripName,
    x + w / 2, y + 44, 24, '#ffd166', 'center', 800);
  hudText(ctx, 'LANDING GRADE', x + 40, y + 96, 14, '#8fd8d2', 'left', 800);
  hudText(ctx, v.grade, x + 40, y + 158, 74, v.grade === 'S' ? '#38e08a' : '#ffffff', 'left', 800);
  var lines = [
    'Sink ' + Math.round(v.sinkFpm) + ' fpm · crosswind ' + v.crosswindKt.toFixed(0) + ' kt',
    'Cargo condition ' + Math.round(game.plane.cargo) + '% · hull ' + Math.round(game.plane.hull) + '%',
    game.plane.ringThreaded ? 'Target ring threaded ✓ +120' : 'Target ring missed',
    v.atDestination ? 'Pay +' + game.lastPay + ' postmarks · score +' + game.lastScore
                    : 'Not the destination — take off again and finish the run (W, then ↑)'
  ];
  lines.forEach(function (line, i) {
    hudText(ctx, line, x + 170, y + 96 + i * 30, 16, '#ffffff', 'left', 700);
  });
  hudText(ctx, v.atDestination ? 'Enter — refit hangar & next sortie' : 'Enter — keep flying',
    x + w / 2, y + h - 24, 16, '#2ec4b6', 'center', 800);
  game.buttons = [{ x: x, y: y, w: w, h: h, action: 'confirm' }];
};

KP.drawEndCard = function drawEndCard(ctx, game) {
  var W = ctx.canvas.width, H = ctx.canvas.height;
  var won = game.mode === 'win';
  ctx.fillStyle = 'rgba(5,18,26,0.42)'; ctx.fillRect(0, 0, W, H);
  var x = W / 2 - 370, y = 150, w = 740, h = 400;
  hudPanel(ctx, x, y, w, h, 0.94);
  hudText(ctx, won ? '🌋✉ KRAKATAU POST — ALL 8 SORTIES DELIVERED' : '💥 ' + game.endTitle,
    x + w / 2, y + 52, 27, won ? '#38e08a' : '#ff6b5e', 'center', 800);
  hudText(ctx, game.endText, x + w / 2, y + 86, 15.5, '#ffffff', 'center', 600);
  var c = game.career;
  var stats = [
    ['Sorties delivered', c.delivered + ' / 8'],
    ['Target rings threaded', String(c.rings)],
    ['Best landing sink', c.bestSink === null ? '—' : Math.round(c.bestSink) + ' fpm'],
    ['Feats unlocked', Object.keys(c.feats).length + ' / 18'],
    ['Refits fitted', Object.keys(game.owned).length + ' / 12'],
    ['Final score', String(game.score)]
  ];
  stats.forEach(function (row, i) {
    var col = i % 2, rowI = Math.floor(i / 2);
    var sx = x + 56 + col * 340, sy = y + 140 + rowI * 52;
    hudText(ctx, row[0], sx, sy, 14, '#8fd8d2', 'left', 700);
    hudText(ctx, row[1], sx, sy + 28, 24, '#ffffff', 'left', 800);
  });
  var featNames = KP.FEATS.filter(function (f) { return c.feats[f.id]; })
    .map(function (f) { return '★ ' + f.name; }).join('   ');
  hudText(ctx, featNames || 'No feats yet — the strait is patient.', x + w / 2, y + h - 74, 13.5, '#ffd166', 'center', 700);
  hudText(ctx, 'Career log: ' + game.log.slice(-2).join(' · '), x + w / 2, y + h - 48, 12.5,
    'rgba(234,246,242,0.8)', 'center', 600);
  hudText(ctx, 'Enter — fly the strait again', x + w / 2, y + h - 20, 16, '#2ec4b6', 'center', 800);
  game.buttons = [{ x: x, y: y, w: w, h: h, action: 'confirm' }];
};

KP.drawHelpCard = function drawHelpCard(ctx, game) {
  var W = ctx.canvas.width;
  var x = W / 2 - 300, y = 140, w = 600, h = 430;
  hudPanel(ctx, x, y, w, h, 0.95);
  hudText(ctx, '✉ KRAKATAU POST — PILOT NOTES', x + w / 2, y + 40, 22, '#ffd166', 'center', 800);
  hudText(ctx, '8 sorties · 16 airstrips · 3 ash fronts · 12 refits · 18 feats', x + w / 2, y + 66, 14, '#8fd8d2', 'center', 700);
  KP.CONTROL_HELP.forEach(function (row, i) {
    hudText(ctx, row[0], x + 48, y + 104 + i * 27, 15, '#ffffff', 'left', 800);
    hudText(ctx, row[1], x + 300, y + 104 + i * 27, 15, 'rgba(234,246,242,0.88)', 'left', 600);
  });
  hudText(ctx, 'Land soft, thread rings, keep the goat calm. H to close.', x + w / 2, y + h - 20, 14, '#2ec4b6', 'center', 700);
};

KP.drawPausedCard = function drawPausedCard(ctx, game) {
  var W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.fillStyle = 'rgba(5,18,26,0.45)'; ctx.fillRect(0, 0, W, H);
  hudText(ctx, '⏸ PAUSED', W / 2, H / 2 - 10, 42, '#ffffff', 'center', 800);
  hudText(ctx, 'P to resume · R restart sortie · M mute · H help', W / 2, H / 2 + 30, 17, '#ffd9a0', 'center', 700);
};
