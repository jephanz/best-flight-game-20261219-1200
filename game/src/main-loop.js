'use strict';
/* Main loop and career state machine: eight chained sorties against the
   eruption clock, refit hangar between them, feats, landing judgement,
   and deterministic ?shot=1..4 scenes for screenshots. */
window.KP = window.KP || {};

KP.TITLE_LINE = 'KRAKATAU POST: 8 sorties, 16 airstrips, 3 ash fronts, 12 refits, 18 feats — ' +
  'fly mail, medicine and one very nervous goat across the Sunda Strait before Anak Krakatau blows';

KP.newCareerStats = function newCareerStats() {
  return {
    delivered: 0, rings: 0, bestSink: null, perfectCargo: 0, goatScore: 0,
    ashSeconds: 0, deadstickLandings: 0, waterLandings: 0, crosswindBest: 0,
    topSpeed: 0, topAlt: 0, refitsOwned: 0, feats: {}
  };
};

KP.createGame = function createGame() {
  var game = {
    mode: 'fly', paused: false, help: false, shotMode: 0,
    sortieIndex: 0, sortie: KP.SORTIES[0], plane: null,
    owned: {}, stats: KP.computeRefitStats({}),
    postmarks: 260, score: 0, career: KP.newCareerStats(),
    elapsed: 0, sortieElapsed: 0, sortieTimeLeft: 420, eruptionSec: 1920,
    toast: null, banner: null, buttons: [], log: ['PK-KPT fueled at Anyer. The strait is yours.'],
    lastVerdict: null, lastPay: 0, lastScore: 0,
    endTitle: '', endText: '', endAction: 'restart-sortie',
    warnBeepAt: 0, goatBleatAt: 0
  };
  KP.startSortie(game, 0, false);
  return game;
};

KP.startSortie = function startSortie(game, index, keepCareer) {
  game.sortieIndex = index;
  game.sortie = KP.SORTIES[index];
  game.stats = KP.computeRefitStats(game.owned);
  game.plane = KP.newPlaneState(game.sortie, game.stats);
  game.sortieElapsed = 0;
  game.sortieTimeLeft = game.sortie.minutes * 60;
  game.mode = 'fly';
  game.paused = false;
  game.banner = {
    title: 'SORTIE ' + game.sortie.n + ' — ' + KP.CARGO_KINDS[game.sortie.cargo].label,
    sub: KP.airstripById(game.sortie.from).name + ' → ' + KP.airstripById(game.sortie.to).name +
      ' · throttle up with W, climb with ↑',
    until: game.elapsed + 4.2
  };
  if (!keepCareer) game.log.push('Sortie ' + game.sortie.n + ' briefed at ' + KP.airstripById(game.sortie.from).name + '.');
};

KP.showToast = function showToast(game, text, seconds) {
  game.toast = { text: text, until: game.elapsed + (seconds || 3.4) };
};

KP.checkFeats = function checkFeats(game, audio) {
  game.career.refitsOwned = Object.keys(game.owned).length;
  KP.FEATS.forEach(function (feat) {
    if (game.career.feats[feat.id]) return;
    if (feat.test(game.career)) {
      game.career.feats[feat.id] = true;
      game.score += 150;
      KP.showToast(game, '★ FEAT UNLOCKED — ' + feat.name + '  (+150)', 4);
      game.log.push('Feat: ' + feat.name + '.');
      if (audio) audio.featChime();
    }
  });
};

KP.buyRefit = function buyRefit(game, refitId, audio) {
  var refit = KP.refitById(refitId);
  if (!refit || game.owned[refitId]) return;
  if (game.postmarks < refit.cost) {
    KP.showToast(game, 'Not enough postmarks for ' + refit.name + ' (' + refit.cost + ' ✉)');
    if (audio) audio.warningBeep();
    return;
  }
  game.postmarks -= refit.cost;
  game.owned[refitId] = true;
  game.stats = KP.computeRefitStats(game.owned);
  KP.showToast(game, '🔧 ' + refit.name + ' fitted to PK-KPT');
  game.log.push('Refit fitted: ' + refit.name + '.');
  if (audio) audio.ringChime();
  KP.checkFeats(game, audio);
};

