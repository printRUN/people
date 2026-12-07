'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { app, safeStorage } = require('electron');

const CONFIG_VERSION = 1;
const MAX_MESSAGES = 24;
const MAX_TOTAL_CHARS = 24000;
const MAX_MESSAGE_CHARS = 12000;

const AI_PRESETS = require('./ai-presets.json');

const ENV_PROVIDERS = Object.entries(AI_PRESETS)
  .filter(([id, provider]) => id !== 'custom' && Array.isArray(provider.envKeys) && provider.envKeys.length)
  .map(([id, provider]) => ({
    id,
    name: provider.name,
    keyVars: provider.envKeys,
    baseUrl: provider.baseUrl,
    baseVars: provider.baseEnv || [],
    model: provider.models?.[0] || '',
    modelVars: provider.modelEnv || [],
    models: provider.models || [],
    modelsUrl: provider.modelsUrl || '',
  }));

class AIServiceError extends Error {
  constructor(message, code = 'unknown', details = '') {
    super(message);
    this.name = 'AIServiceError';
    this.code = code;
    this.details = details;
  }
}

function configPath() {
  return path.join(app.getPath('userData'), 'ai-config-v1.json');
}

function normalizeBaseUrl(value) {
  let raw = String(value || '').trim();
  if (!raw) throw new AIServiceError('Base URL 不能为空。', 'invalid-base-url');
  if (!/^https?:\/\//i.test(raw)) {
    raw = `https://${raw}`;
  }
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new AIServiceError('Base URL 格式不对。', 'invalid-base-url');
  }
  if (!['https:', 'http:'].includes(url.protocol)) {
    throw new AIServiceError('Base URL 只支持 http 或 https。', 'invalid-base-url');
  }
  if (!url.hostname) {
    throw new AIServiceError('Base URL 缺少域名。', 'invalid-base-url');
  }
  const trimmed = raw.replace(/\/+$/, '');
  return trimmed;
}

function completionEndpoint(baseUrl) {
  const normalized = normalizeBaseUrl(baseUrl);
  if (/\/chat\/completions$/i.test(normalized)) return normalized;
  return `${normalized}/chat/completions`;
}

function cleanText(value, max = 120) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function firstEnvironmentValue(env, names) {
  for (const name of names) {
    const value = String(env[name] || '').trim();
    if (value) return value;
  }
  return '';
}

function parseEnvText(text) {
  const values = {};
  for (const line of String(text || '').split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
    if (!match) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, '').trim();
    }
    values[match[1]] = value;
  }
  return values;
}

function getEnvironment() {
  const values = {};
  const envFiles = [];
  try {
    envFiles.push(path.join(process.cwd(), '.env'));
  } catch {
    // ignore
  }
  try {
    envFiles.push(path.join(app.getAppPath(), '.env'));
  } catch {
    // ignore
  }
  try {
    envFiles.push(path.join(app.getPath('userData'), '.env'));
  } catch {
    // ignore
  }
  for (const file of new Set(envFiles)) {
    try {
      Object.assign(values, parseEnvText(fs.readFileSync(file, 'utf8')));
    } catch {
      // A missing or unreadable .env is normal.
    }
  }
  return { ...values, ...process.env };
}

