import 'dotenv/config';
/**
 * Meta Model API client configuration and request dispatcher.
 * Kept strictly server-side: META_API_KEY / MODEL_API_KEY is never exposed to the client.
 */

export const META_API_CONFIG = {
  baseUrl: (process.env.META_API_BASE || 'https://api.meta.ai/v1').replace(/\/$/, ''),
  realtimeWsUrl: process.env.META_REALTIME_WS || 'wss://api.meta.ai/v1/asr/realtime',
  apiKey: process.env.META_API_KEY || process.env.MODEL_API_KEY || '',
  voiceModel: process.env.META_VOICE_MODEL || 'muse-voice-transcribe-1.0',
  sparkModel: process.env.META_SPARK_MODEL || 'muse-spark-1.3',
  wonderModel: process.env.META_WONDER_MODEL || 'muse-wonder-1.0',
};

const PLACEHOLDER_KEY_PATTERNS = [
  /^your[_-]?meta[_-]?api[_-]?key$/i,
  /^your[_-]?api[_-]?key$/i,
  /^replace[_-]?me$/i,
  /^changeme$/i,
  /^placeholder$/i,
  /^<.*>$/,
];

export function isValidApiKeyValue(val?: string | null): boolean {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (trimmed.length < 6) return false;
  return !PLACEHOLDER_KEY_PATTERNS.some((re) => re.test(trimmed));
}

export function metaKeySource(): 'META_API_KEY' | 'MODEL_API_KEY' | null {
  if (isValidApiKeyValue(process.env.META_API_KEY)) return 'META_API_KEY';
  if (isValidApiKeyValue(process.env.MODEL_API_KEY)) return 'MODEL_API_KEY';
  if (isValidApiKeyValue(META_API_CONFIG.apiKey)) return 'META_API_KEY';
  return null;
}

export function getActiveMetaApiKey(): string {
  if (isValidApiKeyValue(process.env.META_API_KEY)) {
    return process.env.META_API_KEY!.trim();
  }
  if (isValidApiKeyValue(process.env.MODEL_API_KEY)) {
    return process.env.MODEL_API_KEY!.trim();
  }
  if (isValidApiKeyValue(META_API_CONFIG.apiKey)) {
    return META_API_CONFIG.apiKey.trim();
  }
  return '';
}

export function isMetaConfigured(): boolean {
  return metaKeySource() !== null;
}

export function isSafeMetaEndpointUrl(rawUrl: string, allowedProtocols: string[]): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (!allowedProtocols.includes(parsed.protocol)) return false;
  const host = parsed.hostname.toLowerCase();
  if (!host) return false;

  // Block cloud metadata and private/internal network targets
  if (
    host === '169.254.169.254' ||
    host === 'metadata.google.internal' ||
    host === 'metadata' ||
    host === '0.0.0.0' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host) ||
    host.startsWith('fe80:') ||
    host.startsWith('fc00:') ||
    host.startsWith('fd')
  ) {
    return false;
  }

  if (process.env.NODE_ENV === 'production' && (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]')) {
    return false;
  }

  return true;
}

export function validateMetaConfiguration() {
  const baseUrl = (process.env.META_API_BASE || META_API_CONFIG.baseUrl).trim().replace(/\/$/, '');
  const realtimeWsUrl = (process.env.META_REALTIME_WS || META_API_CONFIG.realtimeWsUrl).trim();
  const models = {
    voice: (process.env.META_VOICE_MODEL || META_API_CONFIG.voiceModel).trim(),
    spark: (process.env.META_SPARK_MODEL || META_API_CONFIG.sparkModel).trim(),
    wonder: (process.env.META_WONDER_MODEL || META_API_CONFIG.wonderModel).trim(),
  };

  const issues: string[] = [];
  if (!isSafeMetaEndpointUrl(baseUrl, ['https:', 'http:'])) {
    issues.push('META_API_BASE must be a valid public http(s) URL.');
  }
  if (!isSafeMetaEndpointUrl(realtimeWsUrl, ['wss:', 'ws:'])) {
    issues.push('META_REALTIME_WS must be a valid public ws(s) URL.');
  }
  if (!models.voice || !models.spark || !models.wonder) {
    issues.push('Meta voice, spark, and wonder model identifiers must be non-empty.');
  }

  const keySource = metaKeySource();
  const configured = keySource !== null;
  return {
    valid: issues.length === 0,
    configured,
    keySource,
    issues,
    baseUrl,
    realtimeWsUrl,
    models,
  };
}