KP.finishSortieDelivery = function finishSortieDelivery(game, verdict, audio) {
  var plane = game.plane, sortie = game.sortie;
  game.career.delivered += 1;
  if (game.career.bestSink === null || verdict.sinkFpm < game.career.bestSink) game.career.bestSink = verdict.sinkFpm;
  if (plane.cargo >= 99.5) game.career.perfectCargo += 1;
  if (sortie.cargo === 'goat') game.career.goatScore = Math.max(game.career.goatScore, plane.cargo);
  if (plane.fuel <= 0) game.career.deadstickLandings += 1;
  if (verdict.onWater) game.career.waterLandings += 1;
  game.career.crosswindBest = Math.max(game.career.crosswindBest, verdict.crosswindKt);
  var timeBonus = Math.round(Math.max(0, game.sortieTimeLeft) / 6);
  game.lastPay = Math.round(sortie.pay * (0.45 + plane.cargo / 100 * 0.75)) + timeBonus;
  game.lastScore = KP.landingScorePoints(verdict, plane, game.stats) + timeBonus;
  game.postmarks += game.lastPay;
  game.score += game.lastScore;
  game.log.push('Sortie ' + sortie.n + ' delivered to ' + KP.airstripById(sortie.to).name +
    ' — grade ' + verdict.grade + ', cargo ' + Math.round(plane.cargo) + '%.');
  if (audio) { audio.landingThud(verdict.sinkFpm > 450); audio.fanfare(); }
  KP.checkFeats(game, audio);
  game.mode = 'landed';
};

KP.failRun = function failRun(game, title, text, audio) {
  game.mode = 'crashed';
  game.endTitle = title;
  game.endText = text;
  game.endAction = 'restart-sortie';
  game.log.push(title + ' on sortie ' + game.sortie.n + '.');
  if (audio) audio.landingThud(true);
};

KP.handleTouchdown = function handleTouchdown(game, audio) {
  var plane = game.plane;
  var verdict = KP.judgeTouchdown(plane, game.sortie, game.stats);
  game.lastVerdict = verdict;
  plane.cargo = Math.max(0, plane.cargo - verdict.cargoHarm);
  plane.hull = Math.max(0, plane.hull - verdict.hullHarm);
  plane.onGround = true;
  plane.alt = verdict.groundFt + 55;
  plane.vs = 0;
  if (verdict.crashed || plane.hull <= 0) {
    KP.failRun(game, 'PK-KPT IS DOWN',
      'Sink ' + Math.round(verdict.sinkFpm) + ' fpm at ' + Math.round(plane.speed) +
      ' kt near ' + verdict.stripName + '. The strait forgives; gravity itemises.', audio);
    return;
  }
  if (plane.cargo <= 0) {
    KP.failRun(game, 'CARGO LOST',
      'You landed, but ' + KP.CARGO_KINDS[game.sortie.cargo].label.toLowerCase() +
      ' did not survive the trip. ' + KP.customerById(game.sortie.customer).name.split(',')[0] + ' deserves a retry.', audio);
    return;
  }
  if (verdict.atDestination) {
    KP.finishSortieDelivery(game, verdict, audio);
  } else {
    game.mode = 'landed';
    game.lastPay = 0; game.lastScore = 0;
    if (audio) audio.landingThud(verdict.sinkFpm > 450);
    KP.showToast(game, 'Down at ' + verdict.stripName + ' — not the destination. Refuelled, ready to hop.');
    plane.fuel = plane.fuelCap;
  }
};

KP.confirmAdvance = function confirmAdvance(game, audio) {
  if (game.mode === 'landed') {
    if (game.lastVerdict && game.lastVerdict.atDestination) {
      if (game.sortieIndex >= KP.SORTIES.length - 1) {
        game.mode = 'win';
        game.endTitle = 'ALL DELIVERED';
        game.endText = 'Eight sorties, one goat, zero apologies. Anak Krakatau blows at an empty strait — ' +
          'every letter, vial and cake tier is home.';
        game.endAction = 'new-career';
        if (audio) audio.fanfare();
      } else {
        KP.startSortie(game, game.sortieIndex + 1, true);
        game.mode = 'refit';
        KP.showToast(game, '✉ Delivered. Refit before sortie ' + game.sortie.n + ', then Enter to fly.');
      }
    } else {
      game.mode = 'fly';
      game.plane.throttle = 0;
      game.plane.touchedDown = false;
    }
  } else if (game.mode === 'refit') {
    game.mode = 'fly';
    game.banner = {
      title: 'SORTIE ' + game.sortie.n + ' — ' + KP.CARGO_KINDS[game.sortie.cargo].label,
      sub: KP.airstripById(game.sortie.from).name + ' → ' + KP.airstripById(game.sortie.to).name,
      until: game.elapsed + 3.6
    };
  } else if (game.mode === 'crashed') {
    var keepEruption = Math.max(420, game.eruptionSec);
    KP.startSortie(game, game.sortieIndex, true);
    game.eruptionSec = keepEruption;
    KP.showToast(game, 'PK-KPT patched up. Sortie ' + game.sortie.n + ' again — softer this time.');
  } else if (game.mode === 'win') {
    var fresh = KP.createGame();
    Object.keys(fresh).forEach(function (k) { game[k] = fresh[k]; });
  }
};

