import test from 'node:test';
import assert from 'node:assert/strict';
import { VbeePreviewAdapter, redactSensitiveFields, uiControlTypingTimeoutMs } from './vbee-preview.js';

const PREVIEW_BUTTON_SELECTOR = '#try-listening';
const RESTORE_DIALOG_SELECTOR = '[data-id="reload-prev-session"]';
const SYNTHESIS_WS_URL = 'wss://vbee.vn/api/v1/synthesis/demo';
const VBEE_STUDIO_URL_STUB = 'https://studio.vbee.vn/';

function noopSteps(overrides = {}) {
  return {
    installTokenCapture: async () => {},
    ensureStudioPage: async () => {},
    extractSessionToken: async () => {},
    requestPreviewSynthesis: async () => ({
      audioUrl: 'https://cdn.example/preview.mp3',
      requestId: 'req-123',
      format: 'mp3',
      protocolWarnings: []
    }),
    ...overrides
  };
}

function fakeBrowserService(page) {
  const calls = [];
  return {
    calls,
    async withPage(fn) {
      calls.push('withPage');
      return fn(page || { url: () => VBEE_STUDIO_URL_STUB });
    }
  };
}

function fakePlaywrightPage({
  url = 'https://studio.vbee.vn/studio/text-to-speech',
  hasPreviewButton = true,
  hasRestoreDialog = false,
  hasToken = true,
  evaluateImpl = null
} = {}) {
  const calls = [];

  const previewButtonLocator = {
    count: async () => (hasPreviewButton ? 1 : 0),
    waitFor: async (opts) => {
      calls.push(['previewButton.waitFor', opts]);
      if (!hasPreviewButton) throw new Error('TimeoutError: locator not found');
    },
    click: async () => { calls.push(['previewButton.click']); }
  };

  const restoreDialogLocator = {
    count: async () => (hasRestoreDialog ? 1 : 0),
    click: async () => { calls.push(['restoreDialog.click']); }
  };

  const page = {
    calls,
    url: () => url,
    goto: async (target) => { calls.push(['goto', target]); },
    reload: async () => { calls.push(['reload']); },
    waitForTimeout: async (ms) => { calls.push(['waitForTimeout', ms]); },
    addInitScript: async () => { calls.push(['addInitScript']); },
    waitForFunction: async (fn, opts) => {
      calls.push(['waitForFunction', opts]);
      if (!hasToken) throw new Error('TimeoutError: token not captured');
    },
    evaluate: async (fn, arg) => {
      calls.push(['evaluate', arg]);
      if (evaluateImpl) return evaluateImpl(fn, arg);
      return {
        ok: true,
        audioUrl: 'https://cdn.example/audio.mp3',
        requestId: 'req-xyz',
        frames: [
          { direction: 'client', type: 'INIT', payload: { type: 'INIT', accessToken: '[REDACTED]' } },
          { direction: 'server', type: 'INIT', status: 1, payload: { type: 'INIT', status: 1 } },
          { direction: 'client', type: 'SYNTHESIS', payload: { type: 'SYNTHESIS', accessToken: '[REDACTED]', payload: { text: arg.content } } },
          { direction: 'server', type: 'SYNTHESIS', status: 'IN_PROGRESS', payload: { type: 'SYNTHESIS', result: { status: 'IN_PROGRESS' } } },
          { direction: 'server', type: 'SYNTHESIS', status: 'SUCCESS', payload: { type: 'SYNTHESIS', result: { status: 'SUCCESS', audio_link: 'https://cdn.example/audio.mp3', request_id: 'req-xyz' } } }
        ]
      };
    },
    locator: (selector) => {
      calls.push(['locator', selector]);
      if (selector === PREVIEW_BUTTON_SELECTOR) return previewButtonLocator;
      if (selector === RESTORE_DIALOG_SELECTOR) return restoreDialogLocator;
      throw new Error(`unexpected selector: ${selector}`);
    }
  };
  return page;
}

