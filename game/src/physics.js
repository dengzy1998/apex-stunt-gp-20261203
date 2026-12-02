// physics.js — the player car's side-view physics. The car is a point with a
// speed along the track and a height above the datum; the ground is a
// function. Grounded, the car follows the slope and launches off any lip
// steeper than CAR.launchSlope. Airborne, gravity pulls it down and A/D tilt
// the nose. Landings are judged on nose angle versus the ground slope:
// clean, rough or crash. Boost pads, oil slicks, barriers, rings and coins
// are all resolved here, and every scoring event is returned to the caller.
import { CAR, SCORING } from './config.js';

export function makeCar() {
  return {
    x: 0,
    h: 0,
    vx: 0,
    vh: 0,
    angle: 0,
    grounded: true,
    airTime: 0,
    boost: false,
    boostMeter: CAR.boostMeterMax * 0.5,
    immuneUntil: 0,
    onOil: false,
    onPad: false,
    speed: 0,
  };
}

/** Speed in km/h for the HUD. */
export function speedKmh(car) {
  return Math.abs(car.vx) * 0.36;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Advance the car one step. `input` is { gas, brake, tiltLeft, tiltRight,
 * boost }. `now` is the race clock (seconds) for immunity windows. Returns
 * an array of event objects { type, ... } for scoring, the ticker and audio.
 */
export function stepCar(car, input, track, dt, now) {
  const events = [];
  const ground = track.groundAt(car.x);
  const slope = track.slopeAt(car.x);

  car.onPad = false;
  car.onOil = false;
  for (const pad of track.pads) {
    const localX = ((car.x % track.lapLength) + track.lapLength) % track.lapLength;
    if (localX >= pad.x0 && localX <= pad.x1) car.onPad = true;
  }
  for (const oil of track.oils) {
    const localX = ((car.x % track.lapLength) + track.lapLength) % track.lapLength;
    if (localX >= oil.x0 && localX <= oil.x1) car.onOil = true;
  }

  if (car.grounded) {
    // --- engine, drag and brakes -----------------------------------------
    let accel = 0;
    if (input.gas) accel += CAR.accel;
    if (car.onPad) accel += 300;
    if (car.onOil) accel *= 0.35;
    car.vx += accel * dt;
    if (input.brake) car.vx -= CAR.brakeDecel * dt;
    const drag = car.onOil ? CAR.drag * 1.8 : CAR.drag;
    car.vx -= (car.vx * drag + CAR.rolling) * dt;
    if (car.vx < 0) car.vx = 0;

    // --- boost ------------------------------------------------------------
    car.boost = false;
    if (input.boost && car.boostMeter > 0 && car.vx < CAR.boostTopSpeed) {
      car.boost = true;
      car.vx += CAR.boostAccel * dt;
      car.boostMeter = Math.max(0, car.boostMeter - CAR.boostDrainPerSecond * dt);
    }
    if (car.vx > CAR.topSpeed && !car.boost && !car.onPad) {
      car.vx = Math.max(CAR.topSpeed, car.vx - 600 * dt);
    }
    if (car.vx > CAR.boostTopSpeed) car.vx = CAR.boostTopSpeed;

    // --- follow the ground, or launch off a lip --------------------------
    const newX = car.x + car.vx * dt;
    const newSlope = track.slopeAt(newX);
    car.x = newX;
    if (newSlope < CAR.launchSlope) {
      car.grounded = false;
      car.airTime = 0;
      events.push({ type: 'launch', x: car.x });
    } else {
      car.h = track.groundAt(car.x);
      car.vh = newSlope * car.vx;
      // The nose follows the slope, capped so a launch never pitches the
      // car past what a driver can tilt back from in the air.
      const targetAngle = Math.max(-30, Math.min(30, (Math.atan(newSlope) * 180) / Math.PI));
      car.angle += (targetAngle - car.angle) * Math.min(1, 12 * dt);
    }
  } else {
    // --- airborne ----------------------------------------------------------
    car.airTime += dt;
    car.vh -= CAR.gravity * dt;
    car.h += car.vh * dt;
    car.x += car.vx * dt;
    car.vx -= car.vx * CAR.airDrag * dt;
    if (input.tiltLeft) car.angle -= CAR.tiltRateDegrees * dt;
    if (input.tiltRight) car.angle += CAR.tiltRateDegrees * dt;
    car.angle = clamp(car.angle, -CAR.maxTiltDegrees, CAR.maxTiltDegrees);
    car.boost = false;
    if (input.boost && car.boostMeter > 0) {
      car.boost = true;
      car.vx += CAR.boostAccel * 0.6 * dt;
      car.boostMeter = Math.max(0, car.boostMeter - CAR.boostDrainPerSecond * dt);
    }
    if (car.vx > CAR.boostTopSpeed) car.vx = CAR.boostTopSpeed;

    // --- landing -----------------------------------------------------------
    const groundNow = track.groundAt(car.x);
    if (car.h <= groundNow) {
      car.h = groundNow;
      car.grounded = true;
      const slopeNow = track.slopeAt(car.x);
      const slopeAngle = (Math.atan(slopeNow) * 180) / Math.PI;
      const angleDiff = Math.abs(car.angle - slopeAngle);
      const airTime = car.airTime;
      car.airTime = 0;
      if (airTime > 0.25) {
        events.push({ type: 'airtime', seconds: airTime });
        car.boostMeter = Math.min(CAR.boostMeterMax, car.boostMeter + airTime * SCORING.meterPerAirSecond);
      }
      if (angleDiff <= CAR.cleanLandingMaxAngle && car.vh > -CAR.hardImpactSpeed) {
        events.push({ type: 'landing', quality: 'clean', airTime });
        car.boostMeter = Math.min(CAR.boostMeterMax, car.boostMeter + SCORING.meterPerCleanLanding);
      } else if (angleDiff <= CAR.roughLandingMaxAngle && car.vh > -CAR.hardImpactSpeed) {
        events.push({ type: 'landing', quality: 'rough', airTime });
        car.vx *= 0.85;
      } else {
        events.push({ type: 'landing', quality: 'crash', airTime });
        car.vx *= 0.6;
      }
      car.vh = slopeNow * car.vx;
      car.angle = slopeAngle;
    }
  }

  car.speed = Math.abs(car.vx);
  return events;
}

/**
 * Resolve pickups and hazards for the car at its current position. Coins
 * and rings are collected inside a radius around the car's centre; barriers
 * hit only a grounded car that is not already immune. Returns events.
 */
export function resolvePickups(car, track, now) {
  const events = [];
  const carY = car.h + 14;
  for (const coin of track.coins) {
    if (coin.taken) continue;
    if (Math.abs(coin.x - car.x) > 46) continue;
    if (Math.abs(coin.y - carY) > 44) continue;
    coin.taken = true;
    car.boostMeter = Math.min(CAR.boostMeterMax, car.boostMeter + SCORING.meterPerCoin);
    events.push({ type: 'coin', id: coin.id });
  }
  for (const ring of track.rings) {
    if (ring.taken) continue;
    if (Math.abs(ring.x - car.x) > 48) continue;
    if (Math.abs(ring.y - carY) > 48) continue;
    ring.taken = true;
    car.boostMeter = Math.min(CAR.boostMeterMax, car.boostMeter + SCORING.meterPerRing);
    events.push({ type: 'ring', id: ring.id });
  }
  if (car.grounded && now >= car.immuneUntil) {
    const localX = ((car.x % track.lapLength) + track.lapLength) % track.lapLength;
    for (const barrier of track.barriers) {
      if (Math.abs(localX - barrier.x) < 40) {
        car.vx *= 0.55;
        car.immuneUntil = now + 1.0;
        events.push({ type: 'barrier', id: barrier.id });
        break;
      }
    }
  }
  return events;
}
