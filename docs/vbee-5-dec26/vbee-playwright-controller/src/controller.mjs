import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { SEL } from './selectors.mjs';
import { parseCounter, parseHistoryCount, pacingDelayMs, sleep } from './parse.mjs';

// Hybrid controller for Vbee 5.0 Beta.
// - Voice selection, preview and create go through the UI (aria-label
//   anchors verified 14/12/2026), so the page itself handles captcha,
//   cost display and state.
// - Read-only API traffic is observed (method/host/path/status only)
//   to correlate job state. No token, cookie or signed URL is read,
//   stored or logged.
// - Official API calls live in official-api.mjs and are preferred for
//   bulk creation once endpoint config is filled from the docs.

export class VbeeController {
  constructor(config) {
    this.config = config;
    this.context = null;
    this.page = null;
    this.observedApi = [];
  }

  async launch() {
    const profileDir = path.resolve(this.config.profileDir || '.profile');
    await mkdir(profileDir, { recursive: true });
    await mkdir(path.resolve(this.config.downloadDir || 'downloads'), { recursive: true });
    this.context = await chromium.launchPersistentContext(profileDir, {
      headless: this.config.headless ?? false,
      acceptDownloads: true,
      viewport: { width: 1502, height: 903 },
    });
    this.page = this.context.pages()[0] || (await this.context.newPage());
    this.page.setDefaultTimeout(this.config.timeouts?.actionMs ?? 15000);
    this.attachApiObserver();
    return this;
  }

  attachApiObserver() {
    this.page.on('response', (res) => {
      try {
        const url = new URL(res.url());
        if (/\/(synthesis|requests)(\/|$)/.test(url.pathname)) {
          // Metadata only: never headers, bodies, tokens or signatures.
          this.observedApi.push({
            at: new Date().toISOString(),
            method: res.request().method(),
            host: url.host,
            path: url.pathname,
            status: res.status(),
          });
        }
      } catch {
        /* ignore unparseable URLs */
      }
    });
  }

  async close() {
    await this.context?.close();
  }

  async openBeta({ waitForManualLogin = false } = {}) {
    const timeout = this.config.timeouts?.navigationMs ?? 60000;
    await this.page.goto(this.config.baseUrl || 'https://studio.vbee.vn/beta', {
      waitUntil: 'domcontentloaded',
      timeout,
    });
    if (this.page.url().includes('auth.vbee.vn/login')) {
      if (!waitForManualLogin) {
        throw new Error('Not signed in. Run `npm run login` and sign in manually in the opened browser.');
      }
      console.log('Waiting for manual sign-in in the browser window…');
      await this.page.waitForURL(/studio\.vbee\.vn\/beta/, {
        timeout: this.config.timeouts?.manualLoginMs ?? 300000,
      });
    }
    await this.page.getByRole(SEL.editor.role, { name: SEL.editor.name }).waitFor({ timeout });
    await this.dismissOnboarding();
    return this;
  }

  async dismissOnboarding() {
    const dismiss = this.page.getByRole(SEL.onboardingDismiss.role, {
      name: SEL.onboardingDismiss.name,
      exact: true,
    });
    // The tooltip sequence can appear a few times on first use.
    for (let i = 0; i < 5; i += 1) {
      if (await dismiss.isVisible().catch(() => false)) {
        await dismiss.click();
        await sleep(300);
      } else {
        break;
      }
    }
  }

  async assertBeta() {
    const back = this.page.getByRole(SEL.backToOld.role, { name: SEL.backToOld.name });
    if (!(await back.isVisible().catch(() => false))) {
      throw new Error('Beta marker ("Trở về bản cũ") not found — page layout/version may have changed.');
    }
  }

  async setText(text) {
    const editor = this.page.getByRole(SEL.editor.role, { name: SEL.editor.name });
    await editor.click();
    await this.page.keyboard.press('Control+A');
    await this.page.keyboard.press('Backspace');
    await this.page.keyboard.insertText(text);
    return this.readCounter();
  }

  async readCounter() {
    const counter = this.page.getByText(SEL.counterPattern).first();
    await counter.waitFor();
    const parsed = parseCounter(await counter.innerText());
    if (!parsed) throw new Error('Could not parse character/cost counter.');
    return parsed;
  }