function detectEnvProfiles({ includeKey = false } = {}) {
  const env = getEnvironment();
  const profiles = [];
  for (const provider of ENV_PROVIDERS) {
    const keyVar = provider.keyVars.find((name) => String(env[name] || '').trim());
    if (!keyVar) continue;
    const apiKey = String(env[keyVar] || '').trim();
    const baseUrl = firstEnvironmentValue(env, provider.baseVars) || provider.baseUrl;
    const model = firstEnvironmentValue(env, provider.modelVars) || provider.model;
    const models = [...new Set([model, ...provider.models].filter(Boolean))];
    profiles.push({
      id: `env-${provider.id}`,
      providerId: provider.id,
      name: provider.name,
      envVar: keyVar,
      keyHint: `••••••${apiKey.slice(-4)}`,
      baseUrl,
      model,
      models,
      modelsUrl:
        baseUrl === provider.baseUrl ? provider.modelsUrl : deriveModelsUrl(baseUrl),
      ...(includeKey ? { apiKey } : {}),
    });
  }

  const genericKey = firstEnvironmentValue(env, [
    'AI_API_KEY',
    'ANIAN_API_KEY',
    'OPENAI_COMPATIBLE_API_KEY',
  ]);
  const genericBase = firstEnvironmentValue(env, [
    'AI_BASE_URL',
    'ANIAN_BASE_URL',
    'OPENAI_COMPATIBLE_BASE_URL',
  ]);
  if (genericKey && genericBase) {
    const genericModel =
      firstEnvironmentValue(env, ['AI_MODEL', 'ANIAN_MODEL', 'OPENAI_COMPATIBLE_MODEL']) ||
      'gpt-4o-mini';
    const genericVar = [
      'AI_API_KEY',
      'ANIAN_API_KEY',
      'OPENAI_COMPATIBLE_API_KEY',
    ].find((name) => String(env[name] || '').trim());
    profiles.push({
      id: 'env-custom',
      providerId: 'custom',
      name: '自定义接口',
      envVar: genericVar,
      keyHint: `••••••${genericKey.slice(-4)}`,
      baseUrl: genericBase,
      model: genericModel,
      models: [genericModel],
      ...(includeKey ? { apiKey: genericKey } : {}),
    });
  }
  return profiles;
}

function publicEnvProfiles() {
  return detectEnvProfiles().map(({ apiKey, ...profile }) => profile);
}

function publicProviderPresets() {
  return Object.entries(AI_PRESETS).map(([id, provider]) => ({
    id,
    name: provider.name,
    baseUrl: provider.baseUrl || '',
    modelsUrl: provider.modelsUrl || '',
    models: Array.isArray(provider.models) ? provider.models : [],
    website: provider.website || '',
    tip: provider.tip || '',
  }));
}

function readConfigFile() {
  try {
    const raw = fs.readFileSync(configPath(), 'utf8');
    if (!raw.trim()) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== CONFIG_VERSION) return null;
    return parsed;
  } catch {
    return null;
  }
}

function decryptKey(encrypted) {
  if (!encrypted || typeof encrypted !== 'object') return null;
  try {
    if (encrypted.cipher === 'safeStorage') {
      const buffer = Buffer.from(String(encrypted.value || ''), 'base64');
      return safeStorage.decryptString(buffer);
    }
    if (encrypted.cipher === 'base64') {
      return Buffer.from(String(encrypted.value || ''), 'base64').toString('utf8');
    }
  } catch {
    return null;
  }
  return null;
}

function encryptKey(apiKey) {
  if (safeStorage.isEncryptionAvailable()) {
    return {
      cipher: 'safeStorage',
      value: safeStorage.encryptString(apiKey).toString('base64'),
    };
  }
  return {
    cipher: 'base64',
    value: Buffer.from(apiKey, 'utf8').toString('base64'),
  };
}

function decorateConfig(raw) {
  const storedKey = decryptKey(raw.encryptedKey);
  return {
    providerId: raw.providerId || 'custom',
    baseUrl: raw.baseUrl,
    model: raw.model,
    apiKey: storedKey || '',
    source: raw.source === 'env' ? 'env' : 'manual',
    envVar: raw.envVar || '',
    updatedAt: raw.updatedAt || null,
    encryption: raw.encryptedKey?.cipher === 'safeStorage' ? 'os' : 'fallback',
  };
}

function getStoredConfig() {
  const raw = readConfigFile();
  if (!raw) return null;
  const config = decorateConfig(raw);
  if (!config.baseUrl || !config.model) return null;
  if (config.source === 'env' && config.envVar) {
    const liveKey = String(getEnvironment()[config.envVar] || '').trim();
    if (liveKey) config.apiKey = liveKey;
  }
  return config;
}

