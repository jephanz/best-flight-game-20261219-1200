'use strict';
/* KRAKATAU POST — route data: airstrips, customers, sorties, ash fronts.
   Every number in the title is a real array below: 8 sorties, 16 airstrips,
   3 ash fronts. Coordinates are kilometres east/north of Anak Krakatau. */
window.KP = window.KP || {};

KP.AIRSTRIPS = [
  { id: 'anyer',    name: 'Anyer Beach Strip',   x: 34,  y: -30, r: 7.5, peak: 420,  runway: 310, surface: 'sand',   light: true  },
  { id: 'merak',    name: 'Merak Ferry Field',   x: 42,  y: -14, r: 8.5, peak: 650,  runway: 285, surface: 'gravel', light: true  },
  { id: 'cilegon',  name: 'Cilegon Ridge',       x: 52,  y: -26, r: 9.5, peak: 1180, runway: 240, surface: 'grass',  light: false },
  { id: 'suralaya', name: 'Suralaya Stacks',     x: 40,  y: 2,   r: 7.0, peak: 520,  runway: 260, surface: 'gravel', light: true  },
  { id: 'panjang',  name: 'Panjang Island',      x: 24,  y: 14,  r: 6.0, peak: 880,  runway: 190, surface: 'sand',   light: false },
  { id: 'sangiang', name: 'Sangiang Lantern',    x: 16,  y: -2,  r: 5.5, peak: 760,  runway: 175, surface: 'grass',  light: true  },
  { id: 'tunda',    name: 'Tunda Turtle Flat',   x: 28,  y: 26,  r: 6.5, peak: 540,  runway: 210, surface: 'sand',   light: false },
  { id: 'rakata',   name: 'Rakata Old Caldera',  x: -9,  y: -7,  r: 7.0, peak: 2600, runway: 150, surface: 'ash',    light: false },
  { id: 'sertung',  name: 'Sertung Palm Shelf',  x: -11, y: 6,   r: 6.0, peak: 1500, runway: 165, surface: 'ash',    light: false },
  { id: 'sebesi',   name: 'Sebesi Village Green',x: -24, y: 18,  r: 8.0, peak: 1350, runway: 230, surface: 'grass',  light: true  },
  { id: 'seboekoe', name: 'Seboekoe Copra Strip',x: -34, y: 30,  r: 7.5, peak: 920,  runway: 205, surface: 'grass',  light: false },
  { id: 'kalianda', name: 'Kalianda Market',     x: -30, y: 44,  r: 10,  peak: 1100, runway: 320, surface: 'gravel', light: true  },
  { id: 'bakauheni',name: 'Bakauheni Gate',      x: -8,  y: 42,  r: 9.0, peak: 980,  runway: 300, surface: 'gravel', light: true  },
  { id: 'rajabasa', name: 'Rajabasa Slope',      x: -22, y: 58,  r: 9.5, peak: 2900, runway: 215, surface: 'grass',  light: false },
  { id: 'legundi',  name: 'Legundi Anchorage',   x: -44, y: 12,  r: 7.0, peak: 1240, runway: 185, surface: 'sand',   light: false },
  { id: 'pisang',   name: 'Pisang Banana Row',   x: -46, y: -18, r: 6.5, peak: 700,  runway: 195, surface: 'grass',  light: false }
];

KP.CUSTOMERS = [
  { id: 'bu-sari',   name: 'Bu Sari, midwife of Sebesi',      story: 'Her clinic fridge died at dawn. The insulin in your crate is the only cold thing between Sebesi and a very bad night.' },
  { id: 'pak-darto', name: 'Pak Darto, lighthouse keeper',    story: 'Forty years he has lit the Sangiang lamp by hand. Tonight the ash comes, and his spare mantle rides with you.' },
  { id: 'neng-ayu',  name: 'Neng Ayu, exam candidate',        story: 'The national exam papers must reach Kalianda before the ferry stops. One soaked page and a whole class waits a year.' },
  { id: 'kapten-rudi', name: 'Kapten Rudi, ferry master',     story: 'His radio batteries are flat and the strait is filling with ash. Without your crate he sails blind.' },
  { id: 'mbah-wiro', name: 'Mbah Wiro, goat grandfather',     story: 'The goat is called Berlian. She is pregnant, priceless, and offended by aerobatics. Deliver her gently to Pisang.' }
];

