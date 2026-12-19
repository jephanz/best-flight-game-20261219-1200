'use strict';
/* Chase-view renderer: pseudo-3D projection of the strait — sea, islands,
   Anak Krakatau, runways, target ring, ships, lighthouses, ash — and a
   detailed vector mail plane banked in the foreground. */
window.KP = window.KP || {};

KP.makeCamera = function makeCamera(plane, W, H) {
  var hdgRad = plane.hdg * Math.PI / 180;
  return {
    x: plane.x, y: plane.y, alt: plane.alt, hdg: plane.hdg,
    fwdX: Math.sin(hdgRad), fwdY: Math.cos(hdgRad),
    rightX: Math.cos(hdgRad), rightY: -Math.sin(hdgRad),
    cx: W / 2, horizon: H * 0.455 + plane.pitch * 5.2, focal: W * 0.52, W: W, H: H
  };
};

KP.projectPoint = function projectPoint(cam, x, y, altFt) {
  var dx = x - cam.x, dy = y - cam.y;
  var forward = dx * cam.fwdX + dy * cam.fwdY;
  var right = dx * cam.rightX + dy * cam.rightY;
  if (forward < 0.35) return null;
  /* Vertical exaggeration: real strait relief would be a sliver at
     these distances, so altitude differences draw three times tall. */
  var altKm = (altFt - cam.alt) / 3280 * 3.0;
  return {
    x: cam.cx + (right / forward) * cam.focal,
    y: cam.horizon - (altKm / forward) * cam.focal,
    forward: forward,
    scale: cam.focal / forward
  };
};

function poly(ctx, pts, fill) {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
}
function label(ctx, text, x, y, size, color, align) {
  ctx.font = '700 ' + size + 'px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = align || 'center';
  ctx.fillStyle = 'rgba(6,24,32,0.55)';
  ctx.fillText(text, x + 1, y + 1);
  ctx.fillStyle = color || '#eaf6f2';
  ctx.fillText(text, x, y);
}

KP.drawSkyAndSea = function drawSkyAndSea(ctx, cam, plane, elapsed) {
  var W = cam.W, H = cam.H;
  var sky = ctx.createLinearGradient(0, 0, 0, cam.horizon + 60);
  sky.addColorStop(0, '#173f5e'); sky.addColorStop(0.45, '#2e7d9b');
  sky.addColorStop(0.8, '#e8a56b'); sky.addColorStop(1, '#f7c98b');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  /* Low sun over the strait, fixed bearing so turns feel real. */
  var sun = KP.projectPoint(cam, cam.x + Math.sin(1.9) * 90, cam.y + Math.cos(1.9) * 90, 2600);
  if (sun) {
    var glow = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 190);
    glow.addColorStop(0, 'rgba(255,214,150,0.95)');
    glow.addColorStop(0.25, 'rgba(255,170,90,0.45)');
    glow.addColorStop(1, 'rgba(255,170,90,0)');
    ctx.fillStyle = glow; ctx.fillRect(sun.x - 200, sun.y - 200, 400, 400);
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 30, 0, 7); ctx.fillStyle = '#ffe3ae'; ctx.fill();
  }
  /* Sea below the horizon with deterministic sparkle lanes. */
  var sea = ctx.createLinearGradient(0, cam.horizon, 0, H);
  sea.addColorStop(0, '#2b7f8f'); sea.addColorStop(0.35, '#17657c'); sea.addColorStop(1, '#0b3d55');
  ctx.fillStyle = sea;
  ctx.beginPath();
  ctx.moveTo(-W * 0.4, cam.horizon); ctx.lineTo(W * 1.4, cam.horizon);
  ctx.lineTo(W * 1.4, H * 1.3); ctx.lineTo(-W * 0.4, H * 1.3); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(190,240,235,0.20)'; ctx.lineWidth = 2;
  for (var i = 0; i < 46; i++) {
    var laneY = cam.horizon + 14 + Math.pow(KP.seededNoise(31, i), 1.6) * (H - cam.horizon);
    var laneX = KP.seededNoise(47, i) * W * 1.3 - W * 0.15 + Math.sin(elapsed * 0.4 + i) * 6;
    var len = 18 + KP.seededNoise(59, i) * 90 * ((laneY - cam.horizon) / H + 0.3);
    ctx.beginPath(); ctx.moveTo(laneX, laneY); ctx.lineTo(laneX + len, laneY); ctx.stroke();
  }
  /* Drifting cloud banks. */
  for (var c = 0; c < 14; c++) {
    var cxp = cam.x + Math.sin(c * 2.39) * (34 + c * 3);
    var cyp = cam.y + Math.cos(c * 2.39) * (34 + c * 3);
    var p = KP.projectPoint(cam, cxp, cyp, 5800 + (c % 4) * 800);
    if (!p || p.forward > 95) continue;
    var w = Math.min(300, p.scale * 7);
    ctx.fillStyle = 'rgba(250,240,230,0.34)';
    for (var b = 0; b < 4; b++) {
      ctx.beginPath();
      ctx.ellipse(p.x + (b - 1.5) * w * 0.24, p.y + (b % 2) * 7, w * 0.30, w * 0.085, 0, 0, 7);
      ctx.fill();
    }
  }
};

