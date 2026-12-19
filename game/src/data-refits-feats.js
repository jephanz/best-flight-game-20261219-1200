'use strict';
/* Twelve refits that change real flight stats, and eighteen feats.
   Bought between sorties with postmarks earned from deliveries. */
window.KP = window.KP || {};

KP.REFITS = [
  { id: 'tundra',   name: 'Tundra Tires',      cost: 90,  icon: '◎', blurb: 'Fat balloon tires. Hard landings hurt half as much.', mods: { hardLanding: 0.5 } },
  { id: 'floats',   name: 'Pond Floats',       cost: 160, icon: '≈', blurb: 'Land on water beside any island. Slightly draggy.', mods: { waterLanding: 1, drag: 1.06 } },
  { id: 'tank',     name: 'Long-Range Tank',   cost: 140, icon: '▣', blurb: '+55% fuel. The strait stops feeling quite so wide.', mods: { fuelCap: 1.55 } },
  { id: 'lamps',    name: 'Ash Lamps',         cost: 110, icon: '✦', blurb: 'Sealed fog lamps. See through ash fronts far better.', mods: { ashVision: 0.45 } },
  { id: 'crate',    name: 'Padded Crate',      cost: 100, icon: '▦', blurb: 'Quilted cargo crate. Fragile loads take 45% less harm.', mods: { cargoGuard: 0.55 } },
  { id: 'blanket',  name: 'Goat Blanket',      cost: 70,  icon: '♥', blurb: 'Berlian-approved. Goat panic builds 60% slower.', mods: { goatCalm: 0.4 } },
  { id: 'tarp',     name: 'Rain Tarp',         cost: 80,  icon: '☂', blurb: 'Waxed tarp. Mail and papers shrug off wet ash.', mods: { wetGuard: 0.3 } },
  { id: 'prop',     name: 'Climb Propeller',   cost: 150, icon: '✳', blurb: 'Finer pitch. Faster acceleration, stronger climb.', mods: { thrust: 1.22, climb: 1.18 } },
  { id: 'light',    name: 'Feather Frame',     cost: 170, icon: '≋', blurb: 'Stripped and re-rigged. Stall speed drops 9 knots.', mods: { stallKt: -9 } },
  { id: 'brakes',   name: 'Disc Brakes',       cost: 90,  icon: '◉', blurb: 'Stops short on 150-metre ash strips. Twice the bite.', mods: { brake: 2.0 } },
  { id: 'flaps',    name: 'Slotted Flaps',     cost: 130, icon: '⌒', blurb: 'Approach 12 knots slower, float like a heron.', mods: { flapLift: 12 } },
  { id: 'radioalt', name: 'Radio Altimeter',   cost: 120, icon: '⌁', blurb: 'Calls your height over the strip. Landing score +20%.', mods: { landingScore: 1.2 } }
];

KP.FEATS = [
  { id: 'first-post',   name: 'First Post',        hint: 'Deliver sortie 1', test: function (s) { return s.delivered >= 1; } },
  { id: 'ring-runner',  name: 'Ring Runner',       hint: 'Thread a target ring', test: function (s) { return s.rings >= 1; } },
  { id: 'ring-ace',     name: 'Ring Ace',          hint: 'Thread 5 target rings', test: function (s) { return s.rings >= 5; } },
  { id: 'greased',      name: 'Greased It',        hint: 'Land under 90 fpm sink', test: function (s) { return s.bestSink !== null && s.bestSink < 90; } },
  { id: 'feather',      name: 'Feather Touch',     hint: 'Land under 45 fpm sink', test: function (s) { return s.bestSink !== null && s.bestSink < 45; } },
  { id: 'full-crate',   name: 'Full Crate',        hint: 'Deliver cargo at 100%', test: function (s) { return s.perfectCargo >= 1; } },
  { id: 'goat-whisper', name: 'Goat Whisperer',    hint: 'Deliver Berlian above 90%', test: function (s) { return s.goatScore >= 90; } },
  { id: 'ash-diver',    name: 'Ash Diver',         hint: 'Fly 60s inside an ash front', test: function (s) { return s.ashSeconds >= 60; } },
  { id: 'ash-rider',    name: 'Ash Rider',         hint: 'Fly 240s inside ash fronts', test: function (s) { return s.ashSeconds >= 240; } },
  { id: 'deadstick',    name: 'Deadstick',         hint: 'Land with the tank dry', test: function (s) { return s.deadstickLandings >= 1; } },
  { id: 'waterbird',    name: 'Waterbird',         hint: 'Land on floats', test: function (s) { return s.waterLandings >= 1; } },
  { id: 'crosswind',    name: 'Crosswind Artist',  hint: 'Land in 18kt+ crosswind', test: function (s) { return s.crosswindBest >= 18; } },
  { id: 'speedster',    name: 'Strait Speedster',  hint: 'Touch 135 knots', test: function (s) { return s.topSpeed >= 135; } },
  { id: 'high-post',    name: 'High Post',         hint: 'Climb above 6,000 ft', test: function (s) { return s.topAlt >= 6000; } },
  { id: 'refitter',     name: 'Refitter',          hint: 'Own 4 refits', test: function (s) { return s.refitsOwned >= 4; } },
  { id: 'full-hangar',  name: 'Full Hangar',       hint: 'Own all 12 refits', test: function (s) { return s.refitsOwned >= 12; } },
  { id: 'halfway',      name: 'Halfway Post',      hint: 'Deliver 4 sorties', test: function (s) { return s.delivered >= 4; } },
  { id: 'krakatau-post',name: 'Krakatau Post',     hint: 'Finish all 8 sorties', test: function (s) { return s.delivered >= 8; } }
];

KP.refitById = function refitById(id) {
  for (var i = 0; i < KP.REFITS.length; i++) if (KP.REFITS[i].id === id) return KP.REFITS[i];
  return null;
};

/* Fold owned refits into one stat block the flight model reads. */
KP.computeRefitStats = function computeRefitStats(owned) {
  var st = {
    hardLanding: 1, waterLanding: 0, drag: 1, fuelCap: 1, ashVision: 1,
    cargoGuard: 1, goatCalm: 1, wetGuard: 1, thrust: 1, climb: 1,
    stallKt: 0, brake: 1, flapLift: 0, landingScore: 1
  };
  KP.REFITS.forEach(function (r) {
    if (!owned[r.id]) return;
    Object.keys(r.mods).forEach(function (k) {
      if (k === 'stallKt' || k === 'flapLift' || k === 'waterLanding') st[k] += r.mods[k];
      else st[k] *= r.mods[k];
    });
  });
  return st;
};