KP.CARGO_KINDS = {
  medicine: { label: 'MEDICINE', fragility: 1.5, rule: 'glass vials — hard landings crack them' },
  letters:  { label: 'MAIL SACK', fragility: 0.7, rule: 'paper — rain and spray soak it' },
  goat:     { label: 'BERLIAN THE GOAT', fragility: 1.0, rule: 'one nervous goat — steep banks panic her' },
  insulin:  { label: 'INSULIN COOLER', fragility: 1.3, rule: 'keep it cold, keep it level, keep it quick' },
  exams:    { label: 'EXAM PAPERS', fragility: 0.8, rule: 'sealed papers — ash grit ruins the seals' },
  batteries:{ label: 'RADIO BATTERIES', fragility: 0.6, rule: 'heavy lead — long landings, hot brakes' },
  plasma:   { label: 'BLOOD PLASMA', fragility: 1.6, rule: 'the most fragile box you will ever carry' },
  cake:     { label: 'WEDDING CAKE', fragility: 1.4, rule: 'three tiers of somebody’s happiest day' }
};

/* Eight sorties, chained: each landing field is the next departure. */
KP.SORTIES = [
  { n: 1, from: 'anyer',    to: 'sangiang', cargo: 'letters',   customer: 'pak-darto',   windFrom: 240, windKt: 9,  ash: -1, minutes: 7,  pay: 120, brief: 'First light. A sack of mail for the lighthouse, a kind crosswind, and the volcano only muttering.' },
  { n: 2, from: 'sangiang', to: 'sebesi',   cargo: 'insulin',   customer: 'bu-sari',     windFrom: 265, windKt: 13, ash: 0,  minutes: 7,  pay: 180, brief: 'The ash front is drifting over the strait. Bu Sari is waiting on the village green with a lantern.' },
  { n: 3, from: 'sebesi',   to: 'bakauheni',cargo: 'medicine',  customer: 'bu-sari',     windFrom: 120, windKt: 16, ash: 0,  minutes: 8,  pay: 220, brief: 'Glass vials this time. Thread the target ring over the ferry lane, then grease it onto the gate strip.' },
  { n: 4, from: 'bakauheni',to: 'kalianda', cargo: 'exams',     customer: 'neng-ayu',    windFrom: 190, windKt: 12, ash: 1,  minutes: 6,  pay: 200, brief: 'Exam papers under a gritty sky. Ash eats paper seals — stay out of the grey if you can.' },
  { n: 5, from: 'kalianda', to: 'legundi',  cargo: 'batteries', customer: 'kapten-rudi', windFrom: 285, windKt: 18, ash: 1,  minutes: 9,  pay: 260, brief: 'Heavy batteries, a long over-water leg, and Kapten Rudi sailing blind until you land.' },
  { n: 6, from: 'legundi',  to: 'pisang',   cargo: 'goat',      customer: 'mbah-wiro',   windFrom: 255, windKt: 11, ash: 2,  minutes: 7,  pay: 300, brief: 'Berlian boards with opinions. Gentle banks, soft hands, no showing off. She is watching you.' },
  { n: 7, from: 'pisang',   to: 'rakata',   cargo: 'plasma',    customer: 'bu-sari',     windFrom: 165, windKt: 20, ash: 2,  minutes: 8,  pay: 380, brief: 'Plasma for the caldera survey camp, on the shortest ash strip in the strait. The mountain is awake now.' },
  { n: 8, from: 'rakata',   to: 'anyer',    cargo: 'cake',      customer: 'neng-ayu',    windFrom: 205, windKt: 22, ash: 2,  minutes: 9,  pay: 500, brief: 'Last run home with a wedding cake while Anak Krakatau clears its throat. Land it like a rumour.' }
];

KP.ASH_FRONTS = [
  { id: 0, name: 'Ash Front Sertung',  x: -4,  y: 10,  r: 17, density: 0.45, drift: 0.55, note: 'thin grey veil, light chop' },
  { id: 1, name: 'Ash Front Legundi',  x: -30, y: 26,  r: 19, density: 0.65, drift: 0.75, note: 'gritty rain, poor visibility' },
  { id: 2, name: 'Ash Front Krakatau', x: 2,   y: -2,  r: 23, density: 0.9,  drift: 0.95, note: 'near-dark, hard turbulence' }
];

KP.airstripById = function airstripById(id) {
  for (var i = 0; i < KP.AIRSTRIPS.length; i++) if (KP.AIRSTRIPS[i].id === id) return KP.AIRSTRIPS[i];
  return KP.AIRSTRIPS[0];
};
KP.customerById = function customerById(id) {
  for (var i = 0; i < KP.CUSTOMERS.length; i++) if (KP.CUSTOMERS[i].id === id) return KP.CUSTOMERS[i];
  return KP.CUSTOMERS[0];
};
KP.sortieRouteKm = function sortieRouteKm(sortie) {
  var a = KP.airstripById(sortie.from), b = KP.airstripById(sortie.to);
  return Math.hypot(b.x - a.x, b.y - a.y);
};
KP.sortieRingPoint = function sortieRingPoint(sortie) {
  var a = KP.airstripById(sortie.from), b = KP.airstripById(sortie.to);
  return { x: a.x + (b.x - a.x) * 0.55, y: a.y + (b.y - a.y) * 0.55, alt: 1650 };
};