export function getMetaRuntimeStatus() {
  const validation = validateMetaConfiguration();
  return {
    configured: validation.configured,
    configValid: validation.valid,
    configIssues: validation.issues,
    keySource: validation.keySource,
    baseUrl: validation.baseUrl,
    realtimeWsUrl: validation.realtimeWsUrl,
    models: validation.models,
    multilingualProfile: {
      languages: ['English', 'Kiswahili', 'Kenyan Sheng (Code-Switched)'],
      asrBiasMode: 'DIARIZATION + Kenyan court glossary prompts',
    },
  };
}

export interface MetaApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
  latencyMs: number;
}

export async function postMetaApi<T>(
  endpoint: string,
  body: any,
  isMultipart = false
): Promise<MetaApiResult<T>> {
  const start = Date.now();
  const validation = validateMetaConfiguration();
  const url = `${validation.baseUrl}${endpoint}`;
  const activeKey = getActiveMetaApiKey();

  if (!validation.valid) {
    return {
      ok: false,
      status: 400,
      error: `Invalid Meta API endpoint configuration: ${validation.issues.join(' ')}`,
      latencyMs: Date.now() - start,
    };
  }

  if (!validation.configured || !activeKey) {
    return {
      ok: false,
      status: 401,
      error: 'META_API_KEY not configured on server. Fail-closed to mock mode.',
      latencyMs: Date.now() - start,
    };
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${activeKey}`,
  };

  if (!isMultipart) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: isMultipart ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(60000),
    });

    const latencyMs = Date.now() - start;
    if (!response.ok) {
      const errText = await response.text().catch(() => 'Unknown network error');
      return { ok: false, status: response.status, error: errText.slice(0, 500), latencyMs };
    }

    const json = (await response.json()) as T;
    return { ok: true, status: response.status, data: json, latencyMs };
  } catch (err: any) {
    return {
      ok: false,
      status: 500,
      error: err?.message || 'Meta API network request failed',
      latencyMs: Date.now() - start,
    };
  }
}

export interface MetaChatCompletionResponse {
  id?: string;
  model?: string;
  choices?: Array<{
    message?: { role?: string; content?: string | null };
    finish_reason?: string | null;
  }>;
}

export function extractChatContent(response: unknown): string | null {
  if (!response || typeof response !== 'object') return null;
  const choices = (response as MetaChatCompletionResponse).choices;
  if (!Array.isArray(choices) || choices.length === 0) return null;
  const content = choices[0]?.message?.content;
  if (typeof content !== 'string' || content.trim().length === 0) return null;
  return content;
}

export function parseModelJson<T>(content: string): T | null {
  const trimmed = content.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = (fenced ? fenced[1] : trimmed).trim();
  if (!candidate.startsWith('{') && !candidate.startsWith('[')) return null;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    return null;
  }
}

export interface ChatJsonRequest {
  model: string;
  developer: string;
  user: string;
  schemaName: string;
  schema: Record<string, unknown>;
  maxTokens?: number;
}

export async function chatCompletionJson<T>(req: ChatJsonRequest): Promise<
  MetaApiResult<T> & { rawContent?: string }
> {
  const result = await postMetaApi<MetaChatCompletionResponse>('/chat/completions', {
    model: req.model,
    messages: [
      { role: 'developer', content: req.developer },
      { role: 'user', content: req.user },
    ],
    response_format: {
      type: 'json_schema',
      json_schema: { name: req.schemaName, schema: req.schema },
    },
    ...(req.maxTokens ? { max_tokens: req.maxTokens } : {}),
  });

  if (!result.ok || !result.data) {
    return { ok: false, status: result.status, error: result.error, latencyMs: result.latencyMs };
  }

  const content = extractChatContent(result.data);
  if (!content) {
    return {
      ok: false,
      status: result.status,
      error: 'Chat Completions response contained no message content.',
      latencyMs: result.latencyMs,
    };
  }

  const parsed = parseModelJson<T>(content);
  if (!parsed) {
    return {
      ok: false,
      status: result.status,
      error: 'Model response was not valid JSON.',
      latencyMs: result.latencyMs,
      rawContent: content.slice(0, 2000),
    };
  }

  return { ok: true, status: result.status, data: parsed, latencyMs: result.latencyMs };
}
