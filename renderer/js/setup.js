import {
  STYLE_QUESTIONS,
  FORM_LABELS,
  VOICE_LABELS,
  ACCESSORY_LABELS,
  HABITAT_LABELS,
  TIME_LABELS,
  MOOD_PALETTES,
  defaultAnswers,
  answersFromOptions,
  generateStyle,
} from './style-lab.js';
import { portraitSvg } from './style-visuals.js';

const PROVIDERS = [
  {
    id: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner'],
  },
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1'],
  },
  {
    id: 'moonshot',
    name: 'Moonshot',
    baseUrl: 'https://api.moonshot.cn/v1',
    model: 'moonshot-v1-8k',
    models: ['moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k', 'kimi-latest'],
  },
  {
    id: 'siliconflow',
    name: '硅基流动',
    baseUrl: 'https://api.siliconflow.cn/v1',
    model: 'Qwen/Qwen2.5-7B-Instruct',
    models: [
      'Qwen/Qwen2.5-7B-Instruct',
      'Qwen/Qwen2.5-72B-Instruct',
      'deepseek-ai/DeepSeek-V3',
      'THUDM/GLM-4-9B-0414',
    ],
  },
  { id: 'custom', name: '自定义接口', baseUrl: '', model: '', models: [] },
];

const GENERATING_LINES = [
  '正在把一句话晒成颜色…',
  '在旧纸和苔藓之间找一种光…',
  '给它想一个不太常见的名字…',
  '正在决定它要不要有耳朵…',
  '把它的小毛病也一起放进口袋…',
  '快好了。它在试第一句开场白。',
];

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatTokens(value) {
  return Math.max(0, Math.round(Number(value) || 0)).toLocaleString('en-US');
}

function safeName(value, fallback = '阿念') {
  const text = String(value || '')
    .replace(/\s+/g, '')
    .replace(/[^\u4e00-\u9fa5A-Za-z0-9·]/g, '')
    .slice(0, 8);
  return text || fallback;
}

export class SetupWizard {
  constructor({
    container,
    api,
    config = null,
    existingStyle = null,
    mode = 'initial',
    required = false,
    allowSimple = false,
    onSimpleStart,
    onComplete,
    onCancel,
    onExit,
    onAIConfigured,
    onTokenUsage,
  } = {}) {
    this.container = container;
    this.api = api;
    this.mode = mode;
    this.required = Boolean(required || mode === 'initial');
    this.allowSimple = Boolean(allowSimple);
    this.onSimpleStart = onSimpleStart;
    this.config = config;
    this.existingStyle = existingStyle;
    this.onComplete = onComplete;
    this.onCancel = onCancel;
    this.onExit = onExit;
    this.onAIConfigured = onAIConfigured;
    this.onTokenUsage = onTokenUsage;

    this.step = 'ai';
    this.aiError = '';
    this.styleError = '';
    this.aiReturnsToQuiz = false;
    this.showKey = false;
    this.busy = false;
    this.variant = 0;
    this.destroyed = false;
    this.answers = answersFromOptions(existingStyle?.quiz || defaultAnswers());
    this.generatedStyle = existingStyle || null;
    this.generationNote = '';
    this.generatedUsage = null;
    this.providers =
      Array.isArray(this.config?.providers) && this.config.providers.length
        ? this.config.providers
        : PROVIDERS;
    this.envProfiles = Array.isArray(this.config?.envProfiles)
      ? this.config.envProfiles.filter((profile) => profile && profile.id)
      : [];
    this.envId = null;
    const savedEnv = this.config?.source === 'env'
      ? this.envProfiles.find((profile) => profile.envVar === this.config.envVar)
      : null;
    if (savedEnv) this.envId = savedEnv.id;
    this.providerId = this.config?.providerId || 'deepseek';
    const initialPreset = this.providerPreset(this.providerId);
    this.aiDraft = {
      providerId: this.providerId,
      baseUrl: this.config?.baseUrl || initialPreset.baseUrl || '',
      model: this.config?.model || initialPreset.model || initialPreset.models?.[0] || '',
      apiKey: '',
    };
    if (!this.config?.configured && !this.envId && this.envProfiles.length) {
      const detected = this.envProfiles[0];
      this.envId = detected.id;
      this.providerId = detected.providerId;
      this.aiDraft.providerId = detected.providerId;
      this.aiDraft.baseUrl = detected.baseUrl;
      this.aiDraft.model = detected.model;
    }
    this.fetchedModels = [];
    this.fetchingModels = false;
    this._statusTimer = null;
    this._statusIndex = 0;
    this._boundClick = (event) => this.onClick(event);
    this._boundSubmit = (event) => this.onSubmit(event);
    this._boundInput = (event) => this.onInput(event);
    this._boundChange = (event) => this.onChange(event);
    this._boundKeyDown = (event) => this.onKeyDown(event);

    if (mode === 'initial') {
      this.step = this.config?.configured ? 'quiz' : 'ai';
    } else if (mode === 'style') {
      this.step = this.config?.configured ? 'quiz' : 'ai';
    } else {
      this.step = 'ai';
    }

    this.container.hidden = false;
    this.container.addEventListener('click', this._boundClick);
    this.container.addEventListener('submit', this._boundSubmit);
    this.container.addEventListener('input', this._boundInput);
    this.container.addEventListener('change', this._boundChange);
    this.container.addEventListener('keydown', this._boundKeyDown);
    this.render();
  }

