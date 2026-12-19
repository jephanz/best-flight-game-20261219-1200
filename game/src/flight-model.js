'use strict';
/* Flight model: throttle, pitch, roll, stall, fuel, wind, cargo harm and
   landing judgement. Arcade-honest: speed is earned, sink is punished,
   and every refit stat lands here. */
window.KP = window.KP || {};

KP.newPlaneState = function newPlaneState(sortie, stats) {
  var from = KP.airstripById(sortie.from);
  var to = KP.airstripById(sortie.to);
  return {
    x: from.x, y: from.y, alt: 55, hdg: KP.bearingDeg(from.x, from.y, to.x, to.y),
    speed: 0, vs: 0, throttle: 0, pitch: 0, roll: 0, flap: 0, brake: false,
    fuel: 100 * stats.fuelCap, fuelCap: 100 * stats.fuelCap,
    onGround: true, airborneSec: 0, propAngle: 0, gearDown: true,
    cargo: 100, hull: 100, goatPanic: 0, stallWarn: false, overSpeed: false,
    ashHere: 0, turbulence: 0, ringThreaded: false, touchedDown: false
  };
};

KP.stallSpeedKt = function stallSpeedKt(plane, stats) {
  var base = 52 + stats.stallKt - plane.flap * stats.flapLift - plane.flap * 6;
  var bankLoad = 1 + Math.abs(plane.roll) / 220;
  return Math.max(30, base * bankLoad);
};

/* Advance the plane one step. input: {pitch, roll, throttleDelta, flapToggle, brake} */
KP.stepFlight = function stepFlight(plane, sortie, stats, input, dt, elapsedSec) {
  var windFrom = sortie.windFrom, windKt = sortie.windKt;
  plane.ashHere = KP.ashDensityAt(plane.x, plane.y, elapsedSec);

  plane.throttle = Math.max(0, Math.min(1, plane.throttle + input.throttleDelta * dt * 0.55));
  if (input.flapToggle) plane.flap = plane.flap > 0.5 ? 0 : 1;
  plane.brake = !!input.brake;

  var pitchTarget = input.pitch * 13;
  var rollTarget = input.roll * 58;
  plane.pitch += (pitchTarget - plane.pitch) * Math.min(1, dt * 3.2);
  plane.roll += (rollTarget - plane.roll) * Math.min(1, dt * 2.6);

  /* Ash turbulence shoves the wings around; lamps do not calm the air. */
  plane.turbulence = plane.ashHere * (0.6 + 0.4 * Math.sin(elapsedSec * 2.7));
  if (!plane.onGround && plane.ashHere > 0.25) {
    plane.roll += Math.sin(elapsedSec * 3.1) * plane.ashHere * dt * 26;
    plane.pitch += Math.cos(elapsedSec * 2.3) * plane.ashHere * dt * 9;
  }

  var engineKt = plane.fuel > 0 ? plane.throttle * 148 * stats.thrust : 0;
  var climbPenalty = Math.max(0, plane.pitch) * 2.1;
  var diveGain = Math.max(0, -plane.pitch) * 2.6;
  var targetSpeed = (engineKt - climbPenalty + diveGain) / stats.drag;
  if (plane.onGround) targetSpeed = plane.fuel > 0 ? plane.throttle * 118 : 0;
  var accel = plane.onGround ? 0.55 : 0.34;
  plane.speed += (targetSpeed - plane.speed) * Math.min(1, dt * accel);
  if (plane.brake && plane.onGround) plane.speed = Math.max(0, plane.speed - dt * 26 * stats.brake);
  if (plane.brake && !plane.onGround) plane.speed = Math.max(38, plane.speed - dt * 9);

  var stallKt = KP.stallSpeedKt(plane, stats);
  plane.stallWarn = !plane.onGround && plane.speed < stallKt + 7;
  plane.overSpeed = plane.speed > 152;

  if (plane.onGround) {
    plane.vs = 0;
    plane.roll *= Math.max(0, 1 - dt * 4);
    var liftOffKt = stallKt + 9;
    if (plane.speed > liftOffKt && plane.pitch > 3) {
      plane.onGround = false;
      plane.vs = 420;
      plane.airborneSec = 0;
    }
  } else {
    plane.airborneSec += dt;
    var liftVs = plane.pitch * 96 * stats.climb * Math.min(1.25, plane.speed / 95);
    if (plane.speed < stallKt) liftVs -= (stallKt - plane.speed) * 95;
    if (plane.fuel <= 0) liftVs = Math.min(liftVs, -260 + plane.pitch * 22);
    plane.vs += (liftVs - plane.vs) * Math.min(1, dt * 2.1);
    plane.alt += plane.vs * dt / 60;
    var turnRate = Math.sin(plane.roll * Math.PI / 180) * 26 * Math.min(1.2, 90 / Math.max(45, plane.speed));
    plane.hdg = (plane.hdg + turnRate * dt + 360) % 360;
  }

  /* Ground track: airspeed along heading plus the wind vector. */
  var windTo = (windFrom + 180) * Math.PI / 180;
  var hdgRad = plane.hdg * Math.PI / 180;
  var vxKt = Math.sin(hdgRad) * plane.speed + Math.sin(windTo) * windKt * (plane.onGround ? 0 : 1);
  var vyKt = Math.cos(hdgRad) * plane.speed + Math.cos(windTo) * windKt * (plane.onGround ? 0 : 1);
  /* Arcade-compressed strait: ground track runs 3.2x true knots so a
     30 km inter-island leg plays in minutes, not half an hour. */
  var kmPerSec = 1.852 / 3600 * 3.2;
  plane.x += vxKt * kmPerSec * dt;
  plane.y += vyKt * kmPerSec * dt;
  plane.x = Math.max(-78, Math.min(78, plane.x));
  plane.y = Math.max(-62, Math.min(84, plane.y));

  if (plane.fuel > 0) plane.fuel = Math.max(0, plane.fuel - dt * (0.045 + plane.throttle * 0.235));
  plane.propAngle += dt * (2 + plane.throttle * 46 + plane.speed * 0.08);

  KP.applyCargoStress(plane, sortie, stats, dt);
  return plane;
};

