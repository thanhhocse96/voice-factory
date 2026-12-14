// Queue recovery layer for the VoiceFactory gateway schema
// (tts_queue in gateway/src/infrastructure/db/sqlite.js).
//
// Why this exists: the current JobRunner picks a pending job, flips it
// to typing_delay/submitting/downloading, and if the worker dies
// mid-job the row stays in that status forever — retryJob only accepts
// failed/cancelled. For a worker that must run continuously (including
// overnight), jobs need a lease + heartbeat so a restarted worker can
// reclaim stale work, plus an idempotency key so re-submitting the
// same text+voice never spends points twice.
//
// SQLite placement rule (two machines): the database file lives ONLY
// on the worker/backend machine, on a local disk, WAL mode. The client
// machine never opens the .db file (no SMB/OneDrive/NFS sharing); it
// talks to the gateway HTTP API with the bearer token. That is already
// the VoiceFactory Phase D design.

const RUNNING_STATUSES = ['typing_delay', 'submitting', 'downloading', 'running'];

function ensureColumn(db, table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((row) => row.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

/** Idempotent schema upgrade for lease/recovery/idempotency/cost. */
export function ensureRecoverySchema(db) {
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA synchronous = NORMAL;');
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec('PRAGMA foreign_keys = ON;');
  ensureColumn(db, 'tts_queue', 'lease_owner', 'TEXT');
  ensureColumn(db, 'tts_queue', 'lease_expires_at', 'INTEGER');
  ensureColumn(db, 'tts_queue', 'heartbeat_at', 'INTEGER');
  ensureColumn(db, 'tts_queue', 'next_attempt_at', 'INTEGER');
  ensureColumn(db, 'tts_queue', 'idempotency_key', 'TEXT');
  ensureColumn(db, 'tts_queue', 'cost_points', 'INTEGER');
  ensureColumn(db, 'tts_queue', 'point_pool', "TEXT NOT NULL DEFAULT 'old_package'");
  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_tts_queue_idempotency
           ON tts_queue(idempotency_key) WHERE idempotency_key IS NOT NULL;`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_tts_queue_lease
           ON tts_queue(status, lease_expires_at);`);
}

/** Stable idempotency key for one synthesis intent. */
export async function idempotencyKey({ content, voiceCode, speed, controlMode }) {
  const { createHash } = await import('node:crypto');
  return createHash('sha256')
    .update(JSON.stringify({ content, voiceCode, speed, controlMode }))
    .digest('hex');
}

/**
 * Atomically claim the next runnable job: pending and due, or running
 * with an expired lease (previous worker died). Returns the job or null.
 */
export function claimNextJob(db, { workerId, leaseMs = 120000, now = Date.now() } = {}) {
  if (!workerId) throw new Error('claimNextJob requires workerId');
  db.exec('BEGIN IMMEDIATE;');
  try {
    const job = db.prepare(`
      SELECT * FROM tts_queue
      WHERE (status = 'pending' AND (next_attempt_at IS NULL OR next_attempt_at <= ?))
         OR (status IN (${RUNNING_STATUSES.map(() => '?').join(',')})
             AND lease_expires_at IS NOT NULL AND lease_expires_at <= ?)
      ORDER BY priority ASC, created_at ASC
      LIMIT 1
    `).get(now, ...RUNNING_STATUSES, now);
    if (!job) {
      db.exec('COMMIT;');
      return null;
    }
    const recovered = job.status !== 'pending';
    db.prepare(`
      UPDATE tts_queue
      SET status = 'running', lease_owner = ?, lease_expires_at = ?,
          heartbeat_at = ?, retry_count = retry_count + ?
      WHERE id = ?
    `).run(workerId, now + leaseMs, now, recovered ? 1 : 0, job.id);
    db.exec('COMMIT;');
    return { ...job, status: 'running', lease_owner: workerId, recovered };
  } catch (error) {
    db.exec('ROLLBACK;');
    throw error;
  }
}

export function heartbeat(db, { jobId, workerId, leaseMs = 120000, now = Date.now() }) {
  const result = db.prepare(`
    UPDATE tts_queue SET heartbeat_at = ?, lease_expires_at = ?
    WHERE id = ? AND lease_owner = ? AND status = 'running'
  `).run(now, now + leaseMs, jobId, workerId);
  return result.changes === 1;
}

export function completeJob(db, { jobId, workerId, costPoints = null }) {
  const result = db.prepare(`
    UPDATE tts_queue
    SET status = 'done', processed_at = CURRENT_TIMESTAMP,
        lease_owner = NULL, lease_expires_at = NULL,
        cost_points = COALESCE(?, cost_points)
    WHERE id = ? AND lease_owner = ?
  `).run(costPoints, jobId, workerId);
  return result.changes === 1;
}

/** Fail with exponential backoff; after maxAttempts the job parks in
 *  'failed' for manual retry instead of looping all night. */
export function failJob(db, { jobId, workerId, error, maxAttempts = 5, baseBackoffMs = 30000, now = Date.now() }) {
  const job = db.prepare('SELECT retry_count FROM tts_queue WHERE id = ?').get(jobId);
  if (!job) return false;
  const attempts = (job.retry_count ?? 0) + 1;
  if (attempts >= maxAttempts) {
    db.prepare(`
      UPDATE tts_queue SET status = 'failed', retry_count = ?, notes = ?,
        lease_owner = NULL, lease_expires_at = NULL
      WHERE id = ? AND lease_owner = ?
    `).run(attempts, String(error).slice(0, 500), jobId, workerId);
  } else {
    const backoff = Math.min(baseBackoffMs * 2 ** attempts, 30 * 60 * 1000);
    db.prepare(`
      UPDATE tts_queue SET status = 'pending', retry_count = ?, notes = ?,
        next_attempt_at = ?, lease_owner = NULL, lease_expires_at = NULL
      WHERE id = ? AND lease_owner = ?
    `).run(attempts, String(error).slice(0, 500), now + backoff, jobId, workerId);
  }
  return true;
}

/** Startup sweep: report how many stale running jobs are reclaimable. */
export function countStaleJobs(db, { now = Date.now() } = {}) {
  const row = db.prepare(`
    SELECT COUNT(*) AS n FROM tts_queue
    WHERE status IN (${RUNNING_STATUSES.map(() => '?').join(',')})
      AND lease_expires_at IS NOT NULL AND lease_expires_at <= ?
  `).get(...RUNNING_STATUSES, now);
  return row.n;
}

/** Burn-down ledger for the old-package pool. */
export function poolSummary(db) {
  return db.prepare(`
    SELECT point_pool, status, COUNT(*) AS jobs,
           COALESCE(SUM(cost_points), 0) AS points
    FROM tts_queue GROUP BY point_pool, status
    ORDER BY point_pool, status
  `).all();
}