test('VbeePreviewAdapter maps a successful preview flow to the normalized shape', async () => {
  const browserService = fakeBrowserService();
  const adapter = new VbeePreviewAdapter({
    browserService,
    actionDelayMs: 0,
    ...noopSteps()
  });

  const result = await adapter.synthesize({ id: 'job-1', voice_code: 'hn-female-1', content: 'hello' });

  assert.deepEqual(browserService.calls, ['withPage']);
  assert.equal(result.provider, 'vbee');
  assert.equal(result.requestId, 'req-123');
  assert.equal(result.audioUrl, 'https://cdn.example/preview.mp3');
  assert.equal(result.localAudioPath, null);
  assert.equal(result.metadata.voiceCode, 'hn-female-1');
  assert.equal(result.metadata.controlMode, 'request_injection');
  assert.equal(result.metadata.executionMode, 'vbee_preview_download');
  assert.equal(result.metadata.format, 'mp3');
});

test('VbeePreviewAdapter propagates a step failure', async () => {
  const browserService = fakeBrowserService();
  const adapter = new VbeePreviewAdapter({
    browserService,
    actionDelayMs: 0,
    ...noopSteps({
      extractSessionToken: async () => {
        throw new Error('session token missing');
      }
    })
  });

  await assert.rejects(
    () => adapter.synthesize({ id: 'job-1', voice_code: 'x', content: 'hi' }),
    /session token missing/
  );
});

test('VbeePreviewAdapter requires a browserService', () => {
  assert.throws(() => new VbeePreviewAdapter({}), /browserService/);
});

test('default installTokenCapture registers addInitScript before reload', async () => {
  const page = fakePlaywrightPage({ url: 'https://studio.vbee.vn/studio/text-to-speech' });
  const browserService = fakeBrowserService(page);
  const adapter = new VbeePreviewAdapter({
    browserService,
    actionDelayMs: 0,
    ...noopSteps({
      installTokenCapture: undefined,
      ensureStudioPage: undefined
    })
  });

  await adapter.synthesize({ id: 'job-1', voice_code: 'x', content: 'hi' });

  const names = page.calls.map(([name]) => name);
  const installIdx = names.indexOf('addInitScript');
  const reloadIdx = names.indexOf('reload');
  assert.ok(installIdx !== -1, 'addInitScript should be called');
  assert.ok(reloadIdx !== -1, 'reload should be called');
  assert.ok(installIdx < reloadIdx, 'token hook must be installed before reload');
});

test('default ensureStudioPage reloads (not navigates) when already on the studio page', async () => {
  const page = fakePlaywrightPage({ url: 'https://studio.vbee.vn/studio/text-to-speech' });
  const browserService = fakeBrowserService(page);
  const adapter = new VbeePreviewAdapter({
    browserService,
    actionDelayMs: 0,
    ...noopSteps({ ensureStudioPage: undefined })
  });

  await adapter.synthesize({ id: 'job-1', voice_code: 'x', content: 'hi' });

  assert.ok(page.calls.some(([name]) => name === 'reload'));
  assert.ok(!page.calls.some(([name]) => name === 'goto'));
});

test('default ensureStudioPage navigates when not yet on the studio page', async () => {
  const page = fakePlaywrightPage({ url: 'https://vbee.vn/' });
  const browserService = fakeBrowserService(page);
  const adapter = new VbeePreviewAdapter({
    browserService,
    actionDelayMs: 0,
    ...noopSteps({ ensureStudioPage: undefined })
  });

  await adapter.synthesize({ id: 'job-1', voice_code: 'x', content: 'hi' });

  assert.ok(page.calls.some(([name, target]) => name === 'goto' && target === 'https://studio.vbee.vn'));
  assert.ok(!page.calls.some(([name]) => name === 'reload'));
});

test('default ensureStudioPage no longer types into or clears the editor', async () => {
  const page = fakePlaywrightPage({ url: 'https://studio.vbee.vn/studio/text-to-speech' });
  const browserService = fakeBrowserService(page);
  const adapter = new VbeePreviewAdapter({
    browserService,
    actionDelayMs: 0,
    ...noopSteps({ ensureStudioPage: undefined })
  });

  await adapter.synthesize({ id: 'job-1', voice_code: 'x', content: 'hi' });

  assert.ok(!page.calls.some(([name]) => name === 'keyboard.press'));
  assert.ok(!page.calls.some(([name]) => name === 'editor.click'));
  assert.ok(!page.calls.some(([name]) => name === 'editor.pressSequentially'));
});