function getPublicConfig() {
  const config = getStoredConfig();
  if (!config) {
    return {
      configured: false,
      providerId: 'deepseek',
      baseUrl: '',
      model: '',
      hasKey: false,
      keyHint: '',
      encryption: null,
      source: 'manual',
      envVar: '',
      updatedAt: null,
      envProfiles: publicEnvProfiles(),
      providers: publicProviderPresets(),
    };
  }
  const hasKey = Boolean(config.apiKey);
  return {
    configured: hasKey,
    providerId: config.providerId,
    baseUrl: config.baseUrl,
    model: config.model,
    hasKey,
    keyHint: hasKey ? `••••••${config.apiKey.slice(-4)}` : '',
    encryption: config.encryption,
    source: config.source,
    envVar: config.envVar,
    updatedAt: config.updatedAt,
    envProfiles: publicEnvProfiles(),
    providers: publicProviderPresets(),
  };
}

function writeConfigFile(config) {
  const target = configPath();
  const temp = `${target}.tmp`;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const payload = {
    version: CONFIG_VERSION,
    providerId: config.providerId,
    baseUrl: config.baseUrl,
    model: config.model,
    source: config.source === 'env' ? 'env' : 'manual',
    envVar: config.envVar || '',
    encryptedKey: encryptKey(config.apiKey),
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(temp, JSON.stringify(payload), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(temp, target);
}

function deriveModelsUrl(baseUrl) {
  const target = String(baseUrl || '').trim().replace(/\/+$/, '');
  if (!target) return '';
  if (/\/chat\/completions$/i.test(target)) {
    return target.replace(/\/chat\/completions$/i, '/models');
  }
  if (/\/v\d+$/i.test(target)) return `${target}/models`;
  return `${target}/v1/models`;
}

async function listModels(payload = {}) {
  try {
    const envProfiles = detectEnvProfiles({ includeKey: true });
    const envProfile = payload.envId
      ? envProfiles.find((profile) => profile.id === payload.envId)
      : null;
    if (payload.envId && !envProfile) {
      return { ok: false, error: '这个环境变量现在读不到了。', code: 'missing-env-key' };
    }
    const stored = getStoredConfig();
    const apiKey =
      envProfile?.apiKey || String(payload.apiKey || '').trim() || stored?.apiKey || '';
    if (!apiKey) {
      return { ok: false, error: '先填写 API Key，或者选择一个环境变量。', code: 'missing-key' };
    }
    const preset = AI_PRESETS[payload.providerId] || {};
    const baseUrl = String(payload.baseUrl || envProfile?.baseUrl || preset.baseUrl || '').trim();
    const modelsUrl = String(
      payload.modelsUrl || preset.modelsUrl || envProfile?.modelsUrl || deriveModelsUrl(baseUrl),
    ).trim();
    let url;
    try {
      url = new URL(modelsUrl);
    } catch {
      return { ok: false, error: '模型列表地址无效。', code: 'invalid-models-url' };
    }
    if (!['https:', 'http:'].includes(url.protocol)) {
      return { ok: false, error: '模型列表只支持 http 或 https。', code: 'invalid-models-url' };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    let response;
    try {
      response = await fetch(url, {
        method: 'GET',
        headers: {
          authorization: `Bearer ${apiKey}`,
          accept: 'application/json',
          'user-agent': 'Anian/1.5',
        },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    if (!response.ok) {
      return {
        ok: false,
        error: safeProviderError(data, response.status),
        code: 'models-http-error',
        status: response.status,
      };
    }
    const raw = Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data?.models)
        ? data.models
        : Array.isArray(data)
          ? data
          : [];
    const all = [
      ...new Set(
        raw
          .map((model) => (typeof model === 'string' ? model : model?.id || model?.name || ''))
          .map((id) => String(id || '').trim())
          .filter(Boolean),
      ),
    ];
    const nonChat =
      /(embedding|embed-|whisper|tts|dall-e|moderation|audio|rerank|stable-diffusion|sora|image-generation)/i;
    const chatModels = all.filter((id) => !nonChat.test(id));
    const models = (chatModels.length ? chatModels : all).sort((a, b) => a.localeCompare(b)).slice(0, 800);
    if (!models.length) {
      return { ok: false, error: '接口没有返回可用的模型。', code: 'empty-models' };
    }
    return { ok: true, models };
  } catch (error) {
    if (error?.name === 'AbortError') {
      return { ok: false, error: '拉取模型超时了。', code: 'timeout' };
    }
    return { ok: false, error: error?.message || '拉取模型失败。', code: 'unknown' };
  }
}

function safeProviderError(payload, status) {
  let text = '';
  if (payload && typeof payload === 'object') {
    const error = payload.error;
    if (error && typeof error === 'object') text = error.message || error.code || '';
    else if (typeof error === 'string') text = error;
    if (!text && typeof payload.message === 'string') text = payload.message;
  }
  const clipped = cleanText(text, 220);
  if (clipped) return clipped;
  return `服务返回了 HTTP ${status}。`;
}

async function requestCompletion(config, messages, options = {}) {
  const endpoint = completionEndpoint(config.baseUrl);
  const maxTokens = Math.min(4096, Math.max(8, Number(options.maxTokens) || 800));
  const temperature = Math.min(1.5, Math.max(0, Number(options.temperature) || 0.5));
  const timeoutMs = Math.min(90000, Math.max(5000, Number(options.timeoutMs) || 45000));
  const body = {
    model: config.model,
    messages,
    temperature,
    max_tokens: maxTokens,
    stream: false,
  };

  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timeout);
    if (error?.name === 'AbortError') {
      throw new AIServiceError('连接超时。请检查网络或换一个接口地址。', 'timeout');
    }
    const detail = cleanText(error?.message, 180);
    throw new AIServiceError(
      `连接失败。请检查 Base URL、网络和代理设置${detail ? `（${detail}）` : ''}。`,
      'network',
    );
  }
  const rawText = await response.text().catch(() => '');
  clearTimeout(timeout);
  let parsed = null;
  try {
    parsed = rawText ? JSON.parse(rawText) : null;
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const detail = safeProviderError(parsed, response.status);
    let message = detail;
    if (response.status === 401 || response.status === 403) {
      message = 'API Key 无效，或这个 Key 没有调用该模型的权限。';
    } else if (response.status === 404) {
      message = '接口地址或模型名不对（404）。Base URL 通常需要以 /v1 结尾。';
    } else if (response.status === 429) {
      message = '请求太频繁，或账户额度不足（429）。';
    } else if (response.status >= 500) {
      message = '模型服务暂时不可用。稍后再试一次。';
    }
    throw new AIServiceError(message, `http-${response.status}`, detail);
  }

  const content = extractMessageContent(parsed);
  if (content === null) {
    throw new AIServiceError(
      '模型返回了响应，但没有可读取的文本。请确认这是一个 OpenAI 兼容的 Chat Completions 接口。',
      'invalid-response',
      cleanText(rawText, 300),
    );
  }
  return {
    text: content,
    usage: parsed?.usage || null,
    raw: parsed,
  };
}

function extractMessageContent(payload) {
  const choice = payload?.choices?.[0];
  if (!choice) return null;
  const message = choice.message || {};
  const content = message.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    const joined = content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object') return part.text || part.content || '';
        return '';
      })
      .join('');
    return joined || null;
  }
  if (typeof choice.text === 'string') return choice.text;
  return null;
}

function validateMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new AIServiceError('请求缺少消息内容。', 'invalid-messages');
  }
  if (messages.length > MAX_MESSAGES) {
    throw new AIServiceError('一次发送的消息太多了。', 'invalid-messages');
  }
  let total = 0;
  const cleaned = messages.map((message) => {
    if (!message || typeof message !== 'object') {
      throw new AIServiceError('消息格式不对。', 'invalid-messages');
    }
    const role = message.role;
    if (!['system', 'user', 'assistant'].includes(role)) {
      throw new AIServiceError('消息角色不合法。', 'invalid-messages');
    }
    const content = String(message.content || '');
    if (!content.trim()) throw new AIServiceError('消息内容为空。', 'invalid-messages');
    if (content.length > MAX_MESSAGE_CHARS) {
      throw new AIServiceError('单条消息太长了。', 'invalid-messages');
    }
    total += content.length;
    return { role, content };
  });
  if (total > MAX_TOTAL_CHARS) {
    throw new AIServiceError('一次发送的内容太多了。', 'invalid-messages');
  }
  return cleaned;
}

async function testConnection(config) {
  const result = await requestCompletion(
    config,
    [
      {
        role: 'system',
        content: 'You are a connection test. Reply with exactly: OK',
      },
      { role: 'user', content: 'ping' },
    ],
    { maxTokens: 48, temperature: 0, timeoutMs: 30000 },
  );
  return {
    ok: true,
    reply: cleanText(result.text, 80),
    usage: result.usage,
  };
}

