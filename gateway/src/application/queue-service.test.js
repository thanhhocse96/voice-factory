import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../infrastructure/db/sqlite.js';
import { QueueService } from './queue-service.js';

test('listJobsForExport returns every job, not the UI page of 100', () => {
  const db = openDatabase(':memory:');
  const queueService = new QueueService(db);

  for (let i = 0; i < 101; i += 1) {
    queueService.createJob({ content: `job ${i}` });
  }

  assert.equal(queueService.listJobs().length, 100);
  assert.equal(queueService.listJobsForExport().length, 101);
});

test('listAssetsForExport hides .tmp files and is not capped at 100', () => {
  const db = openDatabase(':memory:');
  const queueService = new QueueService(db);

  for (let i = 0; i < 102; i += 1) {
    const job = queueService.createJob({ content: `asset ${i}` });
    db.prepare(`
      INSERT INTO audio_assets (id, source_job_id, filename, relative_path, file_path, content)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      `asset-${i}`,
      job.id,
      i === 0 ? 'pending.tmp' : `clip-${i}.mp3`,
      i === 0 ? 'pending.tmp' : `clip-${i}.mp3`,
      i === 0 ? '/tmp/pending.tmp' : `/tmp/clip-${i}.mp3`,
      `asset ${i}`
    );
  }

  assert.equal(queueService.listAssets().length, 100);
  assert.equal(queueService.listAssetsForExport().length, 101);
  assert.equal(queueService.listAssetsForExport().some((row) => row.filename.endsWith('.tmp')), false);
});

test('createJob stores control_mode and ignores executionMode and provider', () => {
  const db = openDatabase(':memory:');
  const queueService = new QueueService(db);

  const job = queueService.createJob({
    content: 'hello',
    controlMode: 'ui_control',
    executionMode: 'vbee_official_download',
    provider: 'vbee'
  });

  assert.equal(job.control_mode, 'ui_control');
  assert.equal(job.execution_mode, undefined);
  assert.equal(job.provider, undefined);
  assert.equal(job.content, 'hello');
});

test('missing or empty control_mode uses the service default', () => {
  const db = openDatabase(':memory:');
  const inherited = new QueueService(db, { defaultControlMode: 'request_injection' });

  assert.equal(inherited.createJob({ content: 'one' }).control_mode, 'request_injection');
  assert.equal(inherited.createJob({ content: 'two', control_mode: '  ' }).control_mode, 'request_injection');
  assert.equal(inherited.createJob({ content: 'three', control_mode: 'fake' }).control_mode, 'fake');

  const fakeDefault = new QueueService(db);
  assert.equal(fakeDefault.createJob({ content: 'four' }).control_mode, 'fake');
});

test('createJob rejects an unknown control_mode', () => {
  const db = openDatabase(':memory:');
  const queueService = new QueueService(db);

  assert.throws(
    () => queueService.createJob({ content: 'hello', control_mode: 'vbee_preview_download' }),
    (error) => {
      assert.equal(error.statusCode, 400);
      assert.match(error.message, /invalid control_mode/);
      return true;
    }
  );
});

test('retry keeps the stored control_mode', () => {
  const db = openDatabase(':memory:');
  const queueService = new QueueService(db);
  const job = queueService.createJob({ content: 'again', control_mode: 'request_injection' });
  queueService.markStatus(job.id, 'failed', 'nope');

  const retried = queueService.retryJob(job.id);

  assert.equal(retried.status, 'pending');
  assert.equal(retried.control_mode, 'request_injection');
  assert.equal(retried.retry_count, 1);
});

test('openDatabase adds control_mode to an old tts_queue and backfills fake', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zc-sqlite-'));
  const dbPath = path.join(dir, 'tts.db');
  const old = new DatabaseSync(dbPath);
  old.exec(`
    CREATE TABLE tts_queue (
      id TEXT PRIMARY KEY,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      content TEXT NOT NULL,
      voice_code TEXT NOT NULL,
      speed REAL DEFAULT 1.05,
      incognito INTEGER DEFAULT 0,
      project_id INTEGER,
      group_id TEXT,
      status TEXT DEFAULT 'pending',
      priority INTEGER DEFAULT 5,
      retry_count INTEGER DEFAULT 0,
      request_id TEXT,
      download_complete INTEGER DEFAULT 0,
      processed_at TEXT,
      relative_path TEXT,
      file_path TEXT,
      notes TEXT
    )
  `);
  old.prepare(`
    INSERT INTO tts_queue (id, content, voice_code, status) VALUES (?, ?, ?, ?)
  `).run('old-job', 'hello', 'fake_voice', 'pending');
  old.close();

  const db = openDatabase(dbPath);
  const row = db.prepare('SELECT control_mode FROM tts_queue WHERE id = ?').get('old-job');
  assert.equal(row.control_mode, 'fake');
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
});