KP.drawIsland = function drawIsland(ctx, cam, island, seed, isVolcano, elapsed, eruptionHeat, hideLabel) {
  var centre = KP.projectPoint(cam, island.x, island.y, 0);
  var dist = Math.hypot(island.x - cam.x, island.y - cam.y);
  if (!centre || centre.forward > 120) return;
  var coastPts = [], innerPts = [], ridgePts = [];
  var steps = 26;
  for (var i = 0; i < steps; i++) {
    var ang = i / steps * Math.PI * 2;
    var r = KP.islandCoastRadius(island, ang, seed);
    var px = island.x + Math.cos(ang) * r, py = island.y + Math.sin(ang) * r;
    var p = KP.projectPoint(cam, px, py, 0);
    if (p) coastPts.push(p);
    var q = KP.projectPoint(cam, island.x + Math.cos(ang) * r * 0.72, island.y + Math.sin(ang) * r * 0.72, island.peak * 0.22);
    if (q) innerPts.push(q);
    var s = KP.projectPoint(cam, island.x + Math.cos(ang) * r * 0.38, island.y + Math.sin(ang) * r * 0.38, island.peak * 0.55);
    if (s) ridgePts.push(s);
  }
  if (coastPts.length < 8) return;
  poly(ctx, coastPts, isVolcano ? '#5c4a3d' : '#d9b878');
  poly(ctx, innerPts, isVolcano ? '#4a3b33' : '#2e7d4f');
  poly(ctx, ridgePts, isVolcano ? '#3a2f2b' : '#256b43');
  ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.lineWidth = 1.4;
  [innerPts, ridgePts].forEach(function (ringPts) {
    if (ringPts.length < 8) return;
    ctx.beginPath();
    ctx.moveTo(ringPts[0].x, ringPts[0].y);
    ringPts.forEach(function (p) { ctx.lineTo(p.x, p.y); });
    ctx.closePath(); ctx.stroke();
  });
  var peak = KP.projectPoint(cam, island.x, island.y, island.peak);
  if (peak && ridgePts.length > 6) {
    var left = ridgePts[Math.floor(ridgePts.length * 0.72)];
    var right = ridgePts[Math.floor(ridgePts.length * 0.22)];
    poly(ctx, [left, peak, right], isVolcano ? '#2e2422' : '#1d5c39');
    if (isVolcano) KP.drawVolcanoPlume(ctx, peak, dist, elapsed, eruptionHeat);
  }
  if (!hideLabel && dist < 46 && centre.x > -80 && centre.x < cam.W + 80) {
    var nameY = Math.min(cam.H - 90, Math.max(70, (peak ? peak.y : centre.y) - 14));
    label(ctx, (isVolcano ? '▲ ' : '') + island.name.toUpperCase(), centre.x, nameY, dist < 20 ? 15 : 12,
      isVolcano ? '#ffd9a0' : 'rgba(234,246,242,0.92)');
  }
};