KP.updateGame = function updateGame(game, input, audio, dt) {
  if (game.shotMode || game.paused || game.help) return;
  game.elapsed += dt;
  /* Panel clicks. */
  while (input.clickQueue.length) {
    var click = input.clickQueue.shift();
    for (var i = 0; i < game.buttons.length; i++) {
      var b = game.buttons[i];
      if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
        if (b.action === 'refit') KP.buyRefit(game, b.id, audio);
        else if (b.action === 'fly' || b.action === 'confirm') KP.confirmAdvance(game, audio);
        break;
      }
    }
  }
  if (game.mode !== 'fly') { if (audio) audio.updateEngine(game.plane); return; }

  game.sortieElapsed += dt;
  game.sortieTimeLeft -= dt;
  game.eruptionSec -= dt;
  if (game.eruptionSec <= 0) {
    KP.failRun(game, 'ANAK KRAKATAU BLEW',
      'The strait vanished under ash with sortie ' + game.sortie.n + ' still aboard. ' +
      game.career.delivered + ' of 8 deliveries made it home.', audio);
    game.endAction = 'restart-sortie';
    game.eruptionSec = 600;
    return;
  }
  if (game.sortieTimeLeft <= 0) {
    KP.failRun(game, 'TOO LATE',
      KP.customerById(game.sortie.customer).name.split(',')[0] +
      ' watched the light fail. The cargo is intact; the moment is not.', audio);
    return;
  }

  var cmd = KP.readFlightCommand(input);
  KP.stepFlight(game.plane, game.sortie, game.stats, cmd, dt, game.elapsed);
  var plane = game.plane;
  if (plane.onGround) plane.alt = KP.groundElevationFt(plane.x, plane.y) + 55;
  game.career.topSpeed = Math.max(game.career.topSpeed, plane.speed);
  game.career.topAlt = Math.max(game.career.topAlt, plane.alt);
  if (plane.ashHere > 0.3 && !plane.onGround) game.career.ashSeconds += dt;

  /* Target ring threading. */
  if (!plane.ringThreaded && !plane.onGround) {
    var ring = KP.sortieRingPoint(game.sortie);
    var ringDist = Math.hypot(plane.x - ring.x, plane.y - ring.y);
    if (ringDist < 1.15 && Math.abs(plane.alt - ring.alt) < 680) {
      plane.ringThreaded = true;
      game.career.rings += 1;
      game.score += 120;
      KP.showToast(game, '◎ TARGET RING THREADED +120 — now the runway');
      if (audio) audio.ringChime();
      KP.checkFeats(game, audio);
    }
  }

  /* Touchdown detection. */
  if (!plane.onGround && plane.airborneSec > 2.5 && plane.vs < 60) {
    var ground = KP.groundElevationFt(plane.x, plane.y);
    if (plane.alt <= ground + 58) KP.handleTouchdown(game, audio);
  }
  if (game.mode === 'fly' && plane.cargo <= 0 && !plane.onGround) {
    KP.failRun(game, 'CARGO RUINED ALOFT',
      'The ' + KP.CARGO_KINDS[game.sortie.cargo].label.toLowerCase() +
      ' gave up before the island did. Land gentler, bank softer, hurry less.', audio);
    return;
  }

  if (audio) {
    audio.updateEngine(plane);
    if ((plane.stallWarn || plane.overSpeed) && game.elapsed > game.warnBeepAt) {
      audio.warningBeep(); game.warnBeepAt = game.elapsed + 0.9;
    }
    if (game.sortie.cargo === 'goat' && plane.goatPanic > 55 && game.elapsed > game.goatBleatAt) {
      audio.goatBleat(); game.goatBleatAt = game.elapsed + 2.6;
    }
  }
  KP.checkFeats(game, audio);
};

KP.drawGame = function drawGame(ctx, game) {
  KP.drawWorld(ctx, game);
  KP.drawHud(ctx, game);
  KP.drawBriefingCard(ctx, ctx.canvas.width, game);
  if (game.mode === 'refit') KP.drawRefitHangar(ctx, game);
  else if (game.mode === 'landed') KP.drawLandedCard(ctx, game);
  else if (game.mode === 'win' || game.mode === 'crashed') KP.drawEndCard(ctx, game);
  else game.buttons = [];
  if (game.help) KP.drawHelpCard(ctx, game);
  if (game.paused) KP.drawPausedCard(ctx, game);
};

