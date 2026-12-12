import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JobRunner } from './job-runner.js';

function fakeQueueService(job) {
  let picked = false;
  const statusCalls = [];
  return {
    statusCalls,
    pickPendingJob() {
      if (picked) return null;
      picked = true;
      return job;
    },
    markStatus(id, status, notes) {
      statusCalls.push({ id, status, notes });
    }
  };
}

function fileCalls() {
  const calls = { finalizeFromDownload: 0, createFakeAsset: 0 };
  return {
    calls,
    async finalizeFromDownload() { calls.finalizeFromDownload += 1; },
    async createFakeAsset() { calls.createFakeAsset += 1; }
  };
}

function strategiesFor(mode, synthesize, { allowFakeAsset = mode === 'fake' } = {}) {
  return {
    [mode]: { allowFakeAsset, synthesize }
  };
}

test('JobRunner finalizes via download when adapter returns audioUrl', async () => {
  const job = { id: 'job-1', control_mode: 'request_injection' };
  const queueService = fakeQueueService(job);
  const fileService = fileCalls();
  const runner = new JobRunner({
    queueService,
    fileService,
    strategies: strategiesFor('request_injection', async () => ({ audioUrl: 'https://x/y.mp3', localAudioPath: null }))
  });
  await runner.tick();

  assert.equal(fileService.calls.finalizeFromDownload, 1);
  assert.equal(fileService.calls.createFakeAsset, 0);
  assert.deepEqual(queueService.statusCalls.map((c) => c.status), ['submitting', 'downloading']);
});

test('JobRunner falls back to fake asset when the fake strategy returns no downloadable result', async () => {
  const job = { id: 'job-2', control_mode: 'fake' };
  const queueService = fakeQueueService(job);
  const fileService = fileCalls();
  const runner = new JobRunner({
    queueService,
    fileService,
    strategies: strategiesFor('fake', async () => ({ audioUrl: null, localAudioPath: null }), { allowFakeAsset: true })
  });
  await runner.tick();

  assert.equal(fileService.calls.createFakeAsset, 1);
  assert.equal(fileService.calls.finalizeFromDownload, 0);
});

test('JobRunner marks job failed when adapter synthesis rejects, without throwing', async () => {
  const job = { id: 'job-3', control_mode: 'ui_control' };
  const queueService = fakeQueueService(job);
  const fileService = fileCalls();
  const runner = new JobRunner({
    queueService,
    fileService,
    strategies: strategiesFor('ui_control', async () => { throw new Error('browser closed'); }, { allowFakeAsset: false })
  });
  await assert.doesNotReject(() => runner.tick());

  assert.deepEqual(queueService.statusCalls.map((c) => c.status), ['submitting', 'failed']);
  assert.equal(queueService.statusCalls.at(-1).notes, 'browser closed');
  assert.equal(fileService.calls.createFakeAsset, 0);
});

test('JobRunner marks a real mode failed when synthesis returns no audio', async () => {
  const job = { id: 'job-real-empty', control_mode: 'request_injection' };
  const queueService = fakeQueueService(job);
  const fileService = fileCalls();
  const runner = new JobRunner({
    queueService,
    fileService,
    strategies: strategiesFor('request_injection', async () => ({ audioUrl: null, localAudioPath: null }))
  });
  await runner.tick();

  assert.equal(fileService.calls.createFakeAsset, 0);
  assert.equal(fileService.calls.finalizeFromDownload, 0);
  assert.equal(queueService.statusCalls.at(-1).status, 'failed');
  assert.match(queueService.statusCalls.at(-1).notes, /returned no audio/);
});

test('JobRunner fails an unknown runtime control_mode instead of falling through to fake', async () => {
  const job = { id: 'job-bad', control_mode: 'vbee_preview_download' };
  const queueService = fakeQueueService(job);
  const fileService = fileCalls();
  let synthesized = 0;
  const runner = new JobRunner({
    queueService,
    fileService,
    strategies: strategiesFor('fake', async () => { synthesized += 1; return { audioUrl: null }; })
  });
  await runner.tick();

  assert.equal(synthesized, 0);
  assert.equal(fileService.calls.createFakeAsset, 0);
  assert.equal(queueService.statusCalls.at(-1).status, 'failed');
  assert.match(queueService.statusCalls.at(-1).notes, /invalid control_mode/);
});

test('JobRunner marks job failed when finalize step rejects', async () => {
  const job = { id: 'job-4', control_mode: 'fake' };
  const queueService = fakeQueueService(job);
  const fileService = {
    async finalizeFromDownload() { throw new Error('disk full'); },
    async createFakeAsset() {}
  };
  const runner = new JobRunner({
    queueService,
    fileService,
    strategies: strategiesFor('fake', async () => ({ audioUrl: 'https://x/y.mp3', localAudioPath: null }))
  });
  await runner.tick();

  assert.deepEqual(queueService.statusCalls.map((c) => c.status), ['submitting', 'downloading', 'failed']);
});

test('JobRunner tick is a no-op when queue is empty', async () => {
  const queueService = {
    statusCalls: [],
    pickPendingJob() { return null; },
    markStatus() { throw new Error('should not be called'); }
  };
  const fileService = { async finalizeFromDownload() {}, async createFakeAsset() {} };
  const runner = new JobRunner({
    queueService,
    fileService,
    strategies: strategiesFor('fake', async () => { throw new Error('should not be called'); })
  });
  await assert.doesNotReject(() => runner.tick());
});

test('JobRunner requires strategies', () => {
  assert.throws(() => new JobRunner({ queueService: {}, fileService: {} }), /strategies/);
});

test('JobRunner source does not import Playwright, SQLite, or the Vbee DOM adapter', () => {
  const source = fs.readFileSync(new URL('./job-runner.js', import.meta.url), 'utf8');
  assert.equal(source.includes('playwright'), false);
  assert.equal(source.includes('node:sqlite'), false);
  assert.equal(source.includes('vbee-preview'), false);
  assert.equal(source.includes('pressSequentially'), false);
});
