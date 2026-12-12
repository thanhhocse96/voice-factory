export class JobRunner {
  constructor({ queueService, fileService, strategies, pollMs = 1000 }) {
    if (!strategies) {
      throw new Error('JobRunner requires strategies');
    }
    this.queueService = queueService;
    this.fileService = fileService;
    this.strategies = strategies;
    this.pollMs = pollMs;
    this.timer = null;
    this.running = false;
    this.processing = false;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.timer = setInterval(() => {
      this.tick().catch((error) => {
        console.error('[worker] tick failed', error);
      });
    }, this.pollMs);
  }

  stop() {
    this.running = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  status() {
    return this.running ? 'running' : 'stopped';
  }

  async tick() {
    if (this.processing) return;
    this.processing = true;

    let job = null;
    try {
      job = this.queueService.pickPendingJob();
      if (!job) return;

      this.queueService.markStatus(job.id, 'submitting', 'Submitting to provider');
      const strategy = this.strategies[job.control_mode];
      if (!strategy || typeof strategy.synthesize !== 'function') {
        throw new Error(`invalid control_mode: ${job.control_mode}`);
      }

      const result = await strategy.synthesize(job);

      this.queueService.markStatus(job.id, 'downloading', 'Finalizing local audio');
      if (result && (result.audioUrl || result.localAudioPath)) {
        await this.fileService.finalizeFromDownload(job, result);
      } else if (strategy.allowFakeAsset) {
        await this.fileService.createFakeAsset(job);
      } else {
        throw new Error(`control_mode ${job.control_mode} returned no audio`);
      }
    } catch (error) {
      console.error('[worker] job failed', error);
      if (job) {
        this.queueService.markStatus(job.id, 'failed', error.message || 'Job failed');
      }
    } finally {
      this.processing = false;
    }
  }
}
