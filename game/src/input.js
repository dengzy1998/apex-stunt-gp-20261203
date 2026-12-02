// input.js — keyboard and on-screen controls. Held keys and held touch
// buttons feed one input state { gas, brake, tiltLeft, tiltRight, boost }.
// One-shot actions (start, pause, restart, mute) go through a queue the
// main loop drains once per frame, so a single key press is never lost or
// double-counted. Button labels never use arrow glyphs: headless Chromium
// renders them as missing-glyph boxes, so the HUD writes W/UP, S/DOWN, A/D.
import { KEYS } from './config.js';

export function makeInput() {
  return {
    gas: false,
    brake: false,
    tiltLeft: false,
    tiltRight: false,
    boost: false,
    actions: [],
    buttonHeld: new Set(),
  };
}

function keyMatches(code, list) {
  return list.includes(code);
}

export function bindKeyboard(input, element) {
  const held = new Set();
  const down = (event) => {
    const code = event.code;
    if (
      keyMatches(code, KEYS.gas) ||
      keyMatches(code, KEYS.brake) ||
      keyMatches(code, KEYS.tiltLeft) ||
      keyMatches(code, KEYS.tiltRight) ||
      keyMatches(code, KEYS.boost) ||
      keyMatches(code, KEYS.start)
    ) {
      event.preventDefault();
    }
    if (event.repeat) return;
    held.add(code);
    if (keyMatches(code, KEYS.start)) input.actions.push('start');
    if (keyMatches(code, KEYS.pause)) input.actions.push('pause');
    if (keyMatches(code, KEYS.restart)) input.actions.push('restart');
    if (keyMatches(code, KEYS.mute)) input.actions.push('mute');
    syncHeld(input, held);
  };
  const up = (event) => {
    held.delete(event.code);
    syncHeld(input, held);
  };
  element.addEventListener('keydown', down);
  element.addEventListener('keyup', up);
  window.addEventListener('blur', () => {
    held.clear();
    syncHeld(input, held);
  });
}

function syncHeld(input, held) {
  const has = (list, actionName) =>
    list.some((code) => held.has(code)) || input.buttonHeld.has(actionName);
  input.gas = has(KEYS.gas, 'gas');
  input.brake = has(KEYS.brake, 'brake');
  input.tiltLeft = has(KEYS.tiltLeft, 'tiltLeft');
  input.tiltRight = has(KEYS.tiltRight, 'tiltRight');
  input.boost = has(KEYS.boost, 'boost');
}

/**
 * Wire one on-screen button. `hold` buttons (gas, brake, tilt, boost) set a
 * held flag while pressed; `tap` buttons (pause, restart, mute, start) push
 * one action per press. Works with mouse and touch through pointer events.
 */
export function bindButton(input, id, kind, actionName) {
  const button = document.getElementById(id);
  if (!button) return;
  const press = (event) => {
    event.preventDefault();
    if (kind === 'hold') {
      input.buttonHeld.add(actionName);
      input[actionName] = true;
      button.classList.add('held');
    } else {
      input.actions.push(actionName);
    }
  };
  const release = (event) => {
    event.preventDefault();
    if (kind === 'hold') {
      input.buttonHeld.delete(actionName);
      input[actionName] = false;
      button.classList.remove('held');
    }
  };
  button.addEventListener('pointerdown', press);
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('pointerleave', release);
  button.addEventListener('contextmenu', (event) => event.preventDefault());
}

/** Drain the queued one-shot actions; returns them in order. */
export function drainActions(input) {
  const actions = input.actions;
  input.actions = [];
  return actions;
}
