export const rates = [
  14400, 16200, 18000, 19800, 21600, 25200, 28800, 32400, 36000, 43200,
];
const median = (a) => a.slice().sort((a, b) => a - b)[Math.floor(a.length / 2)];
// All times in seconds on the audio sample clock. Fit tick and tock
// with separate intercepts so alternating asymmetry cannot bias rate.
export function measure(events, now, manual, angle, offset) {
  const recent = events.filter((e) => now - e.t < 5);
  if (recent.length < 10 || now - recent.at(-1).t > 0.7) return;
  const gaps = recent.slice(1).map((e, i) => e.t - recent[i].t);
  const scores = (manual ? [manual] : rates)
    .map((b) => [
      b,
      gaps.filter((g) => Math.abs((g * b) / 3600 - 1) < 0.055).length,
    ])
    .sort((a, b) => b[1] - a[1]);
  const [bph, n] = scores[0];
  if (n < 0.62 * gaps.length) return;
  const p = 3600 / bph,
    end = recent.at(-1).t;
  const rows = events
    .map((e) => {
      const i = Math.round((e.t - end) / p);
      return { ...e, i, y: e.t - end - i * p };
    })
    .filter((e) => Math.abs(e.y) < 0.24 * p);
  if (rows.length < 10 || rows[0].i * p > -2) return;
  function fit(points) {
    const groups = [0, 1].map((k) =>
      points.filter((r) => Math.abs(r.i) % 2 === k),
    );
    if (groups.some((g) => g.length < 4)) return;
    let xx = 0,
      xy = 0;
    for (const g of groups) {
      const x = g.reduce((s, r) => s + r.i, 0) / g.length;
      const y = g.reduce((s, r) => s + r.y, 0) / g.length;
      for (const r of g) {
        xx += (r.i - x) ** 2;
        xy += (r.i - x) * (r.y - y);
      }
    }
    const slope = xy / xx;
    return {
      slope,
      base: groups.map((g) => median(g.map((r) => r.y - r.i * slope))),
    };
  }
  let model = fit(rows);
  if (!model) return;
  const residual = (r) =>
    Math.abs(r.y - r.i * model.slope - model.base[Math.abs(r.i) % 2]);
  const good = rows.filter((r) => residual(r) < 0.0015);
  if (good.length < Math.max(10, 0.7 * rows.length) || good[0].i * p > -2)
    return;
  model = fit(good);
  if (!model || median(good.map(residual)) > 0.0004) return;
  const { slope, base } = model;
  const rate = (-86400 * slope) / (p + slope) + offset;
  const beat = Math.abs(base[0] - base[1]) * 1000;
  if (Math.abs(rate) > 600 || beat > 10) return;
  const amps = good
    .map((r) => angle / (2 * Math.sin((Math.PI * r.lift) / (2 * p))))
    .filter((a) => a > 100 && a < 360);
  const mid = median(amps);
  const amp =
    amps.filter((a) => Math.abs(a - mid) < 15).length > good.length * 0.55
      ? Math.round(mid)
      : null;
  return {
    rate: +rate.toFixed(1),
    beat: +beat.toFixed(2),
    amp,
    bph,
    span: -good[0].i * p,
    trace: good.map((r) => [
      end - r.t,
      1000 * ((base[0] + base[1]) / 2 - r.y) - (offset * (end - r.t)) / 86.4,
    ]),
  };
}

export class Detector {
  constructor(hz) {
    this.hz = hz;
    this.count = 0;
    this.prev = 0;
    this.floor = 0;
    this.peak = 0;
    this.events = [];
    this.last = -1;
  }
  get time() {
    return this.count / this.hz;
  }
  push(samples) {
    for (const x of samples) {
      const t = this.count++ / this.hz;
      const a = Math.abs(x - this.prev);
      this.prev = x;
      this.peak = Math.max(this.peak, Math.abs(x));
      if (t - this.last > 0.03) this.floor += ((a - this.floor) * 20) / this.hz;
      if (
        t > 0.25 &&
        t - this.last > 0.065 &&
        a > Math.max(0.00003, this.floor * 10)
      ) {
        this.last = t;
        this.first = a;
        this.strong = 0;
        this.lift = undefined;
        this.pending = true;
      }
      if (!this.pending) continue;
      const dt = t - this.last;
      if (dt < 0.002) this.first = Math.max(this.first, a);
      // Look for a second distinct burst after the unlocking impulse.
      if (
        dt > 0.003 &&
        dt < 0.019 &&
        a > Math.max(this.first * 0.28, this.floor * 9)
      ) {
        if (a > this.strong * 1.6) this.lift = dt;
        this.strong = Math.max(this.strong, a);
      }
      if (dt >= 0.022) {
        this.events.push({ t: this.last, lift: this.lift });
        this.pending = false;
      }
    }
    while (this.events.length && this.time - this.events[0].t > 60)
      this.events.shift();
  }
}
