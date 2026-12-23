// Headless browser for the scripts in docs/. Needs `npm i --no-save playwright-core` in the project folder.
// Browser: CHROME_PATH (e.g. from `npx playwright install chromium-headless-shell`), otherwise Google Chrome.
// Never point it at the Brave installation: that one belongs to the running CDP bridge.
import { chromium } from 'playwright-core';

export async function withBrowser(fn) {
  const executablePath = process.env.CHROME_PATH;
  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : { channel: 'chrome' }),
    headless: true,
    args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'],
  });
  try {
    return await fn(browser);
  } finally {
    await browser.close();
  }
}
