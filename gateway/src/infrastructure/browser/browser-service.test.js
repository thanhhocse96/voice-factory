import test from 'node:test';
import assert from 'node:assert/strict';
import { BrowserService } from './browser-service.js';
import { PlaywrightCdpAdapter } from './adapters/playwright-cdp.js';

test('BrowserService returns unavailable when adapter is missing', async () => {
  const service = new BrowserService({ adapter: null });
  const health = await service.healthcheck();

  assert.equal(health.status, 'unavailable');
  assert.equal(health.degraded, true);
});

test('PlaywrightCdpAdapter reports available CDP version endpoint', async () => {
  const adapter = new PlaywrightCdpAdapter({
    cdpUrl: 'http://127.0.0.1:9222',
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({
        Browser: 'Chrome/123',
        'Protocol-Version': '1.3'
      })
    })
  });

  const health = await adapter.healthcheck();

  assert.equal(health.status, 'available');
  assert.equal(health.degraded, false);
  assert.equal(health.browser, 'Chrome/123');
  assert.equal(health.protocolVersion, '1.3');
});

test('PlaywrightCdpAdapter degrades when CDP fetch fails', async () => {
  const adapter = new PlaywrightCdpAdapter({
    cdpUrl: 'http://127.0.0.1:9222',
    fetchImpl: async () => {
      throw new Error('connect ECONNREFUSED');
    }
  });

  const health = await adapter.healthcheck();

  assert.equal(health.status, 'unavailable');
  assert.equal(health.degraded, true);
  assert.match(health.error, /ECONNREFUSED/);
});

test('BrowserService.withPage serializes callers and does not connect by itself', async () => {
  let active = 0;
  let maxActive = 0;
  let connects = 0;
  const adapter = {
    async connect() { connects += 1; },
    async withPage(fn) {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 20));
      active -= 1;
      return fn('page');
    }
  };
  const service = new BrowserService({ adapter });

  const results = await Promise.all([
    service.withPage(async (page) => page),
    service.withPage(async (page) => page)
  ]);

  assert.deepEqual(results, ['page', 'page']);
  assert.equal(maxActive, 1);
  assert.equal(connects, 0);
});

test('BrowserService.withPage keeps the queue moving after a failure', async () => {
  let calls = 0;
  const adapter = {
    async withPage(fn) {
      calls += 1;
      if (calls === 1) throw new Error('boom');
      return fn('page');
    }
  };
  const service = new BrowserService({ adapter });

  await assert.rejects(() => service.withPage(async () => 'first'), /boom/);
  assert.equal(await service.withPage(async (page) => page), 'page');
});
