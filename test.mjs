import { Detector, measure, rates } from "./public/engine.mjs";
import assert from "node:assert/strict";
for (const hz of [44100, 48000])
  for (const b of rates) {
    const d = new Detector(hz),
      p = 3600 / b,
      period = p / (1 + 7 / 86400);
    // Numerical impulse positions only, no playback.
    const data = new Float32Array(hz * 15);
    for (let i = 0; i * period < 14; i++) {
      const t = 0.4 + i * period + (i % 2) * 0.0006;
      data[Math.round(t * hz)] = 0.4;
      data[Math.round((t + (2 * p * Math.asin(52 / 540)) / Math.PI) * hz)] =
        0.7;
    }
    d.push(data);
    const m = measure(d.events, 14.5, 0, 52, 0);
    assert.equal(m.bph, b);
    assert.ok(
      Math.abs(m.rate - 7) < 0.1 &&
        Math.abs(m.beat - 0.6) < 0.04 &&
        Math.abs(m.amp - 270) < 2,
    );
    assert.ok(Math.abs(measure(d.events, 14.5, b, 52, -7).rate) <= 0.1);
    assert.equal(measure(d.events, 16, b, 52, 0), undefined);
  }
console.log("All beat rates passed");