  async currentVoice() {
    const button = this.page.getByRole('button', { name: SEL.voiceButtonPattern }).first();
    const label = await button.getAttribute('aria-label');
    return label?.replace(/^Giọng đọc:\s*/, '') ?? null;
  }

  async selectVoice(voiceName) {
    if ((await this.currentVoice()) === voiceName) return;
    await this.page.getByRole('button', { name: SEL.voiceButtonPattern }).first().click();
    const search = this.page.getByRole(SEL.voiceSearch.role, { name: SEL.voiceSearch.name });
    await search.waitFor();
    await search.fill(voiceName);
    await sleep(600); // let the 2,207-voice list filter
    // Scope "Sử dụng" to the row containing the exact voice name:
    // the label repeats on every row.
    const row = this.page
      .locator('div')
      .filter({ has: this.page.getByText(voiceName, { exact: true }) })
      .filter({ has: this.page.getByRole('button', { name: 'Sử dụng', exact: true }) })
      .last();
    await row.getByRole('button', { name: 'Sử dụng', exact: true }).click();
    await this.page
      .getByRole('button', { name: `Giọng đọc: ${voiceName}`, exact: true })
      .waitFor();
  }

  async historyCount() {
    const heading = this.page.getByText(SEL.historyHeadingPattern).first();
    if (!(await heading.isVisible().catch(() => false))) return null;
    return parseHistoryCount(await heading.innerText());
  }

  /** Free preview: highlight text, click the floating button. */
  async preview() {
    const before = await this.historyCount();
    const editor = this.page.getByRole(SEL.editor.role, { name: SEL.editor.name });
    await editor.click();
    await this.page.keyboard.press('Control+A');
    const button = this.page.getByRole(SEL.previewButton.role, {
      name: SEL.previewButton.name,
      exact: true,
    });
    await button.waitFor();
    await button.click();
    await this.page
      .getByText(SEL.previewLoadingText)
      .waitFor({ state: 'hidden', timeout: this.config.timeouts?.previewMs ?? 60000 })
      .catch(() => {});
    const after = await this.historyCount();
    return { historyBefore: before, historyAfter: after };
  }

  /**
   * Create audio through the UI. Refuses to click unless the counter
   * cost exactly matches expectedCostPoints — points are real money.
   */
  async create({ expectedCostPoints, download = true } = {}) {
    const counter = await this.readCounter();
    if (expectedCostPoints == null) {
      throw new Error(`Refusing to create without cost confirmation. Counter says ${counter.costPoints} points; pass expectedCostPoints=${counter.costPoints} to proceed.`);
    }
    if (counter.costPoints !== expectedCostPoints) {
      throw new Error(`Cost mismatch: counter says ${counter.costPoints} points, expected ${expectedCostPoints}. Not clicking.`);
    }
    const before = await this.historyCount();
    await this.page
      .getByRole(SEL.createButton.role, { name: SEL.createButton.name, exact: true })
      .click();
    // Wait for a new history row (count increase) as completion signal.
    const deadline = Date.now() + (this.config.timeouts?.createMs ?? 300000);
    for (;;) {
      const count = await this.historyCount();
      if (before != null && count != null && count > before) break;
      if (Date.now() > deadline) throw new Error('Timed out waiting for the new history item.');
      await sleep(2000);
    }
    const result = { counter, historyBefore: before, historyAfter: await this.historyCount() };
    if (download) result.downloadedTo = await this.downloadNewest();
    return result;
  }

  async downloadNewest() {
    const button = this.page
      .getByRole(SEL.downloadButton.role, { name: SEL.downloadButton.name, exact: true })
      .first();
    const [download] = await Promise.all([
      this.page.waitForEvent('download', { timeout: this.config.timeouts?.actionMs ?? 15000 }),
      button.click(),
    ]);
    const suggested = download.suggestedFilename();
    const target = path.resolve(this.config.downloadDir || 'downloads', suggested);
    await download.saveAs(target);
    return target;
  }

  /** Courtesy pacing between jobs. */
  async pace() {
    const { betweenJobsMinMs = 3000, betweenJobsMaxMs = 7000 } = this.config.pacing || {};
    await sleep(pacingDelayMs(betweenJobsMinMs, betweenJobsMaxMs));
  }
}
