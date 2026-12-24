import { Detector, measure, rates } from "./engine.mjs";
const $ = (id) => document.getElementById(id);
const paths = {
  history: "M3 11a9 9 0 1 1 2 7 M3 4v7h6 M12 7v5l3 2",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2l-2 2v1 M12 17v.2",
  rate: "M3 18a10 10 0 1 1 18 0 M12 14l5-6 M11 14h1",
  amp: "M2 12h4l3-9 5 18 4-9h4",
  beat: "M4 9v6m4-10v14m4-10v6m4-10v14m4-10v6",
  settings: "M3 7h5m4 0h9M3 17h10m4 0h4 M8 5h4v4H8zM13 15h4v4h-4z",
  save: "M6 3h12v18l-6-4-6 4z",
  play: "M6 4l13 8-13 8z",
  stop: "M5 5h14v14H5z",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3",
};
const icon = (k) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="${["play", "stop"].includes(k) ? "currentColor" : "none"}" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
document
  .querySelectorAll("i")
  .forEach((i) => (i.outerHTML = icon(i.dataset.icon)));
const read = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
};
const write = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch {
    alert("Browser storage unavailable or full. Changes could not be saved.");
    return false;
  }
};
const fields = ["mic", "bph", "angle", "position", "window"];
let prefs = read("settings", { offset: 0 }),
  records = read("records", []),
  presets = read("presets", {});
let stream,
  ctx,
  node,
  d,
  interval,
  result,
  elapsed = 0,
  device = "",
  promptInstall;
const canvas = document.querySelector("canvas"),
  c = canvas.getContext("2d");
const dialog = document.querySelector("dialog");
function modal(title, html) {
  document.querySelector("h2").textContent = title;
  $("content").innerHTML = html;
  dialog.showModal();
}
$("close").onclick = () => dialog.close();
for (const b of rates)
  $("bph").add(new Option(b.toLocaleString("en-GB") + " BPH", b));