  destroy() {
    this.destroyed = true;
    this.stopStatusTimer();
    this.container.removeEventListener('click', this._boundClick);
    this.container.removeEventListener('submit', this._boundSubmit);
    this.container.removeEventListener('input', this._boundInput);
    this.container.removeEventListener('change', this._boundChange);
    this.container.removeEventListener('keydown', this._boundKeyDown);
    this.container.hidden = true;
    this.container.innerHTML = '';
  }

  close() {
    this.destroy();
    if (this.required) {
      this.onExit?.();
    } else {
      this.onCancel?.();
    }
  }

  focusWindow() {
    try {
      this.api?.focusWindow?.();
    } catch {
      // ignore
    }
  }

  render() {
    if (this.destroyed) return;
    this.stopStatusTimer();
    this.container.className = `setup-root setup-${this.step}`;
    let html = '';
    if (this.step === 'ai') html = this.renderAI();
    else if (this.step === 'quiz') html = this.renderQuiz();
    else if (this.step === 'generating') html = this.renderGenerating();
    else if (this.step === 'preview') html = this.renderPreview();
    this.container.innerHTML = html;
    this.focusWindow();
  }

  shell({ stepLabel, kicker, title, subtitle, body, footer, closable = false }) {
    return `
      <div class="setup-backdrop"></div>
      <section class="setup-shell" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="setup-tape" aria-hidden="true"></div>
        <header class="setup-header">
          <div class="setup-brand">
            <span class="setup-logo" aria-hidden="true">✦</span>
            <span class="setup-brand-name">ANIAN</span>
            <span class="setup-step">${esc(stepLabel)}</span>
          </div>
          ${closable ? `<button class="setup-close" type="button" data-action="cancel" aria-label="关闭设置">×</button>` : ''}
          <div class="setup-kicker">${esc(kicker)}</div>
          <h1 class="setup-title">${title}</h1>
          ${subtitle ? `<p class="setup-subtitle">${esc(subtitle)}</p>` : ''}
        </header>
        ${body}
        ${footer}
      </section>
    `;
  }

  currentEnvProfile() {
    return this.envProfiles.find((profile) => profile.id === this.envId) || null;
  }

  providerPreset(id = this.providerId) {
    return this.providers.find((provider) => provider.id === id) || this.providers[0] || {
      id: 'custom',
      name: '自定义接口',
      baseUrl: '',
      models: [],
    };
  }

  modelsForProvider() {
    const env = this.currentEnvProfile();
    if (env && env.providerId === this.providerId) {
      return [...new Set([env.model, ...(env.models || [])].filter(Boolean))];
    }
    const preset = this.providerPreset();
    return [...new Set([preset.model, ...(preset.models || [])].filter(Boolean))];
  }

