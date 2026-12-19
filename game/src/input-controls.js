'use strict';
/* Keyboard and mouse controls. Keys are read as a held set each frame;
   mouse steering is optional and toggled, clicks drive the panels. */
window.KP = window.KP || {};

KP.createInput = function createInput(canvas, hooks) {
  var input = {
    keys: {}, mouseX: 0.5, mouseY: 0.5, mouseSteer: false,
    clickQueue: [], flapQueued: false
  };
  window.addEventListener('keydown', function (ev) {
    var k = ev.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(k) >= 0) ev.preventDefault();
    if (!input.keys[k]) {
      if (k === 'f') input.flapQueued = true;
      if (k === 'p' || k === 'escape') hooks.onPause();
      if (k === 'r') hooks.onRestart();
      if (k === 'm') hooks.onMute();
      if (k === 'n') { input.mouseSteer = !input.mouseSteer; hooks.onToast(input.mouseSteer ? 'MOUSE STEERING ON — move to bank and climb' : 'MOUSE STEERING OFF'); }
      if (k === 'h') hooks.onHelp();
      if (k === 'enter' || k === ' ') hooks.onConfirm();
      if (/^[1-9]$/.test(k)) hooks.onNumberKey(parseInt(k, 10));
      if (k === '0') hooks.onNumberKey(10);
      if (k === '-') hooks.onNumberKey(11);
      if (k === '=') hooks.onNumberKey(12);
    }
    input.keys[k] = true;
  });
  window.addEventListener('keyup', function (ev) { input.keys[ev.key.toLowerCase()] = false; });
  canvas.addEventListener('mousemove', function (ev) {
    var r = canvas.getBoundingClientRect();
    input.mouseX = (ev.clientX - r.left) / r.width;
    input.mouseY = (ev.clientY - r.top) / r.height;
  });
  canvas.addEventListener('click', function (ev) {
    var r = canvas.getBoundingClientRect();
    input.clickQueue.push({
      x: (ev.clientX - r.left) / r.width * canvas.width,
      y: (ev.clientY - r.top) / r.height * canvas.height
    });
    hooks.onAnyClick();
  });
  return input;
};

/* Fold held keys (and optional mouse) into one flight command. */
KP.readFlightCommand = function readFlightCommand(input) {
  var k = input.keys;
  var pitch = 0, roll = 0, throttleDelta = 0;
  if (k['arrowup'] || k['w'] && k['shift']) pitch += 1;
  if (k['arrowdown']) pitch -= 1;
  if (k['arrowleft'] || k['a']) roll -= 1;
  if (k['arrowright'] || k['d']) roll += 1;
  if (k['w'] || k['shift']) throttleDelta += 1;
  if (k['s'] || k['control']) throttleDelta -= 1;
  if (input.mouseSteer) {
    roll = Math.max(-1, Math.min(1, (input.mouseX - 0.5) * 2.6));
    pitch = Math.max(-1, Math.min(1, (0.52 - input.mouseY) * 2.4));
  }
  var cmd = {
    pitch: pitch, roll: roll, throttleDelta: throttleDelta,
    brake: !!(k['b'] || k[' ']),
    flapToggle: input.flapQueued
  };
  input.flapQueued = false;
  return cmd;
};

KP.CONTROL_HELP = [
  ['W / S or Shift / Ctrl', 'throttle up / down'],
  ['↑ ↓ or mouse (N)', 'pitch — climb / descend'],
  ['← → or A / D', 'roll — bank to turn'],
  ['F', 'flaps (slower, safer approach)'],
  ['B or Space', 'brake / speed brake'],
  ['N', 'toggle mouse steering'],
  ['P', 'pause'], ['R', 'restart sortie'],
  ['M', 'mute'], ['H', 'help'], ['Enter', 'confirm / next']
];
