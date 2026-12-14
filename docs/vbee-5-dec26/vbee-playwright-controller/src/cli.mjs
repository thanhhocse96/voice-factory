#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { OfficialVbeeApi } from './official-api.mjs';
// Playwright is imported lazily so API-only commands work before
// `npm install` has fetched the browser automation package.

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        args[key] = next;
        i += 1;
      } else {
        args[key] = true;
      }
    } else {
      args._.push(a);
    }
  }
  return args;
}

async function loadConfig() {
  const file = existsSync('config.json') ? 'config.json' : 'config.example.json';
  return JSON.parse(await readFile(file, 'utf8'));
}

const args = parseArgs(process.argv.slice(2));
const command = args._[0];
const config = await loadConfig();

async function withController(fn, { manualLogin = false } = {}) {
  const { VbeeController } = await import('./controller.mjs');
  const controller = await new VbeeController(config).launch();
  try {
    await controller.openBeta({ waitForManualLogin: manualLogin });
    await controller.assertBeta();
    return await fn(controller);
  } finally {
    if (controller.observedApi.length) {
      console.log('Observed API traffic (metadata only):');
      for (const entry of controller.observedApi) console.log(' ', entry);
    }
    await controller.close();
  }
}

switch (command) {
  case 'login':
    await withController(async (c) => {
      console.log(`Signed in. Current voice: ${await c.currentVoice()}`);
      console.log('Profile saved. You can close this and run preview/create.');
    }, { manualLogin: true });
    break;

  case 'preview': {
    const text = args.text || 'Xin chào, đây là đoạn nghe thử.';
    await withController(async (c) => {
      if (args.voice) await c.selectVoice(args.voice);
      const counter = await c.setText(text);
      console.log('Counter:', counter);
      const result = await c.preview();
      console.log('Preview done:', result);
    });
    break;
  }

  case 'create': {
    const text = args.text;
    if (!text) throw new Error('create requires --text "..."');
    await withController(async (c) => {
      if (args.voice) await c.selectVoice(args.voice);
      const counter = await c.setText(text);
      console.log('Counter:', counter);
      const result = await c.create({
        expectedCostPoints: args['confirm-cost'] ? Number(args['confirm-cost']) : null,
        download: !args['no-download'],
      });
      console.log('Create done:', result);
    });
    break;
  }

  case 'api-check': {
    const api = new OfficialVbeeApi(config.api || {});
    console.log('Official API base URL:', api.baseUrl);
    console.log('API token present in env (VBEE_API_TOKEN):', Boolean(api.token));
    console.log('App-Id present in env (VBEE_APP_ID):', Boolean(api.appId));
    console.log('Endpoints:', api.endpoints);
    break;
  }

  case 'api-voices': {
    const api = new OfficialVbeeApi(config.api || {});
    const data = await api.listVoices(args.limit ? { limit: args.limit } : {});
    console.log(JSON.stringify(data, null, 2).slice(0, 4000));
    break;
  }

  case 'api-create': {
    // Paid call. Requires explicit --yes-spend and a voice code from
    // `api-voices`. Mode sync (<=300 chars) returns audio bytes at
    // once; mode async requires --webhook-url and then polls, and the
    // resulting audioLink is downloaded immediately (3-minute validity).
    if (!args.text || !args['voice-code']) throw new Error('api-create requires --text "..." --voice-code <code>');
    if (!args['yes-spend']) throw new Error('api-create spends points. Re-run with --yes-spend to confirm.');
    const api = new OfficialVbeeApi(config.api || {});
    const mode = args.mode || 'sync';
    const out = args.out || `downloads/api-${Date.now()}.mp3`;
    if (mode === 'sync') {
      const bytes = await api.createRealtime({ text: args.text, voiceCode: args['voice-code'] });
      const { writeFile, mkdir } = await import('node:fs/promises');
      const path = await import('node:path');
      await mkdir(path.dirname(path.resolve(out)), { recursive: true });
      await writeFile(out, bytes);
      console.log(`Realtime audio saved: ${out} (${bytes.length} bytes)`);
    } else {
      const created = await api.createBatch({
        text: args.text,
        voiceCode: args['voice-code'],
        webhookUrl: args['webhook-url'],
      });
      const requestId = created?.result?.requestId;
      console.log('Batch request:', requestId, created?.result?.status);
      const result = await api.waitForRequest(requestId);
      console.log('Completed. Downloading within the 3-minute link validity…');
      console.log(await api.downloadAudioLink(result.audioLink, out));
    }
    break;
  }

  default:
    console.log(`Usage:
  node src/cli.mjs login
  node src/cli.mjs preview [--text "..."] [--voice "HN - Ngọc Huyền"]
  node src/cli.mjs create --text "..." --confirm-cost <points> [--voice "..."] [--no-download]
  node src/cli.mjs api-check
  node src/cli.mjs api-voices [--limit N]
  node src/cli.mjs api-create --text "..." --voice-code <code> --yes-spend [--mode sync|async] [--webhook-url https://...] [--out file.mp3]`);
    process.exitCode = command ? 1 : 0;
}