test('default ensureStudioPage dismisses the restore-content dialog when it appears', async () => {
  const page = fakePlaywrightPage({ hasRestoreDialog: true });
  const browserService = fakeBrowserService(page);
  const adapter = new VbeePreviewAdapter({
    browserService,
    actionDelayMs: 0,
    ...noopSteps({ ensureStudioPage: undefined })
  });

  await adapter.synthesize({ id: 'job-1', voice_code: 'x', content: 'hi' });

  assert.ok(page.calls.some(([name]) => name === 'restoreDialog.click'));
});

test('default ensureStudioPage proceeds normally when no restore dialog appears', async () => {
  const page = fakePlaywrightPage({ hasRestoreDialog: false });
  const browserService = fakeBrowserService(page);
  const adapter = new VbeePreviewAdapter({
    browserService,
    actionDelayMs: 0,
    ...noopSteps({ ensureStudioPage: undefined })
  });

  await adapter.synthesize({ id: 'job-1', voice_code: 'x', content: 'hi' });

  assert.ok(!page.calls.some(([name]) => name === 'restoreDialog.click'));
});

test('default extractSessionToken passes when on studio with preview control and captured token', async () => {
  const page = fakePlaywrightPage({ url: 'https://studio.vbee.vn/studio/text-to-speech', hasPreviewButton: true, hasToken: true });
  const browserService = fakeBrowserService(page);
  const adapter = new VbeePreviewAdapter({
    browserService,
    actionDelayMs: 0,
    ...noopSteps({ extractSessionToken: undefined })
  });

  await adapter.synthesize({ id: 'job-1', voice_code: 'x', content: 'hi' });
  assert.ok(page.calls.some(([name]) => name === 'waitForFunction'));
});

test('default extractSessionToken rejects when redirected to the login page', async () => {
  const page = fakePlaywrightPage({ url: 'https://auth.vbee.vn/login?session=abc' });
  const browserService = fakeBrowserService(page);
  const adapter = new VbeePreviewAdapter({
    browserService,
    actionDelayMs: 0,
    ...noopSteps({ extractSessionToken: undefined })
  });

  await assert.rejects(
    () => adapter.synthesize({ id: 'job-1', voice_code: 'x', content: 'hi' }),
    /not authenticated/
  );
});

test('default extractSessionToken rejects when the preview control is missing', async () => {
  const page = fakePlaywrightPage({ hasPreviewButton: false });
  const browserService = fakeBrowserService(page);
  const adapter = new VbeePreviewAdapter({
    browserService,
    actionDelayMs: 0,
    ...noopSteps({ extractSessionToken: undefined })
  });

  await assert.rejects(
    () => adapter.synthesize({ id: 'job-1', voice_code: 'x', content: 'hi' }),
    /session signal not found/
  );
});

test('default extractSessionToken rejects when the page never captures a token', async () => {
  const page = fakePlaywrightPage({ hasToken: false });
  const browserService = fakeBrowserService(page);
  const adapter = new VbeePreviewAdapter({
    browserService,
    actionDelayMs: 0,
    ...noopSteps({ extractSessionToken: undefined })
  });

  await assert.rejects(
    () => adapter.synthesize({ id: 'job-1', voice_code: 'x', content: 'hi' }),
    /token was not captured/
  );
});