KP.drawVolcanoPlume = function drawVolcanoPlume(ctx, peak, dist, elapsed, heat) {
  var base = Math.max(16, 900 / Math.max(8, dist));
  for (var i = 0; i < 16; i++) {
    var t = i / 15;
    var sway = Math.sin(elapsed * 0.35 + i * 0.8) * base * 0.35 + t * base * 2.6;
    var px = peak.x + sway, py = peak.y - 8 - t * base * 4.4;
    var r = base * (0.55 + t * 1.5);
    ctx.beginPath();
    ctx.ellipse(px, py, r, r * 0.52, 0, 0, 7);
    ctx.fillStyle = 'rgba(' + (70 + i * 5) + ',' + (62 + i * 4) + ',' + (58 + i * 4) + ',' + (0.55 - t * 0.30) + ')';
    ctx.fill();
  }
  if (heat > 0.25) {
    var glowR = base * (0.5 + heat);
    var g = ctx.createRadialGradient(peak.x, peak.y, 2, peak.x, peak.y, glowR * 2.4);
    g.addColorStop(0, 'rgba(255,120,40,' + (0.55 * heat) + ')');
    g.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(peak.x - glowR * 2.4, peak.y - glowR * 2.4, glowR * 4.8, glowR * 4.8);
    ctx.beginPath(); ctx.ellipse(peak.x, peak.y, base * 0.42, base * 0.16, 0, 0, 7);
    ctx.fillStyle = 'rgba(255,140,50,0.9)'; ctx.fill();
  }
};

KP.drawRunway = function drawRunway(ctx, cam, strip, isDestination, sortie, elapsed) {
  var headingDeg = KP.seededNoise(strip.x, strip.y) * 140 + 20;
  if (isDestination) {
    var dep = KP.airstripById(sortie.from);
    headingDeg = KP.bearingDeg(dep.x, dep.y, strip.x, strip.y);
  }
  var heading = headingDeg * Math.PI / 180;
  var lenKm = strip.runway / 1000 * 9.0, widKm = 0.34;
  var fx = Math.sin(heading), fy = Math.cos(heading);
  var rx = Math.cos(heading), ry = -Math.sin(heading);
  function corner(along, side) {
    return KP.projectPoint(cam,
      strip.x + fx * along + rx * side,
      strip.y + fy * along + ry * side, 65);
  }
  var c1 = corner(-lenKm / 2, -widKm), c2 = corner(-lenKm / 2, widKm);
  var c3 = corner(lenKm / 2, widKm), c4 = corner(lenKm / 2, -widKm);
  if (!c1 || !c2 || !c3 || !c4) return;
  var dist = Math.hypot(strip.x - cam.x, strip.y - cam.y);
  if (dist > 70) return;
  poly(ctx, [c1, c2, c3, c4], isDestination ? '#26313a' : '#3a454e');
  ctx.strokeStyle = isDestination ? '#ffd166' : 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(1.5, Math.min(5, 60 / Math.max(4, dist)));
  ctx.beginPath(); ctx.moveTo(c1.x, c1.y); ctx.lineTo(c2.x, c2.y); ctx.lineTo(c3.x, c3.y); ctx.lineTo(c4.x, c4.y); ctx.closePath(); ctx.stroke();
  /* Centreline dashes and threshold bars. */
  ctx.strokeStyle = '#ffffff';
  for (var i = 0; i < 7; i++) {
    var a = -lenKm / 2 + (i + 0.4) * lenKm / 7;
    var p1 = corner(a, 0), p2 = corner(a + lenKm / 16, 0);
    if (p1 && p2) { ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); }
  }
  for (var t = -2; t <= 2; t++) {
    var tp1 = corner(-lenKm / 2 + 0.05, t * widKm / 3);
    var tp2 = corner(-lenKm / 2 + 0.16, t * widKm / 3);
    if (tp1 && tp2) { ctx.beginPath(); ctx.moveTo(tp1.x, tp1.y); ctx.lineTo(tp2.x, tp2.y); ctx.stroke(); }
  }
  /* Windsock streaming with the sortie wind. */
  var sockBase = corner(-lenKm / 2, widKm * 2.4);
  if (sockBase && dist < 34) {
    var sockH = Math.max(10, Math.min(52, 300 / Math.max(4, dist)));
    ctx.strokeStyle = '#e8eef2'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(sockBase.x, sockBase.y); ctx.lineTo(sockBase.x, sockBase.y - sockH); ctx.stroke();
    var windRad = (sortie.windFrom + 180 - cam.hdg) * Math.PI / 180;
    var sx = sockBase.x + Math.sin(windRad) * sockH * 0.85;
    var sy = sockBase.y - sockH + Math.cos(windRad) * sockH * 0.12 + Math.sin(elapsed * 6) * 2;
    poly(ctx, [
      { x: sockBase.x, y: sockBase.y - sockH },
      { x: sx, y: sy - sockH * 0.10 },
      { x: sx, y: sy + sockH * 0.10 },
      { x: sockBase.x, y: sockBase.y - sockH + sockH * 0.22 }
    ], '#ff7a3c');
  }
  if (isDestination && dist < 40) {
    var mid = corner(0, 0);
    if (mid) label(ctx, '▼ ' + strip.name.toUpperCase() + ' · ' + strip.runway + 'm ' + strip.surface.toUpperCase(),
      mid.x, Math.max(96, mid.y - Math.max(26, 700 / Math.max(5, dist))), 15, '#ffd166');
  }
};