async function configure(payload = {}) {
  try {
    const envProfiles = detectEnvProfiles({ includeKey: true });
    const envProfile = payload.envId
      ? envProfiles.find((profile) => profile.id === payload.envId)
      : null;
    if (payload.envId && !envProfile) {
      throw new AIServiceError(
        '这个环境变量现在读不到了。请重新选择，或手动填写 Key。',
        'missing-env-key',
      );
    }
    const baseUrl = normalizeBaseUrl(payload.baseUrl || envProfile?.baseUrl);
    const model = cleanText(payload.model || envProfile?.model, 120);
    if (!model) throw new AIServiceError('模型名不能为空。', 'invalid-model');
    const suppliedKey = envProfile
      ? envProfile.apiKey
      : String(payload.apiKey || '').trim();
    const existing = getStoredConfig();
    const apiKey = suppliedKey || existing?.apiKey || '';
    if (!apiKey) {
      throw new AIServiceError(
        '请填写 API Key，或者选择一个检测到的环境变量。',
        'missing-key',
      );
    }
    if (apiKey.length > 4096) {
      throw new AIServiceError('API Key 太长了。', 'invalid-key');
    }

    const draft = {
      providerId: payload.providerId || envProfile?.providerId || 'custom',
      baseUrl,
      model,
      apiKey,
      source: envProfile ? 'env' : 'manual',
      envVar: envProfile?.envVar || '',
    };

    // Only persist a configuration that the endpoint actually accepted.
    const probe = await testConnection(draft);
    writeConfigFile(draft);
    return { ok: true, config: getPublicConfig(), usage: probe.usage };
  } catch (error) {
    if (error instanceof AIServiceError) {
      return {
        ok: false,
        error: error.message,
        code: error.code,
        details: error.details || '',
      };
    }
    console.error('[ai] configure failed', error);
    return {
      ok: false,
      error: '保存 AI 配置时出了点问题。',
      code: 'unknown',
    };
  }
}

async function testSaved() {
  const config = getStoredConfig();
  if (!config) {
    return { ok: false, error: '还没有保存过 AI 配置。', code: 'not-configured' };
  }
  try {
    const result = await testConnection(config);
    return { ok: true, reply: result.reply, config: getPublicConfig(), usage: result.usage };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof AIServiceError ? error.message : '连接测试失败。',
      code: error instanceof AIServiceError ? error.code : 'unknown',
    };
  }
}

async function complete(payload = {}) {
  const config = getStoredConfig();
  if (!config) {
    return { ok: false, error: '还没有配置 AI。', code: 'not-configured' };
  }
  try {
    const messages = validateMessages(payload.messages);
    const result = await requestCompletion(config, messages, {
      maxTokens: payload.maxTokens,
      temperature: payload.temperature,
      timeoutMs: payload.timeoutMs,
    });
    return { ok: true, text: result.text, usage: result.usage };
  } catch (error) {
    if (error instanceof AIServiceError) {
      return { ok: false, error: error.message, code: error.code };
    }
    console.error('[ai] completion failed', error);
    return { ok: false, error: '模型请求失败。', code: 'unknown' };
  }
}

function clear() {
  try {
    fs.rmSync(configPath(), { force: true });
    fs.rmSync(`${configPath()}.tmp`, { force: true });
  } catch {
    // ignore
  }
  try {
    fs.writeFileSync(configPath(), '', 'utf8');
  } catch {
    // ignore
  }
  return { ok: true };
}

module.exports = {
  AIServiceError,
  normalizeBaseUrl,
  getPublicConfig,
  configure,
  testSaved,
  complete,
  listModels,
  clear,
};
