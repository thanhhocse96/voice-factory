import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {
  ensureRecoverySchema, claimNextJob, heartbeat,
  completeJob, failJob, countStaleJobs, idempotencyKey,
} from '../src/queue-recovery.mjs';

function freshDb() {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE tts_queue (
    id TEXT PRIMARY KEY, created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    content TEXT NOT NULL, voice_code TEXT NOT NULL, speed REAL DEFAULT 1.05,
    control_mode TEXT NOT NULL DEFAULT 'ui_control', status TEXT DEFAULT 'pending',
    priority INTEGER DEFAULT 5, retry_count INTEGER DEFAULT 0, notes TEXT,
    processed_at TEXT
  );`);
  ensureRecoverySchema(db);
  return db;
}

function insert(db, id, status = 'pending') {
  db.prepare(`INSERT INTO tts_queue (id, content, voice_code, status)
              VALUES (?, 'Xin chào', 'hn_female_ngochuyen_full_48k-fhg', ?)`).run(id, status);
}

test('claim, heartbeat and complete a pending job', () => {
  const db = freshDb();
  insert(db, 'job-1');
  const job = claimNextJob(db, { workerId: 'w1', now: 1000 });
  assert.equal(job.id, 'job-1');
  assert.equal(job.recovered, false);
  assert.equal(heartbeat(db, { jobId: 'job-1', workerId: 'w1', now: 2000 }), true);
  assert.equal(completeJob(db, { jobId: 'job-1', workerId: 'w1', costPoints: 31 }), true);
  assert.equal(claimNextJob(db, { workerId: 'w1', now: 3000 }), null);
});

test('stale running job is reclaimed after lease expiry (worker died overnight)', () => {
  const db = freshDb();
  insert(db, 'job-2');
  claimNextJob(db, { workerId: 'w-dead', leaseMs: 1000, now: 1000 });
  assert.equal(countStaleJobs(db, { now: 1500 }), 0);
  assert.equal(countStaleJobs(db, { now: 2500 }), 1);
  const reclaimed = claimNextJob(db, { workerId: 'w-new', now: 2500 });
  assert.equal(reclaimed.id, 'job-2');
  assert.equal(reclaimed.recovered, true);
});

test('failure backs off, then parks after max attempts', () => {
  const db = freshDb();
  insert(db, 'job-3');
  claimNextJob(db, { workerId: 'w1', now: 0 });
  failJob(db, { jobId: 'job-3', workerId: 'w1', error: 'captcha', maxAttempts: 2, baseBackoffMs: 1000, now: 0 });
  assert.equal(claimNextJob(db, { workerId: 'w1', now: 500 }), null); // backing off
  const again = claimNextJob(db, { workerId: 'w1', now: 5000 });
  assert.equal(again.id, 'job-3');
  failJob(db, { jobId: 'job-3', workerId: 'w1', error: 'captcha', maxAttempts: 2, now: 5000 });
  const row = db.prepare('SELECT status FROM tts_queue WHERE id = ?').get('job-3');
  assert.equal(row.status, 'failed');
});

test('idempotency key is stable for the same intent', async () => {
  const a = await idempotencyKey({ content: 'Xin chào', voiceCode: 'v1', speed: 1, controlMode: 'ui_control' });
  const b = await idempotencyKey({ content: 'Xin chào', voiceCode: 'v1', speed: 1, controlMode: 'ui_control' });
  const c = await idempotencyKey({ content: 'Khác', voiceCode: 'v1', speed: 1, controlMode: 'ui_control' });
  assert.equal(a, b);
  assert.notEqual(a, c);
});