/* Village rooftops clustered by the strip — somebody is waiting there. */
KP.drawStripVillage = function drawStripVillage(ctx, cam, strip) {
  var dist = Math.hypot(strip.x - cam.x, strip.y - cam.y);
  if (dist > 26) return;
  for (var i = 0; i < 16; i++) {
    var ang = KP.seededNoise(strip.x + 5, i) * Math.PI * 2;
    var rad = 0.9 + KP.seededNoise(strip.y + 9, i) * 2.1;
    var p = KP.projectPoint(cam, strip.x + Math.cos(ang) * rad, strip.y + Math.sin(ang) * rad, 85);
    if (!p || p.forward < 1) continue;
    var s = Math.max(3, Math.min(30, p.scale * 0.045));
    ctx.fillStyle = i % 3 ? '#f2ede2' : '#e8d8b8';
    ctx.fillRect(p.x - s / 2, p.y - s * 0.55, s, s * 0.55);
    poly(ctx, [
      { x: p.x - s * 0.62, y: p.y - s * 0.55 },
      { x: p.x, y: p.y - s * 1.05 },
      { x: p.x + s * 0.62, y: p.y - s * 0.55 }
    ], i % 4 ? '#b8432f' : '#7a4a2e');
  }
};

KP.drawTargetRing = function drawTargetRing(ctx, cam, sortie, plane, elapsed) {
  if (plane.ringThreaded) return;
  var ring = KP.sortieRingPoint(sortie);
  var p = KP.projectPoint(cam, ring.x, ring.y, ring.alt);
  if (!p || p.forward > 60) return;
  var r = Math.max(18, Math.min(240, p.scale * 0.42));
  var pulse = 1 + Math.sin(elapsed * 3.2) * 0.045;
  ctx.lineWidth = Math.max(3, r * 0.075);
  ctx.strokeStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#2ec4b6';
  ctx.lineWidth = Math.max(2, r * 0.035);
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.86 * pulse, 0, 7); ctx.stroke();
  for (var i = 0; i < 8; i++) {
    var a = i / 8 * Math.PI * 2 + elapsed * 0.5;
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, Math.max(2.5, r * 0.045), 0, 7);
    ctx.fillStyle = i % 2 ? '#fff3d6' : '#ff7a3c'; ctx.fill();
  }
  if (p.forward < 30) label(ctx, 'TARGET RING · ' + ring.alt + ' FT', p.x, p.y - r - 12, 14, '#ffd166');
};

