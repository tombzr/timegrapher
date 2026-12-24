# Timegrapher

Measure the rate, beat error and amplitude of a mechanical watch in your browser. Connect a timegrapher microphone and watch the timing trace build in real time. No account or installation required. Audio stays on your device.

**[Open Timegrapher](https://time.drrivr.com/)** · [Take your first reading](#take-your-first-reading) · [☕ Buy me a coffee](https://buymeacoffee.com/tombzr)

[![Timegrapher tracking a simulated watch at 28,800 BPH, showing a rising trace, a rate of +5.2 seconds per day, 284° amplitude and 0.42 ms beat error](docs/timegrapher.png)](https://time.drrivr.com/)

*Simulated reading at 28,800 beats per hour. The two rising lines show a watch gaining time. The gap between them reflects beat error.*

## Take your first reading

You'll need a wound mechanical watch and a contact microphone that your computer or phone recognises as an audio input. A USB timegrapher microphone or a pickup connected through an audio interface works best.

1. **Position the watch.** Start with the dial facing up. Make sure the pickup is in firm contact with the watch and keep the surface still.
2. **Choose the input.** [Open the app](https://time.drrivr.com/) and select your **Microphone**. If you only see the default input, click **Start measuring**, allow microphone access, then **Stop measuring** to select the correct device.
3. **Set the movement details.** Leave **Beat rate** on **Auto detect** or choose the known beats per hour (BPH). Enter the movement manufacturer's **Lift angle** for amplitude and set **Position** to match the watch. The default 52° won't suit every movement.
4. **Start measuring.** Keep the app open and the watch still for 30–60 seconds. Once the status shows **Tracking**, check the BPH below the graph against the movement specification.
5. **Save the result.** Choose **Save reading** to add a watch name, notes and optional readings from a bench timegrapher. Stop measuring before changing position, then repeat to compare results.

**Tip** — Use **Setup** to save a movement preset or remember settings between visits. Leave rate correction at zero unless you've calibrated your audio input against a verified reference.

## Read the trace

| Reading | What it tells you |
| --- | --- |
| **Rate** · s/d | Estimated seconds gained or lost per day at the current position. A rising trace means the watch is running fast, a falling trace means it's running slow. |
| **Amplitude** · ° | Estimated swing of the balance wheel. A dash means the app couldn't identify a consistent lift interval. |
| **Beat error** · ms | The timing asymmetry between tick and tock. A wider gap between the two traces indicates a larger beat error. |

**Still listening?** Check that the input meter moves with the ticks. Reseat the pickup, reduce background noise and try a manual beat rate. If the meter says **Clipping**, lower the input gain.

**Amplitude is experimental.** The detector can mistake an intermediate sound for the end of the lift. Microphone processing and audio clock drift can also affect readings. Compare results with a bench instrument before regulating a watch.

## Offline use and privacy

Choose **Install app** in the footer, or use **Share → Add to Home Screen** on iPhone and iPad. Once the first online load has finished caching the app, you can measure offline.

Timegrapher processes microphone input locally and never saves or uploads audio. Readings and presets stay in the current browser profile. In **History**, use **Export JSON** to keep a copy of all readings or **Print / PDF** for a single result. Clearing site data removes the local history and presets.

## Help improve Timegrapher

Have a bench timegrapher? Compare the same fully wound watch in the same position, using matching BPH and lift angle. Give each instrument at least 60 seconds and repeat three times. [Share your results in an issue](https://github.com/tombzr/timegrapher/issues) with the movement, microphone, browser and readings from both instruments. Remove personal notes before posting.

If Timegrapher earns a place on your workbench, you can [buy me a coffee](https://buymeacoffee.com/tombzr).

## Development

The app uses static ES modules with no runtime dependencies. Caddy serves only [public/](public/). To run locally, start a server from the repository root and open [localhost:8080](http://localhost:8080/).

```sh
python3 -m http.server 8080 --directory public
```

<details>
<summary>How the timing engine works</summary>

[AudioWorklet](public/input.js) transfers mono samples without playback. The [detector](public/engine.mjs) uses first differences, an adaptive onset threshold and a refractory interval to identify beats. The estimator votes on standard periods, rejects outliers and fits alternating beats with a shared slope over up to 60 seconds. Beat error is the absolute difference between the two intercepts. The timing trace is relative to the latest pair's fitted centre.

Amplitude uses a later burst as a proxy for drop and assumes sinusoidal motion. Synthetic tests check the calculations but cannot establish real-world accuracy.

</details>

<details>
<summary>Tests and deployment</summary>

With Node 24, Chrome and Docker installed, run the timing tests and browser smoke test from the repository root.

```sh
node test.mjs
npm ci --ignore-scripts
docker build -t timegrapher-ci:local .
bash smoke.sh
```

The browser test uses a temporary Chrome profile and a simulated microphone. Bump `cacheName` in [public/sw.js](public/sw.js) when changing cached app files. Reload after the new worker activates to display updated content. Open tabs keep their current screen until reloaded.

[GitHub Actions](.github/workflows/ci.yml) checks pull requests and every push to `main`. Railway waits for CI before deploying from GitHub. Keep the push trigger unfiltered so every production commit gets a check.

</details>

## Licence

[MIT](LICENSE) © 2026 tombzr
