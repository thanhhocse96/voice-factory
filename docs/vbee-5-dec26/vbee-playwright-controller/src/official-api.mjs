// Official Vbee API client (API-first path).
// Contract verified from https://vbee.vn/api-docs on 14/12/2026:
//   Base:        https://api.vbee.vn/v1
//   Auth:        Authorization: Bearer <app token>  +  App-Id: <app id>
//   Batch:       POST /tts  { mode: "async", webhookUrl, text, voiceCode, ... }
//   Realtime:    POST /tts  { mode: "sync", text (<=300 chars), voiceCode, ... }
//                -> streamed binary audio
//   Poll:        GET  /tts/requests/{requestId}
//   Voices:      GET  https://vbee.vn/api/public/v1/voices  (different host)
// Audio links from batch/callback/poll are valid for only 3 minutes:
// download immediately after completion.
//
// Secrets come from the environment and are never logged:
//   VBEE_API_TOKEN, VBEE_APP_ID
// (VBEE_API_KEY is accepted as an alias for the token.)

import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

export const OFFICIAL_DEFAULTS = {
  baseUrl: 'https://api.vbee.vn/v1',
  endpoints: {
    createSynthesis: '/tts',
    getRequest: '/tts/requests/{id}',
    listVoices: 'https://vbee.vn/api/public/v1/voices',
  },
};

export class OfficialVbeeApi {
  constructor(config = {}) {
    this.baseUrl = (process.env.VBEE_API_BASE_URL || config.baseUrl || OFFICIAL_DEFAULTS.baseUrl).replace(/\/$/, '');
    this.token = process.env.VBEE_API_TOKEN || process.env.VBEE_API_KEY || '';
    this.appId = process.env.VBEE_APP_ID || '';
    this.endpoints = { ...OFFICIAL_DEFAULTS.endpoints, ...(config.endpoints || {}) };
    this.timeoutMs = config.timeoutMs || 60000;
  }

  assertConfigured() {
    if (!this.token) throw new Error('Missing API token: set VBEE_API_TOKEN in the environment (never commit it).');
    if (!this.appId) throw new Error('Missing app id: set VBEE_APP_ID in the environment.');
  }

  async request(endpointName, { method = 'GET', pathParams = {}, query = {}, body, binary = false } = {}) {
    this.assertConfigured();
    let target = this.endpoints[endpointName];
    if (!target) throw new Error(`Unknown endpoint: ${endpointName}`);
    for (const [key, value] of Object.entries(pathParams)) {
      target = target.replace(`{${key}}`, encodeURIComponent(value));
    }
    const url = new URL(target.startsWith('http') ? target : this.baseUrl + target);
    for (const [key, value] of Object.entries(query)) {
      if (value != null) url.searchParams.set(key, value);
    }
    const headers = {
      Accept: binary ? 'audio/*, application/json' : 'application/json',
      Authorization: `Bearer ${this.token}`,
      'App-Id': this.appId,
    };
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await fetch(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
      if (!res.ok) {
        const detail = (await res.text().catch(() => '')).slice(0, 500);
        throw new Error(`Official API ${method} ${url.pathname} failed: HTTP ${res.status} ${detail}`);
      }
      if (binary) return Buffer.from(await res.arrayBuffer());
      return res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  /** GET voices. Documented params use snake_case; camelCase variants
   *  appear in docs examples — verify casing on first live call. */
  listVoices(query = {}) {
    return this.request('listVoices', { query });
  }

  /** Batch async synthesis (text up to 100,000 chars). webhookUrl is
   *  required by the docs in async mode; polling also works. */
  createBatch({ text, voiceCode, webhookUrl, outputFormat = 'mp3', bitrate = 128, speed = 1.0, sampleRate, emphasisIntensity, clientPause }) {
    if (!webhookUrl) throw new Error('Batch mode requires webhookUrl (HTTPS) per official docs; or use realtime sync for <=300 chars.');
    return this.request('createSynthesis', {
      method: 'POST',
      body: { text, mode: 'async', webhookUrl, voiceCode, outputFormat, bitrate, speed, sampleRate, emphasisIntensity, clientPause },
    });
  }

  /** Realtime sync synthesis (text up to 300 chars, limited voices).
   *  Returns the audio bytes directly. Paid call, not a free preview. */
  createRealtime({ text, voiceCode, outputFormat = 'mp3', bitrate = 128, speed = 1.0, sampleRate }) {
    if ([...text].length > 300) throw new Error('Realtime mode is limited to 300 characters.');
    return this.request('createSynthesis', {
      method: 'POST',
      binary: true,
      body: { text, mode: 'sync', voiceCode, outputFormat, bitrate, speed, sampleRate },
    });
  }

  getRequest(id) {
    return this.request('getRequest', { pathParams: { id } });
  }

  /** Poll with backoff until COMPLETED/FAILED. On completion the
   *  audioLink is valid for only 3 minutes — download at once. */
  async waitForRequest(id, { intervalMs = 3000, maxIntervalMs = 15000, timeoutMs = 600000 } = {}) {
    const deadline = Date.now() + timeoutMs;
    let wait = intervalMs;
    for (;;) {
      const data = await this.getRequest(id);
      const result = data?.result ?? data;
      const status = result?.status;
      if (status === 'COMPLETED') return result;
      if (status === 'FAILED') throw new Error(`Synthesis request ${id} failed: ${JSON.stringify(result).slice(0, 500)}`);
      if (Date.now() > deadline) throw new Error(`Timed out waiting for synthesis request ${id} (last status: ${status ?? 'unknown'}).`);
      await new Promise((resolve) => setTimeout(resolve, wait));
      wait = Math.min(wait * 1.5, maxIntervalMs);
    }
  }

  /** Download an audioLink (3-minute validity) to a local file. */
  async downloadAudioLink(audioLink, targetPath) {
    const res = await fetch(audioLink);
    if (!res.ok) throw new Error(`Audio download failed: HTTP ${res.status} (link may have expired; validity is 3 minutes).`);
    const bytes = Buffer.from(await res.arrayBuffer());
    await mkdir(path.dirname(path.resolve(targetPath)), { recursive: true });
    await writeFile(targetPath, bytes);
    return { path: targetPath, bytes: bytes.length };
  }

  /** Pre-flight cost estimate: characters x voice credit_factor. */
  static estimateCostPoints(text, creditFactor = 1) {
    return Math.ceil([...text].length * creditFactor);
  }
}