KP.drawShipsAndLights = function drawShipsAndLights(ctx, cam, elapsed) {
  KP.SHIPS.forEach(function (ship) {
    var p = KP.projectPoint(cam, ship.x, ship.y, 0);
    if (!p || p.forward > 65) return;
    var s = Math.max(6, Math.min(74, p.scale * 0.16));
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(p.x - s * 1.3, p.y + s * 0.22, s * 1.5, s * 0.16, 0, 0, 7); ctx.fill();
    poly(ctx, [
      { x: p.x - s, y: p.y }, { x: p.x + s, y: p.y },
      { x: p.x + s * 0.72, y: p.y + s * 0.34 }, { x: p.x - s * 0.72, y: p.y + s * 0.34 }
    ], ship.kind === 'ferry' ? '#274b63' : '#5a3b2e');
    ctx.fillStyle = '#f2ede2';
    ctx.fillRect(p.x - s * 0.55, p.y - s * 0.42, s * 1.05, s * 0.42);
    ctx.fillStyle = '#c94f38';
    ctx.fillRect(p.x + s * 0.18, p.y - s * 0.72, s * 0.20, s * 0.34);
    ctx.fillStyle = 'rgba(240,240,240,0.55)';
    ctx.beginPath(); ctx.ellipse(p.x + s * 0.42, p.y - s * 0.92, s * 0.34, s * 0.15, 0, 0, 7); ctx.fill();
    if (p.forward < 30) label(ctx, ship.name, p.x, p.y + s * 0.62, 11, 'rgba(234,246,242,0.85)');
  });
  KP.LIGHTHOUSES.forEach(function (lh) {
    var p = KP.projectPoint(cam, lh.x, lh.y, 0);
    if (!p || p.forward > 60) return;
    var s = Math.max(8, Math.min(92, p.scale * 0.20));
    poly(ctx, [
      { x: p.x - s * 0.20, y: p.y }, { x: p.x + s * 0.20, y: p.y },
      { x: p.x + s * 0.11, y: p.y - s }, { x: p.x - s * 0.11, y: p.y - s }
    ], '#f4f1e8');
    ctx.fillStyle = '#c94f38';
    ctx.fillRect(p.x - s * 0.16, p.y - s * 0.68, s * 0.32, s * 0.18);
    ctx.fillRect(p.x - s * 0.13, p.y - s * 0.36, s * 0.26, s * 0.16);
    var beam = 0.35 + 0.3 * Math.sin(elapsed * 1.4 + lh.x);
    var bg = ctx.createRadialGradient(p.x, p.y - s, 2, p.x, p.y - s, s * 1.7);
    bg.addColorStop(0, 'rgba(255,230,160,' + beam + ')');
    bg.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = bg;
    ctx.fillRect(p.x - s * 1.7, p.y - s * 2.7, s * 3.4, s * 3.4);
    ctx.beginPath(); ctx.arc(p.x, p.y - s, Math.max(2.5, s * 0.09), 0, 7);
    ctx.fillStyle = '#ffe9a8'; ctx.fill();
  });
  /* Palms near the camera sell the altitude. */
  KP.PALM_CLUSTERS.forEach(function (palm) {
    var p = KP.projectPoint(cam, palm.x, palm.y, 40);
    if (!p || p.forward > 17 || p.forward < 1.2) return;
    var s = Math.min(64, p.scale * 0.05) * palm.s;
    if (s < 5) return;
    ctx.strokeStyle = '#4a3524'; ctx.lineWidth = Math.max(1.5, s * 0.07);
    ctx.beginPath(); ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(p.x + s * 0.16, p.y - s * 0.6, p.x + s * 0.30, p.y - s); ctx.stroke();
    ctx.strokeStyle = '#2e8b57';
    for (var f = 0; f < 6; f++) {
      var a = -0.4 - f * 0.42;
      ctx.beginPath(); ctx.moveTo(p.x + s * 0.30, p.y - s);
      ctx.quadraticCurveTo(
        p.x + s * 0.30 + Math.cos(a) * s * 0.55, p.y - s + Math.sin(a) * s * 0.4 - s * 0.14,
        p.x + s * 0.30 + Math.cos(a) * s * 0.85, p.y - s + Math.sin(a) * s * 0.55 + s * 0.16);
      ctx.stroke();
    }
  });
};