/* Deterministic screenshot scenes, built from the real game state. */
KP.applyShotPreset = function applyShotPreset(game, shot) {
  game.shotMode = shot;
  game.elapsed = 64;
  game.sortieElapsed = 42;
  game.banner = null; game.toast = null;
  function pose(sortieIndex, x, y, alt, hdg, speed, throttle, roll, pitch) {
    game.sortieIndex = sortieIndex;
    game.sortie = KP.SORTIES[sortieIndex];
    game.stats = KP.computeRefitStats(game.owned);
    game.plane = KP.newPlaneState(game.sortie, game.stats);
    var p = game.plane;
    p.x = x; p.y = y; p.alt = alt; p.hdg = hdg; p.speed = speed;
    p.throttle = throttle; p.roll = roll; p.pitch = pitch;
    p.onGround = false; p.airborneSec = 90; p.propAngle = 0.7;
    p.fuel = p.fuelCap * 0.74; p.cargo = 96; p.vs = pitch * 90;
    return p;
  }
  if (shot === 1) {
    game.owned = { tundra: true, lamps: true, crate: true, prop: true };
    game.postmarks = 640; game.score = 2840; game.eruptionSec = 1122;
    var p1 = pose(6, -30, -13.4, 1920, 73, 99, 0.74, -11, 3);
    p1.ashHere = 0.34; p1.cargo = 97;
    game.sortieTimeLeft = 318;
    KP.showToast(game, '◎ TARGET RING AHEAD — plasma for the caldera camp', 9999);
  } else if (shot === 2) {
    game.owned = { flaps: true, brakes: true, radioalt: true, crate: true };
    game.postmarks = 430; game.score = 1710; game.eruptionSec = 1335;
    var p2 = pose(2, -10.6, 38.2, 460, 34, 69, 0.36, 13, -4);
    p2.flap = 1; p2.ringThreaded = true; p2.cargo = 93; p2.vs = -240; p2.ashHere = 0.18;
    game.sortieTimeLeft = 204;
    KP.showToast(game, 'FINAL — crosswind 16 kt, sink 240 fpm, medicine aboard', 9999);
  } else if (shot === 3) {
    game.owned = { tundra: true, tank: true, lamps: true, crate: true, tarp: true };
    game.postmarks = 780; game.score = 2210; game.eruptionSec = 1240;
    game.career.delivered = 3; game.career.rings = 3;
    var p3 = pose(3, -8, 42, 115, 275, 0, 0, 0, 0);
    p3.onGround = true; p3.cargo = 100; p3.fuel = p3.fuelCap;
    game.mode = 'refit';
    game.sortieTimeLeft = 360;
  } else if (shot === 4) {
    game.owned = { floats: true, lamps: true, blanket: true, tank: true, prop: true, flaps: true };
    game.postmarks = 915; game.score = 3960; game.eruptionSec = 252;
    game.career.delivered = 7; game.career.rings = 6;
    var p4 = pose(7, -14, -2, 2480, 104, 117, 0.92, 17, 2);
    p4.ashHere = 0.78; p4.cargo = 88; p4.fuel = p4.fuelCap * 0.31;
    game.sortieTimeLeft = 167;
    game.banner = {
      title: '🌋 ANAK KRAKATAU IS BLOWING',
      sub: 'Last sortie — wedding cake for Anyer, ash front closing, 4:12 to eruption',
      until: 99999
    };
    KP.showToast(game, '★ FEAT UNLOCKED — Ash Rider  (+150)', 9999);
  }
  game.career.refitsOwned = Object.keys(game.owned).length;
  return game;
};

KP.bootKrakatauPost = function bootKrakatauPost() {
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var audio = KP.createAudioEngine();
  var game = KP.createGame();
  var params = new URLSearchParams(window.location.search);
  var shot = parseInt(params.get('shot') || '0', 10);
  if (shot >= 1 && shot <= 4) KP.applyShotPreset(game, shot);
  var input = KP.createInput(canvas, {
    onPause: function () { if (game.mode === 'fly') game.paused = !game.paused; },
    onRestart: function () {
      if (game.shotMode) return;
      KP.startSortie(game, game.sortieIndex, true);
      KP.showToast(game, 'Sortie ' + game.sortie.n + ' restarted at ' + KP.airstripById(game.sortie.from).name);
    },
    onMute: function () {
      audio.setMuted(!audio.isMuted());
      KP.showToast(game, audio.isMuted() ? '🔇 Sound off (M)' : '🔊 Sound on (M)');
    },
    onHelp: function () { game.help = !game.help; },
    onConfirm: function () { if (!game.shotMode) KP.confirmAdvance(game, audio); },
    onNumberKey: function (n) {
      if (game.mode === 'refit' && KP.REFITS[n - 1]) KP.buyRefit(game, KP.REFITS[n - 1].id, audio);
    },
    onToast: function (text) { KP.showToast(game, text); },
    onAnyClick: function () { audio.unlock(); }
  });
  window.addEventListener('keydown', function () { audio.unlock(); });
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    KP.updateGame(game, input, audio, dt);
    KP.drawGame(ctx, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return game;
};

if (typeof document !== 'undefined' && document.getElementById('game')) {
  KP.bootKrakatauPost();
}