  _renderModelChoices() {
    const wrap = this.container.querySelector('[data-model-choices]');
    const input = this.container.querySelector('[name="model"]');
    if (!wrap) return;
    const models = [...new Set([this.aiDraft.model, ...this.modelsForProvider()].filter(Boolean))];
    if (!models.length) {
      wrap.hidden = true;
      wrap.innerHTML = '';
      return;
    }
    wrap.hidden = false;
    wrap.innerHTML = `${models
      .map(
        (model) => `<button type="button" class="model-chip ${
          this.aiDraft.model === model ? 'is-selected' : ''
        }" data-action="model" data-model="${esc(model)}" aria-pressed="${
          this.aiDraft.model === model
        }">${esc(model)}</button>`,
      )
      .join('')}<button type="button" class="model-chip is-custom" data-action="custom-model">其他</button>`;
    if (input) input.value = this.aiDraft.model;
  }

  _syncAIForm({ updateValues = true } = {}) {
    const form = this.container.querySelector('[data-ai-form]');
    if (!form) {
      this.render();
      return;
    }
    const env = this.currentEnvProfile();
    if (updateValues) {
      const baseInput = form.querySelector('[name="baseUrl"]');
      const modelInput = form.querySelector('[name="model"]');
      if (baseInput) baseInput.value = this.aiDraft.baseUrl;
      if (modelInput) modelInput.value = this.aiDraft.model;
    }
    this.container.querySelectorAll('.provider-chip').forEach((button) => {
      const selected = button.dataset.provider === this.providerId;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    this.container.querySelectorAll('.env-chip').forEach((button) => {
      if (button.dataset.action === 'manual-key') {
        const selected = !env;
        button.classList.toggle('is-selected', selected);
        button.setAttribute('aria-pressed', String(selected));
        return;
      }
      const selected = button.dataset.env === this.envId;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    const manual = this.container.querySelector('[data-manual-key]');
    const envNote = this.container.querySelector('[data-env-key-note]');
    if (manual) manual.hidden = Boolean(env);
    if (envNote) {
      envNote.hidden = !env;
      const envVar = envNote.querySelector('[data-env-var]');
      const envHint = envNote.querySelector('[data-env-hint]');
      if (envVar) envVar.textContent = env?.envVar || '';
      if (envHint) envHint.textContent = env?.keyHint || '';
    }
    const keyInput = form.querySelector('[name="apiKey"]');
    if (keyInput) keyInput.type = this.showKey ? 'text' : 'password';
    const toggle = form.querySelector('[data-action="toggle-key"]');
    if (toggle) toggle.textContent = this.showKey ? '隐藏' : '显示';
    this._renderModelChoices();
    this.container.querySelector('.setup-footer .setup-error')?.remove();
  }

  _renderFetchedModels() {
    const select = this.container.querySelector('[data-model-select]');
    if (!select) return;
    if (!this.fetchedModels.length) {
      select.hidden = true;
      select.innerHTML = '';
      return;
    }
    select.hidden = false;
    select.innerHTML =
      `<option value="">从 ${this.fetchedModels.length} 个模型中选择…</option>` +
      this.fetchedModels
        .map((model) => `<option value="${esc(model)}">${esc(model)}</option>`)
        .join('');
    select.value = this.fetchedModels.includes(this.aiDraft.model) ? this.aiDraft.model : '';
  }

  _resetFetchedModels() {
    this.fetchedModels = [];
    const select = this.container.querySelector('[data-model-select]');
    if (select) {
      select.hidden = true;
      select.innerHTML = '';
    }
    const status = this.container.querySelector('[data-model-fetch-status]');
    if (status) {
      status.textContent = '从接口读取当前可用模型';
      status.classList.remove('is-error');
    }
  }

  async fetchModels() {
    if (this.fetchingModels) return;
    this.captureAIDraft();
    const button = this.container.querySelector('[data-action="fetch-models"]');
    const status = this.container.querySelector('[data-model-fetch-status]');
    const setStatus = (text, isError = false) => {
      if (!status) return;
      status.textContent = text;
      status.classList.toggle('is-error', isError);
    };
    if (!this.aiDraft.baseUrl) {
      setStatus('先填 Base URL', true);
      return;
    }
    if (!this.aiDraft.apiKey && !this.config?.hasKey && !this.envId) {
      setStatus('先填 Key 或选择环境变量', true);
      return;
    }
    if (!this.api?.listAIModels) {
      setStatus('当前环境不支持拉取模型', true);
      return;
    }
    this.fetchingModels = true;
    if (button) button.disabled = true;
    setStatus('正在拉取模型…');
    try {
      const env = this.currentEnvProfile();
      const preset = this.providerPreset();
      const modelsUrl =
        env?.modelsUrl ||
        (this.aiDraft.baseUrl === preset.baseUrl ? preset.modelsUrl : '') ||
        '';
      const result = await this.api.listAIModels({
        providerId: this.providerId,
        baseUrl: this.aiDraft.baseUrl,
        modelsUrl,
        apiKey: this.aiDraft.apiKey,
        envId: this.envId || '',
      });
      if (this.destroyed) return;
      if (!result?.ok || !Array.isArray(result.models) || !result.models.length) {
        setStatus(result?.error || '没有拉到模型', true);
        return;
      }
      this.fetchedModels = result.models;
      this._renderFetchedModels();
      setStatus(`拿到 ${result.models.length} 个模型，选一个或继续手填`);
    } catch (error) {
      setStatus(error?.message || '拉取失败', true);
    } finally {
      this.fetchingModels = false;
      if (button) button.disabled = false;
      if (status && !status.classList.contains('is-error')) {
        status.classList.remove('is-error');
      }
    }
  }

  onChange(event) {
    const select = event.target.closest('[data-model-select]');
    if (!select) return;
    this.captureAIDraft();
    this.aiDraft.model = select.value || this.aiDraft.model;
    this._clearAIError();
    this._syncAIForm();
  }

  renderAI() {
    const existingKey = Boolean(this.config?.hasKey);
    const keyHint = this.config?.keyHint || '';
    const isRedefine = this.mode === 'redefine';
    const selectedEnv = this.currentEnvProfile();
    const models = [...new Set([this.aiDraft.model, ...this.modelsForProvider()].filter(Boolean))];
    const providers = this.providers.map(
      (provider) => `
      <button type="button" class="provider-chip ${
        this.providerId === provider.id ? 'is-selected' : ''
      }" data-action="provider" data-provider="${provider.id}" aria-pressed="${
        this.providerId === provider.id
      }">${esc(provider.name)}</button>`,
    ).join('');
    const envOptions = this.envProfiles
      .map(
        (profile) => `
        <button type="button" class="env-chip ${
          this.envId === profile.id ? 'is-selected' : ''
        }" data-action="env" data-env="${esc(profile.id)}" aria-pressed="${
          this.envId === profile.id
        }">
          <strong>${esc(profile.name)}</strong>
          <span>${esc(profile.envVar)} · ${esc(profile.keyHint || '')}</span>
        </button>`,
      )
      .join('');
    const modelChoices = models
      .map(
        (model) => `
        <button type="button" class="model-chip ${
          this.aiDraft.model === model ? 'is-selected' : ''
        }" data-action="model" data-model="${esc(model)}" aria-pressed="${
          this.aiDraft.model === model
        }">${esc(model)}</button>`,
      )
      .join('');
    const keyField = `
      <div class="ai-key-area">
        <div class="env-key-note" data-env-key-note ${selectedEnv ? '' : 'hidden'}>
          <span class="security-dot"></span>
          <span>使用环境变量 <code data-env-var>${esc(selectedEnv?.envVar || '')}</code> · <span data-env-hint>${esc(
            selectedEnv?.keyHint || '',
          )}</span>，不会在页面里显示完整 Key。</span>
          <button class="setup-text-button" type="button" data-action="manual-key">改用手动 Key</button>
        </div>
        <label class="setup-field" data-manual-key ${selectedEnv ? 'hidden' : ''}>
          <span class="setup-label">API Key</span>
          <span class="key-wrap">
            <input class="setup-input key-input" name="apiKey" type="${this.showKey ? 'text' : 'password'}"
              autocomplete="new-password" spellcheck="false"
              placeholder="${existingKey ? `已保存 ${esc(keyHint)}，留空则不修改` : 'sk-…'}"
              value="${esc(this.aiDraft.apiKey)}" />
            <button class="key-toggle" type="button" data-action="toggle-key">${
              this.showKey ? '隐藏' : '显示'
            }</button>
          </span>
          <span class="setup-help">${
            existingKey
              ? '这台电脑上已经存过一个 Key。留空会继续使用它。'
              : '只通过主进程发送给你的模型服务，不会写进人格存档。'
          }</span>
        </label>
      </div>`;

    const body = `
      <div class="setup-body">
        ${
          isRedefine
            ? `<div class="setup-note is-redefine">
                <span class="setup-note-icon">↺</span>
                <p>重新定义会更新它的名字、样子和几件小事。${this.existingStyle ? '你们一起记得的事会保留。' : ''}</p>
              </div>`
            : ''
        }
        <div class="setup-note">
          <span class="setup-note-icon">⌁</span>
          <p>它需要一个会思考的大脑。用你自己的 OpenAI 兼容接口；密钥只留在这台电脑里。</p>
        </div>
        ${
          this.envProfiles.length
            ? `<div class="env-detect">
                <div class="env-detect-head">
                  <span>检测到环境变量</span>
                  <span>${this.envProfiles.length} 个可用</span>
                </div>
                <div class="env-options">
                  ${envOptions}
                  <button type="button" class="env-chip is-manual ${
                    selectedEnv ? '' : 'is-selected'
                  }" data-action="manual-key" aria-pressed="${selectedEnv ? 'false' : 'true'}">
                    <strong>手动填写</strong>
                    <span>自己贴 Key</span>
                  </button>
                </div>
                <p class="env-hint">选一家直接用它；Key 只由主进程读取。也可以选手动，或点下面的提供方改用手动配置。</p>
              </div>`
            : `<div class="env-empty-note">
                <span class="security-dot"></span>
                <span>没有检测到环境变量。直接手动填写 Key 就可以。</span>
              </div>`
        }
        <form class="setup-form" id="ai-config-form" data-ai-form>
          <div class="setup-field">
            <div class="setup-label">模型提供方</div>
            <div class="provider-grid">${providers}</div>
          </div>
          ${keyField}
          <label class="setup-field">
            <span class="setup-label">Base URL</span>
            <input class="setup-input" name="baseUrl" type="url" autocomplete="off" spellcheck="false"
              placeholder="https://api.deepseek.com/v1" value="${esc(this.aiDraft.baseUrl)}" />
            <span class="setup-help">需要是 OpenAI 兼容的地址，通常以 <code>/v1</code> 结尾。</span>
          </label>
          <div class="setup-field">
            <span class="setup-label">模型</span>
            <div class="model-choices" data-model-choices ${models.length ? '' : 'hidden'}>${modelChoices}
              <button type="button" class="model-chip is-custom" data-action="custom-model">其他</button>
            </div>
            <input class="setup-input" name="model" type="text" autocomplete="off" spellcheck="false"
              placeholder="deepseek-chat" value="${esc(this.aiDraft.model)}" />
            <div class="model-tools">
              <button class="model-fetch" type="button" data-action="fetch-models">↻ 拉取模型</button>
              <span class="model-fetch-status" data-model-fetch-status>从接口读取当前可用模型</span>
            </div>
            <select class="model-select" data-model-select hidden aria-label="选择拉取到的模型"></select>
            <span class="setup-help">可以点常用模型、直接填模型名，或从接口实时拉取。</span>
          </div>
          <div class="setup-security">
            <span class="security-dot"></span>
            <span>Windows 系统加密保存 · 仅用于本机调用 · 不上传到别的地方</span>
          </div>
        </form>
      </div>
    `;
    const footer = `
      <footer class="setup-footer setup-footer-sticky">
        ${
          this.aiError
            ? `<div class="setup-error setup-error-inline" role="alert"><strong>没有连上</strong>${esc(
                this.aiError,
              )}</div>`
            : ''
        }
        <button class="setup-primary" type="submit" form="ai-config-form" ${
          this.busy ? 'disabled' : ''
        }>
          ${this.busy ? '<span class="setup-spinner"></span>正在验证连接…' : '连接并继续'}
        </button>
        ${
          this.allowSimple && !this.busy
            ? `<button class="setup-simple-link" type="button" data-action="simple-start">
                <span>先不配置 AI</span>
                <em>体验写好的初始版阿念 →</em>
              </button>`
            : ''
        }
        <div class="setup-footer-row">
          ${
            this.aiReturnsToQuiz
              ? `<button class="setup-text-button" type="button" data-action="back-to-quiz">返回风格选择</button>`
              : this.required
                ? `<button class="setup-text-button" type="button" data-action="exit">先退出</button>`
                : `<button class="setup-text-button" type="button" data-action="cancel">暂不修改</button>`
          }
          <span class="setup-footer-note">第一次会发送一条极短的连接测试</span>
        </div>
      </footer>
    `;
    return this.shell({
      stepLabel: this.mode === 'initial' || isRedefine ? '01 / 02' : 'AI',
      kicker: isRedefine ? 'BEGIN AGAIN' : 'FIRST LIGHT',
      title: isRedefine ? '回到起点<br />重新认识一次' : '先给它一个<br />会思考的大脑',
      subtitle: isRedefine
        ? '可以换一个模型或 Key，再重新选择它的样子。'
        : '之后它会长成什么样，也会由你的模型一起参与决定。',
      body,
      footer,
      closable: !this.required,
    });
  }

  renderQuiz() {
    const questions = STYLE_QUESTIONS.map((question) => {
      const options = question.options
        .map((option) => {
          const selected = this.answers[question.id] === option.id;
          const swatches =
            question.id === 'mood'
              ? `<span class="mood-swatch" style="--swatch-a:${
                  MOOD_PALETTES[option.id]?.outfit || '#7C8967'
                };--swatch-b:${MOOD_PALETTES[option.id]?.accent || '#BF674B'};--swatch-c:${
                  MOOD_PALETTES[option.id]?.glow || '#E8C47E'
                }"></span>`
              : '';
          return `
            <button type="button" class="choice-card ${selected ? 'is-selected' : ''}" data-action="choice"
              data-question="${question.id}" data-option="${option.id}" aria-pressed="${selected}">
              ${swatches}
              <span class="choice-label">${esc(option.label)}</span>
              ${option.hint ? `<span class="choice-hint">${esc(option.hint)}</span>` : ''}
            </button>`;
        })
        .join('');
      return `
        <section class="style-question">
          <div class="style-question-head">
            <h2>${esc(question.title)}</h2>
            <span>${esc(question.hint)}</span>
          </div>
          <div class="choice-grid">${options}</div>
        </section>
      `;
    }).join('');

    const body = `
      <div class="setup-body">
        <div class="setup-note">
          <span class="setup-note-icon">✎</span>
          <p>写一句话，再挑几样。模型会把它们揉成一套只属于你的样子和语气。</p>
        </div>
        <label class="setup-field sentence-field">
          <span class="setup-label">用一句话说，你想在桌角遇见什么？</span>
          <textarea class="setup-textarea" id="style-sentence" rows="3" maxlength="180"
            placeholder="比如：像一杯放温的茶，安静地陪我加班。">${esc(this.answers.sentence)}</textarea>
          <span class="setup-help">可以写气味、光线、一种感觉，或者某个具体的东西。</span>
        </label>
        ${questions}
        <div class="setup-security">
          <span class="security-dot"></span>
          <span>这句话和上面的选择会发送给你配置的模型，用来生成它的名字、颜色与开场白。</span>
        </div>
      </div>
      <footer class="setup-footer setup-footer-sticky">
        ${
          this.styleError
            ? `<div class="setup-error setup-error-inline" role="alert"><strong>还不能开始</strong>${esc(
                this.styleError,
              )}</div>`
            : ''
        }
        <button class="setup-primary" type="button" data-action="generate">
          生成我的小人
        </button>
        ${
          this.allowSimple
            ? `<button class="setup-simple-link is-compact" type="button" data-action="simple-start">
                <span>先体验写好的初始版阿念</span>
                <em>不需要 AI，随时可以回来重新定义 →</em>
              </button>`
            : ''
        }
        <div class="setup-footer-row">
          <button class="setup-text-button" type="button" data-action="edit-ai">修改 AI 连接</button>
          ${
            this.required
              ? `<button class="setup-text-button" type="button" data-action="exit">先退出</button>`
              : `<button class="setup-text-button" type="button" data-action="cancel">取消</button>`
          }
          <span class="setup-footer-note">不满意可以再长一版</span>
        </div>
      </footer>
    `;
    return this.shell({
      stepLabel: '02 / 02',
      kicker: 'MAKE IT THEIRS',
      title: '让它长成<br />你喜欢的样子',
      subtitle: '一句话 + 几样东西。不是换皮肤，是长成只属于你的那一个。',
      body,
      footer: '',
      closable: !this.required,
    });
  }

  renderGenerating() {
    return this.shell({
      stepLabel: '02 / 02',
      kicker: 'A SMALL BECOMING',
      title: '正在长成<br />你的样子',
      subtitle: '这一步可能会花十几秒。不要关掉它。',
      body: `
        <div class="setup-body generating-body">
          <div class="generating-orb" aria-hidden="true"><span></span><i></i><i></i><i></i></div>
          <p class="generating-status">${GENERATING_LINES[0]}</p>
          <div class="generating-lines" aria-hidden="true"><span></span><span></span><span></span></div>
          <p class="generating-note">${esc(this.answers.sentence || '')}</p>
        </div>
      `,
      footer: `
        <footer class="setup-footer setup-footer-sticky">
          <button class="setup-text-button" type="button" data-action="cancel-generation">${
            this.required ? '先退出' : '先不换了'
          }</button>
        </footer>
      `,
    });
  }

  renderPreview() {
    const style = this.generatedStyle;
    if (!style) return this.renderQuiz();
    const moodLabel =
      STYLE_QUESTIONS[0].options.find((option) => option.id === style.mood)?.label || '桌角';
    const palette = style.palette || {};
    const swatches = ['outfit', 'hair', 'accent', 'glow', 'paper', 'books', 'leaf']
      .map(
        (key) =>
          `<span class="palette-swatch" style="--swatch:${esc(
            palette[key] || '#E8C47E',
          )}" title="${key}"></span>`,
      )
      .join('');
    const habit = style.habit || {};
    const intention = style.intention || {};
    const body = `
      <div class="setup-body preview-body">
        ${
          this.generationNote
            ? `<div class="setup-error is-soft" role="status"><strong>先把这版给你</strong>${esc(
                this.generationNote,
              )}</div>`
            : ''
        }
        <div class="style-preview-card">
          <div class="style-portrait-wrap">${portraitSvg(style)}</div>
          <div class="style-preview-info">
            <span class="preview-kicker">${esc(moodLabel)} · ${esc(
              FORM_LABELS[style.species] || '小人',
            )}</span>
            <label class="preview-name-field">
              <span class="sr-only">它的名字</span>
              <input class="preview-name-input" id="style-name" type="text" maxlength="8"
                value="${esc(style.name)}" aria-label="它的名字" />
            </label>
            <p class="preview-tagline">${esc(style.tagline || '')}</p>
            <div class="preview-tags">
              <span>${esc(VOICE_LABELS[style.voice] || '')}</span>
              <span>${esc(ACCESSORY_LABELS[style.accessory] || '')}</span>
              <span>${esc(HABITAT_LABELS[style.habitat] || '')}</span>
            </div>
            <div class="palette-row">${swatches}</div>
          </div>
        </div>

        <div class="preview-quote">
          <span class="preview-quote-mark">“</span>
          <p>${esc(style.sampleLine || style.greeting || '')}</p>
          <span class="preview-quote-owner">— ${esc(style.name)}</span>
        </div>

        <div class="preview-detail-grid">
          <div class="preview-detail">
            <span class="preview-detail-label">它的小习惯</span>
            <strong>${esc(habit.title || '给自己留一点时间')}</strong>
            <p>${esc(habit.ritual || '')} · ${esc(TIME_LABELS[habit.timeHint] || '每天')}</p>
          </div>
          <div class="preview-detail">
            <span class="preview-detail-label">它的小打算</span>
            <strong>${esc(intention.title || '给自己找一件小事')}</strong>
            <p>${esc(intention.motive || '')}</p>
          </div>
        </div>

        <div class="preview-assistant">
          <span class="preview-detail-label">它会搭把手</span>
          <strong>${esc(style.assistant?.duty || '守着你把答应自己的小事做完。')}</strong>
          <p>${esc(style.assistant?.offer || '')}</p>
        </div>

        <div class="preview-catchphrases">
          ${(style.catchphrases || [])
            .slice(0, 3)
            .map((line) => `<span>“${esc(line)}”</span>`)
            .join('')}
        </div>
        ${
          this.generatedUsage
            ? `<p class="preview-usage">这一顿吃了 <strong>${formatTokens(
                this.generatedUsage.total,
              )}</strong> 粒米（${formatTokens(this.generatedUsage.total)} tokens）</p>`
            : ''
        }
        <p class="preview-note">这不是皮肤。它的名字、颜色、耳朵、语气、习惯、小打算和搭把手的方式，都会一起留下来。</p>
      </div>
      <footer class="setup-footer setup-footer-sticky">
        <button class="setup-primary" type="button" data-action="accept">就是它了</button>
        <div class="setup-footer-row">
          <button class="setup-text-button" type="button" data-action="regenerate">再长一版</button>
          <button class="setup-text-button" type="button" data-action="edit-answers">改改答案</button>
          ${
            this.required
              ? ''
              : `<button class="setup-text-button" type="button" data-action="cancel">取消</button>`
          }
        </div>
      </footer>
    `;
    return this.shell({
      stepLabel: '02 / 02',
      kicker: 'THIS ONE IS YOURS',
      title: '它长成了<br />这个样子',
      subtitle: '如果对了，就让它留下来。之后也可以再换。',
      body,
      footer: '',
      closable: !this.required,
    });
  }

  onClick(event) {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    if (action === 'provider') {
      event.preventDefault();
      this.captureAIDraft();
      this.envId = null;
      this.providerId = target.dataset.provider;
      const provider = this.providerPreset(this.providerId);
      this.aiDraft.providerId = this.providerId;
      if (provider.id !== 'custom') {
        this.aiDraft.baseUrl = provider.baseUrl || '';
        this.aiDraft.model = provider.model || provider.models?.[0] || '';
      }
      this._resetFetchedModels();
      this.aiError = '';
      this._syncAIForm();
      return;
    }
    if (action === 'env') {
      event.preventDefault();
      this.captureAIDraft();
      const profile = this.envProfiles.find((item) => item.id === target.dataset.env);
      if (!profile) return;
      this.envId = profile.id;
      this.providerId = profile.providerId;
      this.aiDraft.providerId = profile.providerId;
      this.aiDraft.baseUrl = profile.baseUrl;
      this.aiDraft.model = profile.model;
      this._resetFetchedModels();
      this.aiError = '';
      this._syncAIForm();
      return;
    }
    if (action === 'manual-key') {
      event.preventDefault();
      this.captureAIDraft();
      this.envId = null;
      this.aiError = '';
      this._syncAIForm();
      window.setTimeout(() => {
        this.container.querySelector('[name="apiKey"]')?.focus();
      }, 50);
      return;
    }
    if (action === 'model') {
      event.preventDefault();
      this.captureAIDraft();
      this.aiDraft.model = target.dataset.model || '';
      this.aiError = '';
      this._syncAIForm();
      return;
    }
    if (action === 'fetch-models') {
      event.preventDefault();
      this.fetchModels();
      return;
    }
    if (action === 'custom-model') {
      event.preventDefault();
      this.container.querySelector('[name="model"]')?.focus();
      return;
    }
    if (action === 'toggle-key') {
      event.preventDefault();
      this.captureAIDraft();
      this.showKey = !this.showKey;
      this._syncAIForm({ updateValues: false });
      return;
    }
    if (action === 'choice') {
      event.preventDefault();
      this.answers[target.dataset.question] = target.dataset.option;
      const group = target.closest('.style-question');
      group?.querySelectorAll('[data-action="choice"]').forEach((button) => {
        const selected = button === target;
        button.classList.toggle('is-selected', selected);
        button.setAttribute('aria-pressed', String(selected));
      });
      return;
    }
    if (action === 'generate') {
      event.preventDefault();
      this.startGeneration(false);
      return;
    }
    if (action === 'regenerate') {
      event.preventDefault();
      this.startGeneration(true);
      return;
    }
    if (action === 'edit-answers') {
      event.preventDefault();
      this.step = 'quiz';
      this.render();
      return;
    }
    if (action === 'edit-ai' || action === 'back-to-ai') {
      event.preventDefault();
      this.aiReturnsToQuiz = this.step === 'quiz';
      this.step = 'ai';
      this.aiError = '';
      this.render();
      return;
    }
    if (action === 'back-to-quiz') {
      event.preventDefault();
      this.aiReturnsToQuiz = false;
      this.step = 'quiz';
      this.render();
      return;
    }
    if (action === 'accept') {
      event.preventDefault();
      this.acceptStyle();
      return;
    }
    if (action === 'simple-start') {
      event.preventDefault();
      this.destroy();
      this.onSimpleStart?.();
      return;
    }
    if (action === 'cancel-generation') {
      event.preventDefault();
      this.close();
      return;
    }
    if (action === 'exit') {
      event.preventDefault();
      this.close();
      return;
    }
    if (action === 'cancel') {
      event.preventDefault();
      this.close();
      return;
    }
  }

  onInput(event) {
    const target = event.target;
    if (target.matches('.setup-input')) {
      this.captureAIDraft();
      if (this.aiError) this._clearAIError();
      if (target.name === 'baseUrl' && this.providerId !== 'custom') {
        const preset = this.providerPreset(this.providerId);
        if (this.aiDraft.baseUrl !== preset.baseUrl) {
          this.providerId = 'custom';
          this.aiDraft.providerId = 'custom';
          this.container.querySelectorAll('.provider-chip').forEach((button) => {
            const selected = button.dataset.provider === 'custom';
            button.classList.toggle('is-selected', selected);
            button.setAttribute('aria-pressed', String(selected));
          });
        }
      }
      if (target.name === 'baseUrl' && this.fetchedModels.length) {
        this._resetFetchedModels();
      }
      if (target.name === 'model') {
        this.container.querySelectorAll('.model-chip[data-model]').forEach((button) => {
          const selected = button.dataset.model === this.aiDraft.model;
          button.classList.toggle('is-selected', selected);
          button.setAttribute('aria-pressed', String(selected));
        });
      }
    }
    if (target.id === 'style-sentence') {
      this.answers.sentence = String(target.value || '').slice(0, 180);
      if (this.styleError) {
        this.styleError = '';
        this.container.querySelector('.setup-footer .setup-error')?.remove();
      }
    }
  }

  onKeyDown(event) {
    if (event.key === 'Escape' && !this.required) {
      event.preventDefault();
      this.close();
    }
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && this.step === 'quiz') {
      event.preventDefault();
      this.startGeneration(false);
    }
  }

  captureAIDraft() {
    const form = this.container.querySelector('[data-ai-form]');
    if (!form) return;
    this.aiDraft = {
      providerId: this.providerId,
      baseUrl: form.querySelector('[name="baseUrl"]')?.value.trim() || '',
      model: form.querySelector('[name="model"]')?.value.trim() || '',
      apiKey: form.querySelector('[name="apiKey"]')?.value || '',
    };
  }

  _showAIError(message) {
    this.aiError = String(message || '连接失败。');
    const footer = this.container.querySelector('.setup-footer');
    if (!footer) {
      this.render();
      return;
    }
    let box = footer.querySelector('.setup-error');
    if (!box) {
      box = document.createElement('div');
      box.className = 'setup-error setup-error-inline';
      box.setAttribute('role', 'alert');
      const primary = footer.querySelector('.setup-primary');
      if (primary) primary.before(box);
      else footer.prepend(box);
    }
    box.innerHTML = `<strong>没有连上</strong>${esc(this.aiError)}`;
  }

  _clearAIError() {
    this.aiError = '';
    this.container.querySelector('.setup-footer .setup-error')?.remove();
  }

  _setAIBusy(busy) {
    this.busy = Boolean(busy);
    const primary = this.container.querySelector('.setup-footer .setup-primary');
    if (primary) {
      primary.disabled = this.busy;
      primary.innerHTML = this.busy
        ? '<span class="setup-spinner"></span>正在验证连接…'
        : '连接并继续';
    }
    const simple = this.container.querySelector('.setup-footer .setup-simple-link');
    if (simple) simple.hidden = this.busy;
  }

  async onSubmit(event) {
    const form = event.target.closest('[data-ai-form]');
    if (!form) return;
    event.preventDefault();
    if (this.busy) return;
    this.captureAIDraft();
    if (!this.aiDraft.baseUrl || !this.aiDraft.model) {
      this._showAIError('Base URL 和模型名都要填。');
      return;
    }
    if (!this.aiDraft.apiKey && !this.config?.hasKey && !this.envId) {
      this._showAIError('请填写 API Key，或者选择一个检测到的环境变量。');
      return;
    }
    this._clearAIError();
    this._setAIBusy(true);
    try {
      const result = await this.api.configureAI({
        providerId: this.providerId,
        baseUrl: this.aiDraft.baseUrl,
        model: this.aiDraft.model,
        apiKey: this.aiDraft.apiKey,
        envId: this.envId || '',
      });
      if (this.destroyed) return;
      if (!result?.ok) {
        this._setAIBusy(false);
        this._showAIError(result?.error || '连接失败。');
        return;
      }
      this.config = result.config;
      this.envProfiles = Array.isArray(result.config?.envProfiles)
        ? result.config.envProfiles
        : this.envProfiles;
      this.envId =
        result.config?.source === 'env'
          ? this.envProfiles.find((profile) => profile.envVar === result.config.envVar)?.id || ''
          : null;
      this.aiDraft.apiKey = '';
      this.aiError = '';
      this._setAIBusy(false);
      this.onAIConfigured?.(result.config);
      if (result.usage) this.onTokenUsage?.({ usage: result.usage, kind: 'config-test' });
      if (this.mode === 'ai') {
        this.onComplete?.({
          mode: 'ai',
          aiConfig: result.config,
        });
        this.destroy();
        return;
      }
      this.step = 'quiz';
      this.render();
    } catch (error) {
      this._setAIBusy(false);
      this._showAIError(error?.message || '连接失败。');
    }
  }

  async startGeneration(isRegenerate = false) {
    const sentence = this.answers.sentence.trim();
    if (sentence.length < 4) {
      this.styleError = '再写长一点点吧，至少四个字。';
      this.render();
      return;
    }
    try {
      this.captureAIDraft();
    } catch {
      // no-op
    }
    if (!this.config?.configured) {
      this.aiError = '还没有可用的 AI 连接。';
      this.step = 'ai';
      this.render();
      return;
    }
    this.styleError = '';
    if (isRegenerate) this.variant += 1;
    this.step = 'generating';
    this.render();
    this.startStatusRotation();
    const result = await generateStyle({
      answers: this.answers,
      variant: this.variant,
      callAI: async (payload) => {
        if (!this.api?.aiComplete) throw new Error('AI 通道不可用。');
        return this.api.aiComplete(payload);
      },
    });
    if (result.usage) this.onTokenUsage?.({ usage: result.usage, kind: 'style' });
    if (this.destroyed) return;
    this.stopStatusTimer();
    this.generatedStyle = result.style;
    this.generatedUsage = result.usage || null;
    this.generationNote =
      result.source === 'local'
        ? `模型这次没接上：${String(result.error || '').replace(/[。！？!?]+$/g, '')}。先用一套本地风格给你，可以再试试。`
        : '';
    this.step = 'preview';
    this.render();
  }

  startStatusRotation() {
    this.stopStatusTimer();
    this._statusIndex = 0;
    this._statusTimer = window.setInterval(() => {
      this._statusIndex = (this._statusIndex + 1) % GENERATING_LINES.length;
      const status = this.container.querySelector('.generating-status');
      if (status) status.textContent = GENERATING_LINES[this._statusIndex];
    }, 1600);
  }

  stopStatusTimer() {
    if (this._statusTimer) {
      window.clearInterval(this._statusTimer);
      this._statusTimer = null;
    }
  }

  acceptStyle() {
    if (!this.generatedStyle) return;
    const input = this.container.querySelector('#style-name');
    const name = safeName(input?.value, this.generatedStyle.name || '阿念');
    const style = {
      ...this.generatedStyle,
      name,
      quiz: { ...this.answers },
    };
    this.onComplete?.({
      mode: this.mode,
      style,
      answers: { ...this.answers },
    });
    this.destroy();
  }
}