KP.drawAshWeather = function drawAshWeather(ctx, cam, plane, stats, elapsed) {
  var W = cam.W, H = cam.H;
  var seen = plane.ashHere * stats.ashVision;
  if (seen > 0.03) {
    ctx.fillStyle = 'rgba(74,68,64,' + (seen * 0.52) + ')';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(220,214,205,' + (0.07 + seen * 0.24) + ')';
    ctx.lineWidth = 1.6;
    for (var i = 0; i < 70 * seen + 4; i++) {
      var x = KP.seededNoise(71, i) * W + ((elapsed * 190 + i * 37) % 140) - 70;
      var y = (KP.seededNoise(83, i) * H + elapsed * 260 + i * 53) % H;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 13, y + 24); ctx.stroke();
    }
  }
  /* Speed streaks at the frame edges. */
  if (plane.speed > 92 && !plane.onGround) {
    ctx.strokeStyle = 'rgba(255,255,255,' + Math.min(0.34, (plane.speed - 92) / 220) + ')';
    ctx.lineWidth = 2;
    for (var s = 0; s < 22; s++) {
      var side = s % 2 ? 1 : -1;
      var ex = W / 2 + side * (W * 0.34 + KP.seededNoise(97, s) * W * 0.16);
      var ey = KP.seededNoise(101, s) * H;
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + side * 46, ey + 7); ctx.stroke();
    }
  }
};

/* The mail plane herself: PK-KPT, a high-wing bush plane with floats or
   tundra tires, a spinning prop, and cargo visible in the rear window. */