test('default requestPreviewSynthesis drives the WS round trip in page.evaluate and never sends the token as an evaluate argument', async () => {
  const page = fakePlaywrightPage();
  const browserService = fakeBrowserService(page);
  const adapter = new VbeePreviewAdapter({
    browserService,
    actionDelayMs: 0,
    ...noopSteps({ requestPreviewSynthesis: undefined })
  });

  const result = await adapter.synthesize({
    id: 'job-1',
    voice_code: 'sg_female_tuongvy_call_44k-fhg',
    speed: 1.05,
    content: 'xin chào'
  });

  const evaluateCall = page.calls.find(([name]) => name === 'evaluate');
  assert.ok(evaluateCall, 'page.evaluate should run the synthesis request');
  assert.deepEqual(evaluateCall[1], {
    content: 'xin chào',
    voiceCode: 'sg_female_tuongvy_call_44k-fhg',
    speed: 1.05,
    wsUrl: SYNTHESIS_WS_URL,
    timeoutMs: 30000
  });
  assert.equal(JSON.stringify(evaluateCall[1]).includes('accessToken'), false);
  assert.equal(JSON.stringify(evaluateCall[1]).includes('Bearer'), false);
  assert.equal(result.audioUrl, 'https://cdn.example/audio.mp3');
  assert.equal(result.requestId, 'req-xyz');
  assert.deepEqual(result.metadata.protocolWarnings, []);
});

test('default requestPreviewSynthesis does not click the editor or type keystrokes', async () => {
  const page = fakePlaywrightPage();
  const browserService = fakeBrowserService(page);
  const adapter = new VbeePreviewAdapter({
    browserService,
    actionDelayMs: 0,
    ...noopSteps({
      installTokenCapture: undefined,
      ensureStudioPage: undefined,
      extractSessionToken: undefined,
      requestPreviewSynthesis: undefined
    })
  });

  await adapter.synthesize({ id: 'job-1', voice_code: 'x', content: 'một đoạn văn dài' });

  const names = page.calls.map(([name]) => name);
  assert.ok(!names.includes('editor.pressSequentially'));
  assert.ok(!names.includes('keyboard.press'));
  assert.ok(!names.includes('previewButton.click'));
  assert.ok(names.includes('evaluate'));
});

test('default requestPreviewSynthesis maps a failed page-context round trip to a job error without token-shaped fields', async () => {
  const page = fakePlaywrightPage({
    evaluateImpl: async () => ({
      ok: false,
      error: 'synthesis-failed',
      accessToken: 'super-secret-jwt-should-never-leak'
    })
  });
  const browserService = fakeBrowserService(page);
  const adapter = new VbeePreviewAdapter({
    browserService,
    actionDelayMs: 0,
    ...noopSteps({ requestPreviewSynthesis: undefined })
  });

  await assert.rejects(
    () => adapter.synthesize({ id: 'job-1', voice_code: 'x', content: 'hi' }),
    (error) => {
      assert.match(error.message, /preview API request failed \(synthesis-failed\)/);
      assert.equal(error.message.includes('super-secret-jwt-should-never-leak'), false);
      return true;
    }
  );
});

test('redactSensitiveFields replaces token-shaped fields at any depth without touching the rest', () => {
  const input = {
    type: 'SYNTHESIS',
    accessToken: 'super-secret-jwt-should-never-leak',
    payload: {
      text: 'hello',
      headers: { Authorization: 'Bearer super-secret-jwt-should-never-leak' }
    }
  };

  const redacted = redactSensitiveFields(input);

  assert.equal(redacted.accessToken, '[REDACTED]');
  assert.equal(redacted.payload.headers.Authorization, '[REDACTED]');
  assert.equal(redacted.type, 'SYNTHESIS');
  assert.equal(redacted.payload.text, 'hello');
  assert.equal(input.accessToken, 'super-secret-jwt-should-never-leak');
});

test('listVoices degrades to a warning when no voicesUrl is configured', async () => {
  const browserService = fakeBrowserService();
  const adapter = new VbeePreviewAdapter({ browserService, ...noopSteps() });

  const catalog = await adapter.listVoices();

  assert.equal(catalog.ok, true);
  assert.equal(catalog.source, 'vbee-preview');
  assert.deepEqual(catalog.voices, []);
  assert.match(catalog.warning, /VBEE_VOICES_URL/);
  assert.deepEqual(browserService.calls, []);
});

