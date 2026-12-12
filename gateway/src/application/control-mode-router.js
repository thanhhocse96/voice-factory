export function defaultControlModeForAdapter(vbeeAdapter) {
  return vbeeAdapter === 'vbee-preview' ? 'request_injection' : 'fake';
}

export function createControlModeStrategies({ fakeAdapter, previewAdapter }) {
  if (!fakeAdapter || typeof fakeAdapter.synthesize !== 'function') {
    throw new Error('control mode router requires fakeAdapter');
  }
  if (
    !previewAdapter
    || typeof previewAdapter.synthesize !== 'function'
    || typeof previewAdapter.synthesizeUiControl !== 'function'
  ) {
    throw new Error('control mode router requires previewAdapter');
  }

  return {
    fake: {
      allowFakeAsset: true,
      synthesize: (job) => fakeAdapter.synthesize(job)
    },
    request_injection: {
      allowFakeAsset: false,
      synthesize: (job) => previewAdapter.synthesize(job)
    },
    ui_control: {
      allowFakeAsset: false,
      synthesize: (job) => previewAdapter.synthesizeUiControl(job)
    }
  };
}
