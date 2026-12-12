import test from 'node:test';
import assert from 'node:assert/strict';
import { createControlModeStrategies, defaultControlModeForAdapter } from './control-mode-router.js';

test('omitted control_mode follows VBEE_ADAPTER instead of always becoming fake', () => {
  assert.equal(defaultControlModeForAdapter('vbee-preview'), 'request_injection');
  assert.equal(defaultControlModeForAdapter('fake'), 'fake');
  assert.equal(defaultControlModeForAdapter(undefined), 'fake');
  assert.equal(defaultControlModeForAdapter('something-else'), 'fake');
});

test('strategies route real modes to the preview adapter and keep fake assets off those paths', async () => {
  const calls = [];
  const strategies = createControlModeStrategies({
    fakeAdapter: {
      async synthesize(job) {
        calls.push(['fake', job.id]);
        return { audioUrl: null };
      }
    },
    previewAdapter: {
      async synthesize(job) {
        calls.push(['request_injection', job.id]);
        return { audioUrl: 'https://cdn.example/a.mp3' };
      },
      async synthesizeUiControl(job) {
        calls.push(['ui_control', job.id]);
        return { audioUrl: 'https://cdn.example/b.mp3' };
      }
    }
  });

  assert.equal(strategies.fake.allowFakeAsset, true);
  assert.equal(strategies.request_injection.allowFakeAsset, false);
  assert.equal(strategies.ui_control.allowFakeAsset, false);

  await strategies.fake.synthesize({ id: '1' });
  await strategies.request_injection.synthesize({ id: '2' });
  await strategies.ui_control.synthesize({ id: '3' });
  assert.deepEqual(calls, [
    ['fake', '1'],
    ['request_injection', '2'],
    ['ui_control', '3']
  ]);
});