test('listVoices fetches the studio catalog in page context and normalizes it', async () => {
  const page = fakePlaywrightPage({
    evaluateImpl: async () => ({
      ok: true,
      data: {
        result: {
          voices: [
            { voice_code: 'hn_female_ngochuyen_full_48k-fhg', voice_name: 'Ngọc Huyền', gender: 'female' },
            { voice_code: 'my_personal_voice', voice_name: 'Giọng tôi', is_personal: true }
          ]
        }
      }
    })
  });
  const browserService = fakeBrowserService(page);
  const adapter = new VbeePreviewAdapter({
    browserService,
    voicesUrl: 'https://studio.vbee.vn/api/catalog/voices',
    ...noopSteps()
  });

  const catalog = await adapter.listVoices();

  assert.equal(catalog.ok, true);
  assert.equal(catalog.source, 'vbee-preview');
  assert.ok(catalog.fetchedAt);
  assert.equal(catalog.warning, null);
  assert.equal(catalog.voices.length, 2);
  assert.equal(catalog.voices[0].code, 'hn_female_ngochuyen_full_48k-fhg');
  assert.equal(catalog.voices[0].ownership, 'vbee');
  assert.equal(catalog.voices[1].ownership, 'personal');

  const evaluateCall = page.calls.find(([name]) => name === 'evaluate');
  assert.ok(evaluateCall, 'catalog fetch should run through page.evaluate');
  assert.equal(JSON.stringify(evaluateCall[1]).includes('Bearer'), false);
  assert.equal(JSON.stringify(evaluateCall[1]).includes('accessToken'), false);
});

test('listVoices caches the catalog across calls within the TTL', async () => {
  const page = fakePlaywrightPage({
    evaluateImpl: async () => ({ ok: true, data: { voices: [{ voice_code: 'a-voice', voice_name: 'A' }] } })
  });
  const browserService = fakeBrowserService(page);
  const adapter = new VbeePreviewAdapter({
    browserService,
    voicesUrl: 'https://studio.vbee.vn/api/catalog/voices',
    ...noopSteps()
  });

  await adapter.listVoices();
  await adapter.listVoices();

  const evaluateCount = page.calls.filter(([name]) => name === 'evaluate').length;
  assert.equal(evaluateCount, 1);
});

test('listVoices degrades to a warning, not a throw, when the studio session fails', async () => {
  const browserService = fakeBrowserService();
  const adapter = new VbeePreviewAdapter({
    browserService,
    voicesUrl: 'https://studio.vbee.vn/api/catalog/voices',
    ...noopSteps({
      extractSessionToken: async () => {
        throw new Error('session token missing');
      }
    })
  });

  const catalog = await adapter.listVoices();

  assert.equal(catalog.ok, true);
  assert.deepEqual(catalog.voices, []);
  assert.match(catalog.warning, /voice catalog unavailable/);
});

test('listVoices maps a failed catalog request to a warning with no voices', async () => {
  const page = fakePlaywrightPage({ evaluateImpl: async () => ({ ok: false, error: 'http-500' }) });
  const browserService = fakeBrowserService(page);
  const adapter = new VbeePreviewAdapter({
    browserService,
    voicesUrl: 'https://studio.vbee.vn/api/catalog/voices',
    ...noopSteps()
  });

  const catalog = await adapter.listVoices();

  assert.equal(catalog.ok, true);
  assert.deepEqual(catalog.voices, []);
  assert.match(catalog.warning, /http-500/);
});

