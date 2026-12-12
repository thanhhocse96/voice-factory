import http from 'node:http';
import { createRouter } from './api/routes.js';
import { createControlModeStrategies, defaultControlModeForAdapter } from './application/control-mode-router.js';
import { QueueService } from './application/queue-service.js';
import { JobRunner } from './application/job-runner.js';
import { loadConfig } from './config.js';
import { BrowserService } from './infrastructure/browser/browser-service.js';
import { PlaywrightCdpAdapter } from './infrastructure/browser/adapters/playwright-cdp.js';
import { openDatabase } from './infrastructure/db/sqlite.js';
import { FileService } from './infrastructure/files/file-service.js';
import { FakeVbeeAdapter } from './vbee/adapters/fake-vbee.js';
import { VbeePreviewAdapter } from './vbee/adapters/vbee-preview.js';

function createAdapters(config, browserService) {
  const fakeAdapter = new FakeVbeeAdapter();
  const previewAdapter = new VbeePreviewAdapter({
    browserService,
    voicesUrl: config.runtime.voiceCatalog.url,
    catalogArrayField: config.runtime.voiceCatalog.arrayField
  });
  // VBEE_ADAPTER still picks the voice catalog and the /health session label.
  // Synthesis follows the job's control_mode, not this env value.
  const catalogAdapter = config.runtime.vbeeAdapter === 'vbee-preview' ? previewAdapter : fakeAdapter;
  return { fakeAdapter, previewAdapter, catalogAdapter };
}

export async function startGateway() {
  const config = loadConfig();
  const db = openDatabase(config.dbPath);
  const queueService = new QueueService(db, {
    defaultControlMode: defaultControlModeForAdapter(config.runtime.vbeeAdapter)
  });
  const fileService = new FileService({ db, audioDir: config.audioDir });
  const browserService = new BrowserService({
    adapter: new PlaywrightCdpAdapter({
      cdpUrl: config.runtime.browserCdpUrl,
      timeoutMs: config.runtime.browserHealthTimeoutMs
    })
  });

  const { fakeAdapter, previewAdapter, catalogAdapter } = createAdapters(config, browserService);
  const jobRunner = new JobRunner({
    queueService,
    fileService,
    strategies: createControlModeStrategies({ fakeAdapter, previewAdapter }),
    pollMs: config.worker.pollMs
  });

  if (config.worker.enabled) jobRunner.start();

  const router = createRouter({ config, queueService, fileService, jobRunner, browserService, db, vbeeAdapter: catalogAdapter });
  const server = http.createServer(router);

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.port, config.host, resolve);
  });

  console.log(`[gateway] listening on http://${config.host}:${config.port}`);
  return { server, db, jobRunner, config };
}