KP.drawMailPlane = function drawMailPlane(ctx, W, H, plane, sortie, owned, elapsed, opts) {
  opts = opts || {};
  var cx = opts.cx || W / 2, cy = opts.cy || (H * 0.665 - plane.pitch * 2.2);
  var bank = plane.roll * Math.PI / 180 * 0.82;
  /* Shadow on sea or strip, shrinking with altitude. */
  var ground = KP.groundElevationFt(plane.x, plane.y);
  var agl = Math.max(0, plane.alt - ground);
  var shadowScale = Math.max(0.25, 1 - agl / 5200);
  if (!opts.noShadow) {
    ctx.beginPath();
    ctx.ellipse(cx + agl * 0.012, H * 0.90, 190 * shadowScale, 20 * shadowScale, 0, 0, 7);
    ctx.fillStyle = 'rgba(4,26,36,' + (0.34 * shadowScale) + ')'; ctx.fill();
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(opts.flat ? 0 : bank);
  var u = Math.min(W, H) / 720 * 0.94 * (opts.scale || 1);
  ctx.scale(u, u);
  /* Tailplane and fin behind the fuselage. */
  poly(ctx, [{ x: -92, y: 48 }, { x: -40, y: 34 }, { x: 40, y: 34 }, { x: 92, y: 48 }, { x: 76, y: 60 }, { x: -76, y: 60 }], '#b8432f');
  poly(ctx, [{ x: -14, y: 18 }, { x: 0, y: -52 }, { x: 16, y: 18 }], '#c94f38');
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(1, -34, 8, 0, 7); ctx.fill();
  /* Wings: high wing with struts, flap line, nav lights. */
  var flapDrop = plane.flap * 13;
  poly(ctx, [{ x: -252, y: -34 }, { x: -34, y: -58 }, { x: -30, y: -30 }, { x: -238, y: -6 + flapDrop }], '#e8e2d2');
  poly(ctx, [{ x: 252, y: -34 }, { x: 34, y: -58 }, { x: 30, y: -30 }, { x: 238, y: -6 + flapDrop }], '#f2ecdc');
  poly(ctx, [{ x: -252, y: -34 }, { x: -196, y: -41 }, { x: -192, y: -15 }, { x: -238, y: -6 + flapDrop }], '#c94f38');
  poly(ctx, [{ x: 252, y: -34 }, { x: 196, y: -41 }, { x: 192, y: -15 }, { x: 238, y: -6 + flapDrop }], '#c94f38');
  ctx.strokeStyle = 'rgba(70,60,50,0.65)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-128, -38); ctx.lineTo(-40, 34); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(128, -38); ctx.lineTo(40, 34); ctx.stroke();
  var blink = Math.sin(elapsed * 5.2) > 0.55;
  ctx.beginPath(); ctx.arc(-250, -30, 6, 0, 7); ctx.fillStyle = blink ? '#ff4444' : '#7a1f1f'; ctx.fill();
  ctx.beginPath(); ctx.arc(250, -30, 6, 0, 7); ctx.fillStyle = blink ? '#38e08a' : '#14532d'; ctx.fill();
  /* Fuselage. */
  var body = ctx.createLinearGradient(0, -70, 0, 80);
  body.addColorStop(0, '#f7f1de'); body.addColorStop(0.55, '#e9dfc6'); body.addColorStop(1, '#c9b489');
  ctx.beginPath();
  ctx.moveTo(0, -78);
  ctx.bezierCurveTo(40, -72, 52, -30, 50, 18);
  ctx.bezierCurveTo(48, 58, 28, 82, 0, 84);
  ctx.bezierCurveTo(-28, 82, -48, 58, -50, 18);
  ctx.bezierCurveTo(-52, -30, -40, -72, 0, -78);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(80,64,44,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  /* Cheatline and registration. */
  ctx.fillStyle = '#c94f38';
  ctx.fillRect(-50, 30, 100, 13);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-50, 43, 100, 5);
  label(ctx, 'PK-KPT', 0, 72, 16, '#274b63');
  /* Cabin glass with pilot and cargo. */
  ctx.beginPath();
  ctx.moveTo(-34, -52); ctx.lineTo(34, -52); ctx.lineTo(40, -8); ctx.lineTo(-40, -8); ctx.closePath();
  var glass = ctx.createLinearGradient(0, -54, 0, -6);
  glass.addColorStop(0, '#bfe6ef'); glass.addColorStop(1, '#3d7d99');
  ctx.fillStyle = glass; ctx.fill();
  ctx.strokeStyle = '#274b63'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(0, -8); ctx.stroke();
  ctx.beginPath(); ctx.arc(-15, -30, 10, 0, 7); ctx.fillStyle = '#8a5a3b'; ctx.fill();
  ctx.fillStyle = '#274b63'; ctx.fillRect(-26, -43, 22, 7);
  ctx.fillStyle = '#ffd166'; ctx.fillRect(-26, -37, 22, 3);
  if (sortie.cargo === 'goat') {
    ctx.beginPath(); ctx.ellipse(17, -26, 11, 13, 0, 0, 7); ctx.fillStyle = '#f4efe4'; ctx.fill();
    ctx.strokeStyle = '#8a7a5f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(10, -40, 6, 3.4, 5.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(24, -40, 6, 3.8, 6.0); ctx.stroke();
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(13, -29, 2.2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(21, -29, 2.2, 0, 7); ctx.fill();
    if (owned.blanket) { ctx.fillStyle = '#c94f38'; ctx.fillRect(6, -16, 22, 6); }
  } else {
    ctx.fillStyle = '#a9743f'; ctx.fillRect(6, -34, 24, 20);
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 2; ctx.strokeRect(6, -34, 24, 20);
    ctx.beginPath(); ctx.moveTo(6, -24); ctx.lineTo(30, -24); ctx.stroke();
    label(ctx, KP.CARGO_KINDS[sortie.cargo].label.split(' ')[0], 18, -19, 8, '#fff3d6');
  }
  /* Engine cowling and spinning prop ahead of the cabin. */
  ctx.beginPath(); ctx.ellipse(0, -66, 30, 17, 0, 0, 7);
  ctx.fillStyle = '#274b63'; ctx.fill();
  var propR = 68;
  ctx.beginPath(); ctx.ellipse(0, -70, propR, 13, 0, 0, 7);
  ctx.fillStyle = 'rgba(240,245,248,' + (0.10 + plane.throttle * 0.13) + ')'; ctx.fill();
  for (var b = 0; b < 2; b++) {
    var a = plane.propAngle + b * Math.PI;
    ctx.save(); ctx.translate(0, -70); ctx.rotate(a);
    ctx.beginPath(); ctx.ellipse(propR * 0.52, 0, propR * 0.52, 7.5, 0, 0, 7);
    ctx.fillStyle = 'rgba(38,34,30,0.82)'; ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.fillRect(propR * 0.88, -6, 12, 12);
    ctx.restore();
  }
  ctx.beginPath(); ctx.arc(0, -70, 11, 0, 7); ctx.fillStyle = '#c94f38'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -70, 5, 0, 7); ctx.fillStyle = '#ffd166'; ctx.fill();
  /* Exhaust puffs at high throttle. */
  if (plane.throttle > 0.55 && plane.fuel > 0) {
    for (var e = 0; e < 4; e++) {
      var et = ((elapsed * 2.4 + e * 0.27) % 1);
      ctx.beginPath();
      ctx.ellipse(38 + et * 46, 52 + et * 30, 7 + et * 17, 5 + et * 10, 0.5, 0, 7);
      ctx.fillStyle = 'rgba(235,230,220,' + (0.30 * (1 - et)) + ')'; ctx.fill();
    }
  }
  /* Gear: floats, tundra tires, or plain wheels. */
  ctx.strokeStyle = '#3a3a3a'; ctx.lineWidth = 6;
  if (owned.floats) {
    [-42, 42].forEach(function (gx) {
      ctx.beginPath(); ctx.moveTo(gx * 0.55, 62); ctx.lineTo(gx, 104); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(gx, 116, 17, 44, 0, 0, 7);
      ctx.fillStyle = '#2e7d9b'; ctx.fill();
      ctx.fillStyle = '#ffd166'; ctx.fillRect(gx - 17, 100, 34, 7);
    });
  } else {
    var tireR = owned.tundra ? 25 : 17;
    [-52, 52].forEach(function (gx) {
      ctx.beginPath(); ctx.moveTo(gx * 0.6, 58); ctx.lineTo(gx, 102); ctx.stroke();
      ctx.beginPath(); ctx.arc(gx, 108, tireR, 0, 7); ctx.fillStyle = '#1d2226'; ctx.fill();
      ctx.beginPath(); ctx.arc(gx, 108, tireR * 0.45, 0, 7); ctx.fillStyle = '#cfd8dc'; ctx.fill();
    });
    ctx.beginPath(); ctx.arc(0, 118, 11, 0, 7); ctx.fillStyle = '#1d2226'; ctx.fill();
  }
  ctx.restore();
};

/* Full world frame, rolled slightly against the bank so the horizon
   tilts like a real chase camera that trusts its pilot. */
KP.drawWorld = function drawWorld(ctx, game) {
  var W = ctx.canvas.width, H = ctx.canvas.height;
  var plane = game.plane, sortie = game.sortie;
  var cam = KP.makeCamera(plane, W, H);
  KP.drawSkyAndSea(ctx, cam, plane, game.elapsed);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-plane.roll * Math.PI / 180 * 0.42);
  ctx.translate(-W / 2, -H / 2);
  var heat = Math.max(0, Math.min(1, 1 - game.eruptionSec / 1500));
  var sorted = KP.AIRSTRIPS.map(function (a, i) {
    return { a: a, seed: i * 1.37 + 2, d: Math.hypot(a.x - plane.x, a.y - plane.y) };
  }).sort(function (p, q) { return q.d - p.d; });
  var volcanoDist = Math.hypot(KP.VOLCANO.x - plane.x, KP.VOLCANO.y - plane.y);
  var volcanoDrawn = false;
  sorted.forEach(function (entry) {
    if (!volcanoDrawn && entry.d < volcanoDist) {
      KP.drawIsland(ctx, cam, KP.VOLCANO, 7.7, true, game.elapsed, heat);
      volcanoDrawn = true;
    }
    KP.drawIsland(ctx, cam, entry.a, entry.seed, false, game.elapsed, 0, entry.a.id === sortie.to);
  });
  if (!volcanoDrawn) KP.drawIsland(ctx, cam, KP.VOLCANO, 7.7, true, game.elapsed, heat);
  KP.drawShipsAndLights(ctx, cam, game.elapsed);
  KP.AIRSTRIPS.forEach(function (a) {
    if (a.id !== sortie.to) KP.drawRunway(ctx, cam, a, false, sortie, game.elapsed);
  });
  KP.drawRunway(ctx, cam, KP.airstripById(sortie.to), true, sortie, game.elapsed);
  KP.drawStripVillage(ctx, cam, KP.airstripById(sortie.to));
  KP.drawStripVillage(ctx, cam, KP.nearestAirstrip(plane.x, plane.y).strip);
  KP.drawTargetRing(ctx, cam, sortie, plane, game.elapsed);
  ctx.restore();
  KP.drawAshWeather(ctx, cam, plane, game.stats, game.elapsed);
  if (game.mode !== 'refit') KP.drawMailPlane(ctx, W, H, plane, sortie, game.owned, game.elapsed);
};