function fakeUiControlPage({
  url = 'https://studio.vbee.vn/studio/text-to-speech',
  hasPreviewButton = true,
  hasRestoreDialog = false,
  hasEditorWrapper = true,
  hasEditor = true,
  pressError = null,
  clickError = null,
  emitAudioOnClick = false
} = {}) {
  const calls = [];
  const wsListeners = [];
  const page = {
    calls,
    url: () => url,
    goto: async (target) => { calls.push(['goto', target]); },
    reload: async () => { calls.push(['reload']); },
    waitForTimeout: async (ms) => { calls.push(['waitForTimeout', ms]); },
    addInitScript: async () => { calls.push(['addInitScript']); },
    evaluate: async () => { calls.push(['evaluate']); },
    waitForFunction: async () => { calls.push(['waitForFunction']); },
    keyboard: {
      press: async (key) => { calls.push(['keyboard.press', key]); }
    },
    on(event, fn) {
      calls.push(['on', event]);
      if (event === 'websocket') wsListeners.push(fn);
    },
    off(event, fn) {
      calls.push(['off', event]);
      if (event !== 'websocket') return;
      const index = wsListeners.indexOf(fn);
      if (index !== -1) wsListeners.splice(index, 1);
    },
    locator(selector) {
      calls.push(['locator', selector]);
      if (selector === PREVIEW_BUTTON_SELECTOR) {
        return {
          count: async () => (hasPreviewButton ? 1 : 0),
          waitFor: async () => { calls.push(['previewButton.waitFor']); },
          click: async (opts) => {
            calls.push(['previewButton.click', opts]);
            if (clickError) throw clickError;
            if (emitAudioOnClick) emitSuccess();
          }
        };
      }
      if (selector === RESTORE_DIALOG_SELECTOR) {
        return {
          count: async () => (hasRestoreDialog ? 1 : 0),
          click: async () => { calls.push(['restoreDialog.click']); }
        };
      }
      if (selector === '#editor-wrapper') {
        return { count: async () => (hasEditorWrapper ? 1 : 0) };
      }
      if (selector === '#editor-wrapper [contenteditable="true"]') {
        return editor;
      }
      throw new Error(`unexpected selector: ${selector}`);
    }
  };

  const editor = {
    page: () => page,
    count: async () => (hasEditor ? 1 : 0),
    click: async () => { calls.push(['editor.click']); },
    pressSequentially: async (text, opts) => {
      calls.push(['editor.pressSequentially', text, opts]);
      if (pressError) throw pressError;
    }
  };

  function emitSuccess() {
    const handlers = {};
    const ws = {
      url: () => SYNTHESIS_WS_URL,
      on(event, fn) { handlers[event] = fn; },
      off(event) { delete handlers[event]; }
    };
    for (const listener of wsListeners) listener(ws);
    const frames = [
      ['framesent', { type: 'INIT', accessToken: 'super-secret-jwt' }],
      ['framereceived', { type: 'INIT', status: 1 }],
      ['framesent', { type: 'SYNTHESIS', accessToken: 'super-secret-jwt', payload: { text: 'hi' } }],
      ['framereceived', { type: 'SYNTHESIS', result: { status: 'IN_PROGRESS' } }],
      ['framereceived', { type: 'SYNTHESIS', result: { status: 'SUCCESS', audio_link: 'https://cdn.example/ui.mp3', request_id: 'ui-1' } }]
    ];
    for (const [event, body] of frames) handlers[event]({ payload: JSON.stringify(body) });
  }

  return page;
}

test('ui_control typing timeout grows with length and caps at 30s', () => {
  assert.equal(uiControlTypingTimeoutMs(0), 5000);
  assert.equal(uiControlTypingTimeoutMs(8), 5160);
  assert.equal(uiControlTypingTimeoutMs(800), 21000);
  assert.equal(uiControlTypingTimeoutMs(5000), 30000);
});