/* Fragile cargo rules, one per cargo kind, all visible in the HUD. */
KP.applyCargoStress = function applyCargoStress(plane, sortie, stats, dt) {
  if (plane.onGround) return;
  var kind = sortie.cargo;
  var harm = 0;
  if (kind === 'goat') {
    var bank = Math.abs(plane.roll);
    if (bank > 34) plane.goatPanic = Math.min(100, plane.goatPanic + dt * (bank - 34) * 1.5 * stats.goatCalm);
    else plane.goatPanic = Math.max(0, plane.goatPanic - dt * 5);
    if (plane.goatPanic > 55) harm += dt * 1.4;
  }
  if ((kind === 'letters' || kind === 'exams') && plane.ashHere > 0.3) harm += dt * plane.ashHere * 1.1 * stats.wetGuard;
  if ((kind === 'insulin' || kind === 'plasma') && Math.abs(plane.roll) > 42) harm += dt * 1.2;
  if (plane.overSpeed) harm += dt * 2.2;
  if (plane.stallWarn && plane.speed < KP.stallSpeedKt(plane, stats)) harm += dt * 0.8;
  if (plane.ashHere > 0.72 && kind !== 'batteries') harm += dt * 0.55;
  var fragility = KP.CARGO_KINDS[kind].fragility;
  plane.cargo = Math.max(0, plane.cargo - harm * fragility * stats.cargoGuard);
};

/* Called when altitude meets terrain. Returns a landing verdict. */
KP.judgeTouchdown = function judgeTouchdown(plane, sortie, stats) {
  var ground = KP.groundElevationFt(plane.x, plane.y);
  var near = KP.nearestAirstrip(plane.x, plane.y);
  var dest = KP.airstripById(sortie.to);
  var distDestKm = Math.hypot(plane.x - dest.x, plane.y - dest.y);
  var sink = Math.max(0, -plane.vs);
  var onWater = ground < 8;
  var onStrip = near.km < 1.35 && !onWater;
  var crosswind = Math.abs(Math.sin((sortie.windFrom - plane.hdg) * Math.PI / 180)) * sortie.windKt;
  var verdict = {
    groundFt: ground, sinkFpm: sink, crosswindKt: crosswind,
    onWater: onWater, onStrip: onStrip, atDestination: distDestKm < 1.6,
    stripName: near.strip.name, crashed: false, grade: '—', cargoHarm: 0, hullHarm: 0
  };
  if (plane.speed > 118 || sink > 1250 || Math.abs(plane.roll) > 38) verdict.crashed = true;
  if (onWater && !stats.waterLanding && plane.speed > 24) verdict.crashed = true;
  if (!onStrip && !onWater && ground > 260 && sink > 420) verdict.crashed = true;

  var harm = 0;
  if (sink > 260) harm += (sink - 260) / 26;
  if (plane.speed > 82) harm += (plane.speed - 82) / 3.2;
  if (!onStrip && !onWater) harm += 9;
  if (crosswind > 15) harm += (crosswind - 15) * 0.7;
  verdict.cargoHarm = harm * KP.CARGO_KINDS[sortie.cargo].fragility * stats.cargoGuard * stats.hardLanding;
  verdict.hullHarm = harm * 0.8 * stats.hardLanding;
  if (sink < 90 && plane.speed < 78) verdict.grade = 'S';
  else if (sink < 220 && plane.speed < 88) verdict.grade = 'A';
  else if (sink < 450) verdict.grade = 'B';
  else if (sink < 800) verdict.grade = 'C';
  else verdict.grade = 'D';
  return verdict;
};

KP.landingScorePoints = function landingScorePoints(verdict, plane, stats) {
  var base = { S: 300, A: 220, B: 140, C: 70, D: 25 }[verdict.grade] || 0;
  var cargoBonus = Math.round(plane.cargo * 1.6);
  var ringBonus = plane.ringThreaded ? 120 : 0;
  return Math.round((base + cargoBonus + ringBonus) * stats.landingScore);
};
