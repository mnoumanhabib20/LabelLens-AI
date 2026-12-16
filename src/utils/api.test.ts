import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGeminiEndpoint,
  buildGeminiModelCandidates,
  buildOpenAiEndpoint,
  extractGeminiResponseText,
  extractJsonObjectFromText,
  extractOpenAiResponseText,
  isStaticHostApiError,
  StaticHostApiConfigError,
} from './api';
import { DEFAULT_CUSTOM_API_CONFIG, detectProviderFormat } from './customApiConfig';

test('buildGeminiEndpoint handles base URLs, v1beta paths, Vertex AI Express AQ. keys, and full URLs', () => {
  assert.equal(
    buildGeminiEndpoint('https://generativelanguage.googleapis.com/v1beta', 'gemini-2.5-flash'),
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'
  );
  assert.equal(
    buildGeminiEndpoint('https://generativelanguage.googleapis.com/', 'models/gemini-3.5-flash-lite'),
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent'
  );
  assert.equal(
    buildGeminiEndpoint(
      'https://generativelanguage.googleapis.com/v1beta',
      'gemini-2.5-flash',
      'AQ.SyntheticTestKey123'
    ),
    'https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-2.5-flash:generateContent'
  );
  assert.equal(
    buildGeminiEndpoint(
      'https://aiplatform.googleapis.com/v1/publishers/google',
      'gemini-2.5-flash',
      'AQ.SyntheticTestKey123'
    ),
    'https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-2.5-flash:generateContent'
  );
  assert.equal(
    buildGeminiEndpoint(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      'ignored'
    ),
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'
  );
});

test('detectProviderFormat recognizes AQ. Vertex Express keys regardless of URL', () => {
  assert.equal(
    detectProviderFormat({
      ...DEFAULT_CUSTOM_API_CONFIG,
      providerFormat: 'auto',
      providerUrl: 'https://custom-proxy.example.com',
      apiKey: 'AQ.SyntheticTestKey123',
    }),
    'gemini'
  );
});

test('buildOpenAiEndpoint handles root domains, /v1 URLs, and full chat/completions URLs', () => {
  assert.equal(
    buildOpenAiEndpoint('https://api.openai.com'),
    'https://api.openai.com/v1/chat/completions'
  );
  assert.equal(
    buildOpenAiEndpoint('https://openrouter.ai/api/v1/'),
    'https://openrouter.ai/api/v1/chat/completions'
  );
  assert.equal(
    buildOpenAiEndpoint('https://api.groq.com/openai/v1/chat/completions'),
    'https://api.groq.com/openai/v1/chat/completions'
  );
});

test('buildGeminiModelCandidates puts user choice first and deduplicates fallbacks', () => {
  const candidates = buildGeminiModelCandidates('gemini-3.5-flash-lite');
  assert.equal(candidates[0], 'gemini-3.5-flash-lite');
  assert.ok(candidates.includes('gemini-2.5-flash'));
  assert.equal(new Set(candidates).size, candidates.length);
});

test('extractGeminiResponseText skips thought parts and returns real JSON text', () => {
  const text = extractGeminiResponseText({
    candidates: [
      {
        content: {
          parts: [
            { thought: true, text: 'Let me think carefully...' },
            { text: '```json\n{"status":"ok"}\n```' },
          ],
        },
      },
    ],
  });
  assert.deepEqual(extractJsonObjectFromText(text), { status: 'ok' });
});

test('extractOpenAiResponseText supports both string and typed content arrays', () => {
  assert.equal(
    extractOpenAiResponseText({
      choices: [{ message: { content: '{"ok":true}' } }],
    }),
    '{"ok":true}'
  );
  assert.equal(
    extractOpenAiResponseText({
      choices: [{ message: { content: [{ type: 'text', text: '{"ok":true}' }] } }],
    }),
    '{"ok":true}'
  );
});

test('isStaticHostApiError reliably identifies StaticHostApiConfigError instances', () => {
  assert.equal(isStaticHostApiError(new StaticHostApiConfigError()), true);
  assert.equal(isStaticHostApiError(new Error('Invalid API key')), false);
});