test('ui_control types into the studio editor and does not capture a token or call the direct API', async () => {
  const page = fakeUiControlPage({ emitAudioOnClick: true });
  const browserService = fakeBrowserService(page);
  const adapter = new VbeePreviewAdapter({ browserService, actionDelayMs: 0 });

  const result = await adapter.synthesizeUiControl({
    id: 'job-ui',
    voice_code: 'queued-voice',
    speed: 1.2,
    content: 'Xin chao'
  });

  assert.equal(result.metadata.controlMode, 'ui_control');
  assert.equal(result.metadata.executionMode, 'vbee_preview_download');
  assert.equal(result.metadata.voiceSource, 'studio-ui-selection');
  assert.equal(result.metadata.voiceCode, 'queued-voice');
  assert.equal(result.audioUrl, 'https://cdn.example/ui.mp3');
  assert.equal(JSON.stringify(result).includes('super-secret-jwt'), false);

  const names = page.calls.map(([name]) => name);
  assert.ok(!names.includes('addInitScript'));
  assert.ok(!names.includes('evaluate'));
  assert.ok(!names.includes('waitForFunction'));

  const typed = page.calls.find(([name]) => name === 'editor.pressSequentially');
  assert.deepEqual(typed[1], 'Xin chao');
  assert.equal(typed[2].delay, 20);
  assert.equal(typed[2].timeout, uiControlTypingTimeoutMs('Xin chao'.length));

  const editorClickIdx = names.indexOf('editor.click');
  const onIdx = names.indexOf('on');
  const clickIdx = names.indexOf('previewButton.click');
  assert.ok(editorClickIdx > 0);
  assert.ok(!names.slice(0, editorClickIdx).includes('keyboard.press'));
  assert.ok(!names.slice(0, editorClickIdx).includes('editor.pressSequentially'));
  assert.ok(onIdx !== -1 && onIdx < clickIdx);
});

test('ui_control rejects text over 800 characters before opening a page', async () => {
  const browserService = fakeBrowserService();
  const adapter = new VbeePreviewAdapter({ browserService, ...noopSteps() });

  await assert.rejects(
    () => adapter.synthesizeUiControl({ id: 'job-long', voice_code: 'v', content: 'a'.repeat(801) }),
    /Use request_injection/
  );
  assert.deepEqual(browserService.calls, []);
});

test('ui_control reports a typing stall instead of hanging', async () => {
  const page = fakeUiControlPage({ pressError: new Error('Timeout 5160ms exceeded') });
  const adapter = new VbeePreviewAdapter({ browserService: fakeBrowserService(page), actionDelayMs: 0 });

  await assert.rejects(
    () => adapter.synthesizeUiControl({ id: 'job-stall', voice_code: 'v', content: 'Xin chao' }),
    /typing stalled/
  );
});

test('ui_control reports a disabled preview button timeout', async () => {
  const page = fakeUiControlPage({ clickError: new Error('Timeout 30000ms exceeded') });
  const adapter = new VbeePreviewAdapter({
    browserService: fakeBrowserService(page),
    actionDelayMs: 0,
    capturePreviewAudioUrl: async () => ({ audioUrl: 'https://cdn.example/unused.mp3' })
  });

  await assert.rejects(
    () => adapter.synthesizeUiControl({ id: 'job-disabled', voice_code: 'v', content: 'hi' }),
    /could not click #try-listening/
  );
});

test('ui_control refuses a mobile studio URL without typing', async () => {
  const page = fakeUiControlPage({ url: 'https://studio.vbee.vn/m/text-to-speech' });
  const adapter = new VbeePreviewAdapter({ browserService: fakeBrowserService(page), actionDelayMs: 0 });

  await assert.rejects(
    () => adapter.synthesizeUiControl({ id: 'job-mobile', voice_code: 'v', content: 'hi' }),
    /mobile studio URL/
  );
  assert.ok(!page.calls.some(([name]) => name === 'editor.pressSequentially'));
});

test('ui_control fails when #editor-wrapper is missing', async () => {
  const page = fakeUiControlPage({ hasEditorWrapper: false });
  const adapter = new VbeePreviewAdapter({ browserService: fakeBrowserService(page), actionDelayMs: 0 });

  await assert.rejects(
    () => adapter.synthesizeUiControl({ id: 'job-wrapper', voice_code: 'v', content: 'hi' }),
    /#editor-wrapper/
  );
});

test('ui_control fails on a login redirect', async () => {
  const page = fakeUiControlPage({ url: 'https://auth.vbee.vn/login?next=studio' });
  const adapter = new VbeePreviewAdapter({ browserService: fakeBrowserService(page), actionDelayMs: 0 });

  await assert.rejects(
    () => adapter.synthesizeUiControl({ id: 'job-login', voice_code: 'v', content: 'hi' }),
    /auth\.vbee\.vn\/login/
  );
  assert.ok(!page.calls.some(([name]) => name === 'editor.pressSequentially'));
});
