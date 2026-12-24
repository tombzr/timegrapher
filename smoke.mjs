import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { rates } from "./public/engine.mjs";

const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(15000);
  await page.goto(process.argv[2]);
  await page.waitForFunction(
    () => document.querySelector("#bph").options.length > 1,
  );
  assert.deepEqual(
    await page
      .locator("#bph option")
      .evaluateAll((options) => options.map((o) => Number(o.value))),
    [0, ...rates],
  );
  assert.equal(
    await page.getByRole("link", { name: /GitHub/ }).getAttribute("href"),
    "https://github.com/tombzr/timegrapher",
  );
  await page.setViewportSize({ width: 375, height: 812 });
  const support = page.getByRole("link", { name: /Buy me a coffee/ });
  assert.equal(
    await support.getAttribute("href"),
    "https://buymeacoffee.com/tombzr",
  );
  assert.ok(await support.isVisible());
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.selectOption("#bph", "21600");
  assert.equal(
    await page.evaluate(() => localStorage.getItem("settings")),
    null,
  );
  await page.click("#settings");
  await page.check("#remember");
  await page.click(".primary");
  await page.selectOption("#bph", "28800");
  await page.waitForFunction(
    async () =>
      (await navigator.serviceWorker.ready).active.state === "activated",
  );
  // A new worker must take over even if another app tab is still open.
  const second = await context.newPage();
  await second.goto(process.argv[2]);
  await second.waitForSelector("#privacy");
  await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js?update-test");
  });
  for (const tab of [page, second]) {
    await tab.waitForFunction(() => {
      const worker = navigator.serviceWorker.controller;
      return (
        worker?.scriptURL.endsWith("?update-test") &&
        worker.state === "activated"
      );
    });
  }
  await second.close();
  await page.context().setOffline(true);
  await page.reload();
  assert.ok(await support.isVisible());
  await page.waitForFunction(
    () => document.querySelector("#bph").value === "28800",
  );
  await page.click("#privacy");
  await page.getByText("Privacy & storage").waitFor();
  await page.click("#close");
  // Advancing time requires the offline AudioWorklet to deliver samples.
  await page.click("#start");
  await page.waitForFunction(
    () => document.querySelector("#timer").textContent !== "00:00",
  );
  await page.click("#start");
  assert.equal(await page.locator("#start").innerText(), "Start measuring");
  assert.deepEqual(errors, []);
  console.log(
    "Offline launch, manual BPH persistence and microphone capture passed",
  );
} finally {
  await browser.close();
}