for (const k of fields) if (prefs[k] && k !== "mic") $(k).value = prefs[k];
async function devices() {
  const list = await navigator.mediaDevices?.enumerateDevices();
  const selected = $("mic").value || prefs.mic;
  $("mic").length = 1;
  for (const m of list || [])
    if (m.kind === "audioinput" && m.deviceId && m.deviceId !== "default")
      $("mic").add(
        new Option(m.label || "Input " + $("mic").length, m.deviceId),
      );
  if (selected) $("mic").value = selected;
  if ($("mic").selectedIndex < 0) $("mic").selectedIndex = 0;
}
devices().catch(() => {});
function persist() {
  for (const k of fields) prefs[k] = $(k).value;
  if (prefs.remember) write("settings", prefs);
}
function draw() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    z = devicePixelRatio;
  canvas.width = w * z;
  canvas.height = h * z;
  c.scale(z, z);
  const duration = +$("window").value;
  const trace = result?.trace || [];
  const limit = Math.max(
    5,
    Math.ceil(Math.max(0, ...trace.map((r) => Math.abs(r[1]))) / 5) * 5,
  );
  $("range").textContent = "±" + limit + " ms";
  c.fillStyle = "#233431";
  for (let i = 0; i <= 30; i++) c.fillRect(Math.round((i * w) / 30), 0, 1, h);
  for (let j = 1; j < 10; j++) c.fillRect(0, Math.round((j * h) / 10), w, 1);
  c.fillStyle = "#497063";
  for (let i = 0; i < w; i += 8) c.fillRect(i, h / 2, 4, 1);
  c.font = "11px monospace";
  c.fillStyle = "#91aaa2";
  c.fillText("+" + limit, 7, 14);
  c.fillText("−" + limit, 7, h - 7);
  c.fillStyle = "#8bf8bd";
  for (const [age, y] of trace)
    if (age <= duration)
      c.fillRect(
        w - 3 - (age * w) / duration,
        h / 2 - (y * (h - 12)) / (2 * limit),
        3,
        3,
      );
}
new ResizeObserver(draw).observe(canvas);
function show(msg = "Start measuring to see the timing trace") {
  $("message").hidden = !!result;
  $("message").textContent = msg;
  $("rate").textContent = result
    ? (result.rate > 0 ? "+" : "") + result.rate.toFixed(1)
    : "—";
  $("amp").textContent = result?.amp ?? "—";
  $("beat").textContent = result ? result.beat.toFixed(2) : "—";
  $("freq").textContent = (result?.bph || +$("bph").value || "Auto") + " BPH";
  $("lift").textContent = $("angle").value + "° lift";
  $("timer").textContent = [Math.floor(elapsed / 60), Math.floor(elapsed % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  $("save").disabled = !result;
  draw();
}
function reset() {
  elapsed = 0;
  result = null;
  $("status").textContent = "Standby";
  show();
}
for (const k of fields)
  $(k).onchange = () => {
    if ($("controls").checkValidity()) persist();
    k === "window" ? draw() : reset();
  };
reset();
function stop(msg) {
  clearInterval(interval);
  if (stream) for (const t of stream.getTracks()) t.stop();
  node?.disconnect();
  ctx?.close();
  stream = ctx = node = d = null;
  for (const k of [...fields.slice(0, 4), "settings"]) $(k).disabled = false;
  $("start").disabled = false;
  $("start").innerHTML = icon("play") + "Start measuring";
  $("status").className = "";
  $("status").textContent = result ? "Stopped" : "Standby";
  $("level").value = 0;
  $("signal").textContent = "Input";
  show(msg);
}
window.addEventListener("pagehide", () => stop());
$("controls").onsubmit = async (e) => {
  e.preventDefault();
  if (stream) return stop();
  reset();
  persist();
  $("start").disabled = true;
  for (const k of [...fields.slice(0, 4), "settings"]) $(k).disabled = true;
  show("Allow microphone access to begin");
  try {
    const id = $("mic").value;
    ctx = new AudioContext();
    await ctx.resume();
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: id ? { exact: id } : undefined,
        echoCancellation: false,
        autoGainControl: false,
        noiseSuppression: false,
        channelCount: 1,
      },
    });
    const track = stream.getAudioTracks()[0];
    device = track.label || "Default microphone";
    await devices();
    await ctx.audioWorklet.addModule("/input.js");
    d = new Detector(ctx.sampleRate);
    node = new AudioWorkletNode(ctx, "watch-input");
    node.port.onmessage = (e) => d?.push(e.data);
    ctx.createMediaStreamSource(stream).connect(node).connect(ctx.destination);
    track.onended = () => {
      result = null;
      stop("Microphone disconnected. Check your input.");
    };
    $("start").disabled = false;
    $("start").innerHTML = icon("stop") + "Stop measuring";
    $("status").className = "live";
    interval = setInterval(() => {
      elapsed = d.time;
      $("level").value = Math.min(1, Math.sqrt(d.peak) * 1.8);
      $("signal").textContent = d.peak >= 0.99 ? "Clipping" : "Input";
      d.peak = 0;
      result = measure(
        d.events,
        d.time,
        +$("bph").value,
        +$("angle").value,
        prefs.offset,
      );
      $("status").textContent = result
        ? result.span < 15
          ? "Settling"
          : "Tracking"
        : "Listening";
      show(
        elapsed > 7
          ? "No stable beat yet. Check contact, input level and BPH."
          : "Listening for a steady beat…",
      );
    }, 250);
  } catch (err) {
    console.warn(err);
    stop(
      err.name === "NotAllowedError"
        ? "Microphone blocked. Allow access in site settings, then retry."
        : "Could not open input. Check your microphone and use a current browser over HTTPS.",
    );
  }
};
$("settings").onclick = () => {
  modal(
    "Measurement setup",
    `<p>Save a movement’s beat rate and lift angle for reuse.</p>
 <form><label class="wide">Movement preset<select id="preset"><option value="">Current settings</option></select></label>
 <label class="wide">Save as (optional)<input id="name" maxlength="60"></label>
 <label>Beat rate<select id="speed">${$("bph").innerHTML}</select></label>
 <label>Lift angle (°)<input type="number" id="degrees" min="20" max="80" step=".1" required></label>
 <label class="wide">Rate correction (s/day)<input type="number" id="offset" min="-120" max="120" step=".1" required></label>
 <small class="wide">Added to every rate on this browser. Use a verified reference clock to calibrate. Reset to 0 when changing devices.</small>
 <label class="wide"><input type="checkbox" id="remember">Remember settings on this device between visits</label>
 <button class="primary wide">Apply settings</button></form>`,
  );
  for (const name of Object.keys(presets))
    $("preset").add(new Option(name, name));
  $("remember").checked = !!prefs.remember;
  $("offset").value = prefs.offset;
  $("preset").onchange = () => {
    const p = presets[$("preset").value];
    $("speed").value = p?.bph || $("bph").value;
    $("degrees").value = p?.angle || $("angle").value;
  };
  $("preset").onchange();
  dialog.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const name = $("name").value.trim();
    $("bph").value = $("speed").value;
    $("angle").value = $("degrees").value;
    prefs.offset = +$("offset").value;
    prefs.remember = $("remember").checked;
    if (!prefs.remember) {
      try {
        localStorage.removeItem("settings");
      } catch {
        alert("Unable to remove settings. Clear site data in your browser.");
      }
    }
    if (name) {
      presets = {
        ...presets,
        [name]: { angle: $("angle").value, bph: $("bph").value },
      };
      write("presets", presets);
    }
    persist();
    reset();
    dialog.close();
  };
};
$("save").onclick = () => {
  const { trace, ...values } = result;
  const data = {
    ...values,
    position: $("position").value,
    angle: $("angle").value,
    offset: prefs.offset,
    device,
    date: new Date().toISOString(),
    version: "0.1",
  };
  modal(
    "Save reading",
    `<p>${summary(data)}</p><form>
 <label class="wide">Watch<input id="watch" placeholder="Watch name or reference" maxlength="90"></label>
 <div class="wide">Reference timegrapher (optional)</div>
 ${["Rate (s/d)", "Amplitude (°)", "Beat error (ms)"].map((label, i) => `<label>${label}<input type="number" step="any" id="ref${i}"></label>`).join("")}
 <label>Notes<input id="notes" maxlength="250"></label>
 <button class="primary wide">Save on device</button></form>`,
  );
  $("watch").value = records[0]?.watch || "";
  dialog.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const next = [
      {
        ...data,
        watch: $("watch").value,
        notes: $("notes").value,
        reference: [0, 1, 2].map((i) => $("ref" + i).value),
      },
      ...records,
    ];
    if (write("records", next)) {
      records = next;
      dialog.close();
      historyView();
    }
  };
};
function summary(r) {
  return `${r.rate} s/d · ${r.amp ?? "—"}° · ${r.beat} ms · ${r.position}`;
}
function historyView() {
  modal(
    "Reading history",
    records.length
      ? '<button id="download">Export JSON</button>'
      : "No readings saved on this device yet.",
  );
  if (!records.length) return;
  $("download").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(records, null, 2)], {
        type: "application/json",
      }),
    );
    a.download = "timegrapher.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  records.forEach((r, i) => {
    const row = document.createElement("div");
    row.className = "row";
    const line = (s, tag = "div") => {
      const el = document.createElement(tag);
      el.textContent = s;
      row.append(el);
      return el;
    };
    line((r.watch || "Watch") + " · " + new Date(r.date).toLocaleString(), "b");
    line(summary(r));
    if (r.reference.some(Boolean)) {
      const [a, b, c] = r.reference;
      line(`Reference · ${a || "—"} s/d · ${b || "—"}° · ${c || "—"} ms`);
    }
    line(
      `${r.bph} BPH · ${r.angle}° lift · ${Math.round(r.span)} s · Correction ${r.offset} s/d`,
      "small",
    );
    line(r.notes);
    line("Print / PDF", "button").onclick = () => {
      dialog.querySelectorAll(".row").forEach((x) => (x.hidden = x !== row));
      window.print();
      dialog.querySelectorAll(".row").forEach((x) => (x.hidden = false));
    };
    line("Delete", "button").onclick = () => {
      if (confirm("Delete this reading?")) {
        const next = records.filter((_, j) => j !== i);
        if (write("records", next)) {
          records = next;
          historyView();
        }
      }
    };
    $("content").append(row);
  });
}
$("historyBtn").onclick = historyView;
$("help").onclick = () =>
  modal(
    "Timing a watch",
    `<p>Connect a contact microphone with an audio interface. Start measuring to unlock the input list, then stop and select the microphone if needed.</p>
<p>Wind the watch, hold it steady and keep this screen open. Check the detected BPH against the movement. Set the manufacturer’s lift angle. Allow 30–60 seconds for a stable reading.</p>
<p>The trace shows timing deviation in milliseconds. A rising line means the watch is gaining. Separation between alternating beats indicates beat error.</p>
<p>Amplitude is experimental. A dash means there is no consistent lift estimate. Audio processing, noise and clock drift can affect all results. Compare against a bench instrument before regulating.</p>
<p>Use Save reading to add reference values. History and presets stay in this browser and are lost if site data is cleared.</p>`,
  );
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  promptInstall = e;
});
$("install").onclick = async () => {
  if (promptInstall) {
    await promptInstall.prompt();
    promptInstall = null;
    return;
  }
  modal(
    "Install Timegrapher",
    "Open the browser menu and choose Install app, or use Share → Add to Home Screen on iPhone and iPad. After the first online load you can measure offline.",
  );
};
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");

$("privacy").onclick = () =>
  modal(
    "Privacy & storage",
    `
<p><b>Microphone.</b> When you start measuring, your browser processes sound on this device. Timegrapher never uploads or saves audio. Stop measuring to release the microphone. You can revoke permission in your browser’s site settings.</p>
<p><b>On this device.</b> The browser caches app files for offline use. Saved presets and readings, including microphone labels, reference values and notes, stay in this browser. Setup lets you choose whether to remember settings between visits. Anyone using this browser profile may see saved data.</p>
<p>Delete readings in History or clear site data to remove all local storage and offline files. Exported files remain wherever you saved them.</p>
<p><b>Online requests.</b> This app sets no cookies and uses no analytics or advertising. Railway and its network providers process technical details such as IP addresses, timestamps and requested paths to deliver and secure the service. Requests may be logged and processed outside the UK. Log availability depends on <a href="https://docs.railway.com/observability/logs" target="_blank" rel="noreferrer">Railway’s retention policy</a>.</p>
<p>Following an external link opens another site with its own privacy practices.</p>`,
  );
