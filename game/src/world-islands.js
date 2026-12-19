'use strict';
/* The Sunda Strait world: deterministic islands, the volcano, ships,
   lighthouses and ash fronts. No randomness at runtime — a seeded hash
   shapes every coastline so two runs draw the identical strait. */
window.KP = window.KP || {};

KP.VOLCANO = { x: 0, y: 0, r: 6.2, peak: 5200, name: 'Anak Krakatau' };

KP.seededNoise = function seededNoise(seed, i) {
  var v = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

KP.islandCoastRadius = function islandCoastRadius(island, angle, seed) {
  var wobble = 0.78
    + 0.16 * Math.sin(angle * 3 + seed)
    + 0.10 * Math.sin(angle * 5 - seed * 2.1)
    + 0.06 * Math.sin(angle * 9 + seed * 4.7);
  return island.r * wobble;
};

/* Ground elevation in feet at a map point; 0 is open sea. */
KP.groundElevationFt = function groundElevationFt(x, y) {
  var best = 0;
  var all = KP.AIRSTRIPS.concat([KP.VOLCANO]);
  for (var i = 0; i < all.length; i++) {
    var isl = all[i];
    var d = Math.hypot(x - isl.x, y - isl.y);
    var coast = KP.islandCoastRadius(isl, Math.atan2(y - isl.y, x - isl.x), i * 1.37 + 2);
    if (d < coast) {
      var t = 1 - d / coast;
      var h = isl.peak * Math.pow(t, 1.6);
      /* Flatten a shelf where the airstrip sits so strips are landable. */
      if (isl.runway && d < 1.6) h = Math.min(h, 60 + d * 40);
      if (h > best) best = h;
    }
  }
  return best;
};

KP.nearestAirstrip = function nearestAirstrip(x, y) {
  var best = null, bestD = 1e9;
  KP.AIRSTRIPS.forEach(function (a) {
    var d = Math.hypot(x - a.x, y - a.y);
    if (d < bestD) { bestD = d; best = a; }
  });
  return { strip: best, km: bestD };
};

/* Ships on the ferry lanes and lighthouse rocks, placed once. */
KP.SHIPS = [
  { x: 12, y: 22, hdg: 118, name: 'KM Sunda Jaya', kind: 'ferry' },
  { x: -16, y: 30, hdg: 64, name: 'KM Merak Star', kind: 'ferry' },
  { x: 26, y: -8, hdg: 205, name: 'MV Copra Queen', kind: 'cargo' },
  { x: -30, y: -6, hdg: 92, name: 'MV Ash Runner', kind: 'cargo' },
  { x: 6, y: -24, hdg: 340, name: 'KM Krakatau', kind: 'ferry' },
  { x: -6, y: 48, hdg: 150, name: 'KM Bakauheni', kind: 'ferry' }
];
KP.LIGHTHOUSES = [
  { x: 17.5, y: -4.5, name: 'Sangiang Light' },
  { x: 35.5, y: -27.5, name: 'Anyer Light' },
  { x: -25.5, y: 15.5, name: 'Sebesi Light' },
  { x: -9.5, y: 39.5, name: 'Bakauheni Light' }
];
KP.PALM_CLUSTERS = [];
(function plantPalms() {
  KP.AIRSTRIPS.forEach(function (a, ai) {
    for (var i = 0; i < 26; i++) {
      var ang = KP.seededNoise(ai + 3, i) * Math.PI * 2;
      var rad = a.r * (0.25 + 0.62 * KP.seededNoise(ai + 9, i));
      KP.PALM_CLUSTERS.push({
        x: a.x + Math.cos(ang) * rad,
        y: a.y + Math.sin(ang) * rad,
        s: 0.7 + KP.seededNoise(ai + 21, i) * 0.8
      });
    }
  });
})();

/* Ash density 0..1 at a point, fronts drift slowly east with time. */
KP.ashDensityAt = function ashDensityAt(x, y, elapsedSec) {
  var total = 0;
  KP.ASH_FRONTS.forEach(function (f) {
    var cx = f.x + Math.sin(elapsedSec * 0.004 * f.drift + f.id) * 4;
    var cy = f.y + Math.cos(elapsedSec * 0.003 * f.drift + f.id * 2) * 3;
    var d = Math.hypot(x - cx, y - cy);
    if (d < f.r) total += f.density * Math.pow(1 - d / f.r, 1.3);
  });
  return Math.min(1, total);
};

KP.bearingDeg = function bearingDeg(fromX, fromY, toX, toY) {
  var deg = Math.atan2(toX - fromX, toY - fromY) * 180 / Math.PI;
  return (deg + 360) % 360;
};
KP.angleDiffDeg = function angleDiffDeg(a, b) {
  var d = (a - b) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
};
KP.compassLabel = function compassLabel(hdg) {
  var pts = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return pts[Math.round(((hdg % 360) + 360) % 360 / 45) % 8];
};
KP.formatClock = function formatClock(sec) {
  sec = Math.max(0, Math.ceil(sec));
  var m = Math.floor(sec / 60), s = sec % 60;
  return m + ':' + (s < 10 ? '0' : '') + s;
};
