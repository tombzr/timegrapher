# Timegrapher

Installable watch timer at https://time.drrivr.com. Static ES modules, no runtime dependencies, analytics, login or API. Railway runs Caddy. Only public/ is served.

Run `python3 -m http.server 8080 --directory public` and open http://localhost:8080. Run `node test.mjs` for deterministic sample-clock tests. Bump cacheName in public/sw.js with each release. Close all app tabs and reopen after the new worker downloads.

## Bench validation

Use a contact pickup recognised as a microphone. Check the selected input after granting permission. Use a fully wound watch in a fixed position with the same BPH and lift angle on both instruments. Start with zero correction. Allow at least 60 seconds for each instrument and repeat three times. Save each result with reference readings, movement, position and notes about signal quality. History can export JSON for comparison or print a single reading to PDF. Clearing browser data removes history. No audio is persisted.

## Measurement limits

AudioWorklet transfers mono samples without playback. The detector uses first differences, adaptive onset thresholds and a refractory interval. The estimator votes on standard periods, rejects outliers and fits alternating beats with a shared slope over up to 60 seconds. Beat error is the absolute difference between alternating intercepts. The timing trace is relative to the latest pair's fitted centre.

Amplitude uses a later burst as a proxy for drop and assumes sinusoidal motion. A consistent intermediate impulse can be mistaken for drop. Noise, missed beats, processing and audio-clock drift can also bias measurements. Synthetic tests cannot establish real-world accuracy. Validate against a bench instrument before using readings for regulation.

## Continuous integration

GitHub Actions checks pull requests and every push to main. Railway production
tracks main with Wait for CI enabled. Keep the push trigger unfiltered so each
deployment commit gets a check. This gate covers GitHub autodeploys.

With Node 24, Chrome and Docker installed, run the same tests locally:

```sh
node test.mjs
npm ci --ignore-scripts
docker build -t timegrapher-ci:local .
bash smoke.sh
```

The browser test uses a temporary Chrome profile and a simulated microphone.

## Licence

Released under the [MIT Licence](LICENSE).
