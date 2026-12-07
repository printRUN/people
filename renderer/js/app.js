import { Mind } from './mind.js';
import { UI } from './ui.js';
import { Soundscape } from './sound.js';
import { loadState, saveState, clearState } from './store.js';
import { createDemoState } from './demo-state.js';
import { ONBOARDING, QUIET_LINES } from './content.js';
import { SetupWizard } from './setup.js';
import { DEFAULT_STYLE, inferStyleLocally, normalizeStyle } from './style-lab.js';
import { applyStyleToUI } from './style-visuals.js';
import { selectIdleAction } from './idle-actions.js';

const params = new URLSearchParams(window.location.search);
const staticMode = params.get('static') === '1';
const demoMode = params.get('demo') === '1';
const shotMode = params.get('shot') || 'scene';

const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));
const randomBetween = (min, max) => min + Math.random() * (max - min);

const nativeApi = window.petAPI;
const api = nativeApi || {
  isElectron: false,
  setIgnoreMouse: () => {},
  setSetupMode: () => {},
  setOverlayMode: () => {},
  setPetScale: () => {},
  dragStart: () => {},
  dragMove: () => {},
  dragEnd: () => {},
  showContextMenu: () => {},
  setAlwaysOnTop: async (value) => value,
  getLoginStatus: async () => ({ available: false, value: false }),
  setLogin: async () => ({ ok: false, reason: 'browser' }),
  getIdleSeconds: async () => 0,
  hide: () => {},
  quit: () => window.close(),
  onCommand: () => () => {},
  openExternal: () => {},
  setPetName: () => {},
  focusWindow: () => {},
  getAIConfig: async () => ({ configured: false }),
  configureAI: async () => ({ ok: false, error: 'Not available in a browser.' }),
  testAIConnection: async () => ({ ok: false, error: 'Not available in a browser.' }),
  listAIModels: async () => ({ ok: false, error: 'Not available in a browser.' }),
  aiComplete: async () => ({ ok: false, error: 'Not available in a browser.' }),
  clearAIConfig: async () => ({ ok: true }),
};

class PetApp {
  constructor() {
    this.api = api;
    this.staticMode = staticMode;
    this.demoMode = demoMode;
    this.shotMode = shotMode;
    this.sound = new Soundscape(true);
    this.mind = null;
    this.ui = null;
    this.snapshot = null;
    this.aiConfig = null;
    this.setupWizard = null;
    this.setupActive = false;
    this.style = null;
    this.normalSessionStarted = false;
    this._setupResume = null;

    this.overlayOpen = false;
    this.quickChatOpen = false;
    this.windowVisible = true;
    this.onboardingActive = false;
    this.onboardingBusy = false;
    this.responding = false;
    this.chatBusy = false;
    this.isInteractive = false;
    this.idleSeconds = 0;
    this.idleWasAway = false;
    this.nearGraceUntil = 0;
    this.recheckTimer = null;
    this.startupProtectUntil = 0;
    this.expressionHoldUntil = 0;
    this.expressionTimer = null;
    this.quietActive = false;
    this.quietTimer = null;
    this.quietEndsAt = 0;
    this.lastTeaAt = 0;
    this.teaTimer = null;
    this.lastPointer = { x: -1, y: -1 };
    this.drag = null;
    this.dragging = false;
    this.schedulerTimer = null;
    this.idleActionTimer = null;
    this.nextIdleActionAt = 0;
    this.recentIdleActions = [];
    this.idleSteamUntil = 0;
    this.idlePollTimer = null;
    this.gazeTimer = null;
    this.heartbeatTimer = null;
    this.saveTimer = null;
    this.resetArmedUntil = 0;

    this._moveRaf = null;
    this._saveInFlight = false;
    this._deferredHabitId = null;

    this._boundPointerMove = (event) => this.onPointerMove(event);
    this._boundMouseLeave = () => this.onMouseLeave();
    this._boundKeyDown = (event) => this.onKeyDown(event);
    this._boundBeforeUnload = () => this.flushSave();
    this._boundVisibility = () => {
      if (document.visibilityState === 'hidden') this.flushSave();
    };
  }

  async boot() {
    if (this.staticMode) {
      document.body.classList.add('preview-bg');
    }

    const now = new Date();
    let rawState = null;
    if (this.demoMode) {
      rawState = createDemoState(now);
      this.demo = true;
    } else {
      rawState = await loadState();
      this.demo = false;
      this.isFirstLaunch = !rawState;
    }

    this.mind = new Mind(rawState, now);
    this.sound.setEnabled(Boolean(this.mind.state.settings.sound));

    let login = { available: false, value: false };
    try {
      login = (await this.api.getLoginStatus()) || login;
    } catch {
      // Browsers and dev mode simply don't have this switch.
    }
    this.loginAvailable = Boolean(login.available);

    this.ui = new UI({
      onEvent: (event) => this.handleUiEvent(event),
      staticMode: this.staticMode,
      loginAvailable: this.loginAvailable,
    });

    this.bindMindEvents();
    this.bindGlobalEvents();
    this.bindCharacterDrag();
    this.bindContextMenu();

    this.refreshSnapshot();
    this.applyBaseSettings();
    this.updateQuestionPetal();
    this.ui.setTimeOfDay(now);

    if (this.staticMode) {
      this.ensureDemoStyle();
      this.applyCurrentStyle();
      this.ui.setAIInfo({
        configured: true,
        providerId: 'deepseek',
        baseUrl: 'https://api.deepseek.com/v1',
        model: 'deepseek-chat',
        hasKey: true,
        keyHint: '••••••8f2a',
        encryption: 'os',
      });
      this.renderStaticShot();
      return;
    }

    this.setupInteractivity();
    this.attachCommandChannel();
    this.startHeartbeat();
    this.pollIdle();
    this.startGazeLoop();

    if (this.demoMode) {
      this.ensureDemoStyle();
      this.applyCurrentStyle();
      this.ui.setAIInfo({
        configured: true,
        providerId: 'deepseek',
        baseUrl: 'https://api.deepseek.com/v1',
        model: 'deepseek-chat',
        hasKey: true,
        keyHint: '••••••8f2a',
        encryption: 'os',
      });
      this.startNormalSession();
    } else {
      this.aiConfig = await this.fetchAIConfig();
      if (this.mind.state.flags.simpleMode) {
        this.ensureSimpleStyle();
        this.applyCurrentStyle();
        this.beginExperience();
      } else {
        const hasStyle = Boolean(this.mind.state.style);
        if (!this.aiConfig?.configured && !hasStyle) {
          this.openSetupWizard({ mode: 'initial', required: true, allowSimple: true });
        } else if (!this.aiConfig?.configured && hasStyle) {
          this.openSetupWizard({ mode: 'ai', required: true });
        } else if (!hasStyle) {
          this.openSetupWizard({ mode: 'style', required: true, allowSimple: true });
        } else {
          this.applyCurrentStyle();
          this.beginExperience();
        }
      }
    }

    window.addEventListener('beforeunload', this._boundBeforeUnload);
    document.addEventListener('visibilitychange', this._boundVisibility);
  }

  ensureDemoStyle() {
    if (!this.mind.state.style) {
      this.mind.state.style = JSON.parse(JSON.stringify(DEFAULT_STYLE));
    }
    if (!this.mind.state.petName) {
      this.mind.state.petName = this.mind.state.style.name || '阿念';
    }
  }

  ensureSimpleStyle() {
    if (!this.mind.state.style) {
      this.mind.state.style = normalizeStyle(DEFAULT_STYLE, DEFAULT_STYLE.quiz);
    }
    if (!this.mind.state.petName) {
      this.mind.state.petName = this.mind.state.style.name || '阿念';
    }
  }

  applyCurrentStyle() {
    const storedStyle = this.mind.state.style;
    const style = storedStyle
      ? normalizeStyle(storedStyle, storedStyle.quiz || storedStyle)
      : DEFAULT_STYLE;
    this.mind.state.style = style;
    this.style = style;
    if (!this.mind.state.petName) this.mind.state.petName = style.name || '阿念';
    if (this.ui) {
      applyStyleToUI(this.ui.app, style);
      this.ui.setPetName(this.mind.state.petName);
    }
    try {
      this.api.setPetName?.(this.mind.state.petName);
    } catch {
      // ignore
    }
  }

  async fetchAIConfig() {
    try {
      const config = await this.api.getAIConfig();
      this.aiConfig = config || { configured: false };
    } catch {
      this.aiConfig = { configured: false };
    }
    this.ui?.setAIInfo(this.aiConfig);
    return this.aiConfig;
  }

  beginExperience() {
    if (!this.mind) return;
    if (!this.mind.state.flags.onboarded) {
      window.setTimeout(() => {
        if (!this.setupActive) this.startStyledOnboarding();
      }, 620);
    } else {
      this.startNormalSession();
    }
  }

  openSetupWizard({ mode = 'initial', required = false, allowSimple = false } = {}) {
    if (this.staticMode) return;
    if (!this.ui) return;
    this.setupActive = true;
    this.ui.app.classList.add('setup-active');
    this.ui.hideBubble();
    this.ui.setNear(false);
    this.api.setSetupMode?.(true);
    this.setWindowInteractive(true);
    try {
      this.api.focusWindow?.();
    } catch {
      // ignore
    }
    this.setupWizard?.destroy();
    this.setupWizard = new SetupWizard({
      container: document.getElementById('setup-root'),
      api: this.api,
      config: this.aiConfig,
      existingStyle: this.mind.state.style,
      mode,
      required,
      allowSimple,
      onSimpleStart: () => this.startSimpleMode(),
      onAIConfigured: (config) => {
        this.aiConfig = config;
        this.ui.setAIInfo(config);
      },
      onTokenUsage: (payload) => this.recordAIUsage(payload?.usage, payload?.kind),
      onComplete: (result) => this.handleSetupComplete(result),
      onCancel: () => this.handleSetupCancel(),
      onExit: () => this.api.quit(),
    });
  }

  startSimpleMode() {
    this.setupWizard = null;
    this.setupActive = false;
    this.ui.app.classList.remove('setup-active');
    this.api.setSetupMode?.(false);
    this.mind.state.style = normalizeStyle(DEFAULT_STYLE, DEFAULT_STYLE.quiz);
    this.mind.state.petName = '阿念';
    this.mind.state.flags.simpleMode = true;
    this.applyCurrentStyle();
    this.refreshSnapshot();
    this.setWindowInteractive(false);
    this.scheduleSave(0);
    this.sound.play('warm');
    this.ui.showToast('简易版体验：用的是写好的初始阿念。想换成你的，去小本子 → AI 连接。', {
      duration: 6000,
    });
    if (!this.mind.state.flags.onboarded) {
      window.setTimeout(() => this.startStyledOnboarding(), 450);
    } else if (!this.normalSessionStarted) {
      this.startNormalSession();
    } else {
      this.ui.showBubble({
        text: '我回到最初的样子了。\n还是那个阿念。',
        autoHideMs: 8000,
        source: 'simple',
      });
    }
  }

  handleSetupComplete(result) {
    if (!result) return;
    if (result.mode === 'ai' || (!result.style && result.aiConfig)) {
      this.aiConfig = result.aiConfig || this.aiConfig;
      this.ui.setAIInfo(this.aiConfig);
      const returnToNotebook = this._returnToNotebook;
      this._returnToNotebook = false;
      this.leaveSetupMode();
      if (!this.normalSessionStarted && !this.onboardingActive) {
        if (this.mind.state.style) this.beginExperience();
        else this.openSetupWizard({ mode: 'style', required: true });
      } else {
        this.ui.showToast('AI 连接已经更新。');
        if (returnToNotebook) {
          window.setTimeout(() => this.openMind('notebook'), 250);
        }
      }
      return;
    }

    const style = result.style;
    if (!style) return;
    this._returnToNotebook = false;
    const wasOnboarded = Boolean(this.mind.state.flags.onboarded);
    const wasSimple = Boolean(this.mind.state.flags.simpleMode);
    const fresh = !wasOnboarded || wasSimple;
    this.mind.applyStyle(style, { fresh });
    this.mind.state.flags.simpleMode = false;
    this.applyCurrentStyle();
    this.refreshSnapshot();
    this.ui.setAIInfo(this.aiConfig);
    this.leaveSetupMode();
    this.scheduleSave(0);

    if (!wasOnboarded) {
      window.setTimeout(() => this.startStyledOnboarding(), 450);
    } else if (!this.normalSessionStarted) {
      this.startNormalSession();
    } else {
      this.ui.showToast(`它换了个样子。现在叫${this.mind.state.petName}。`, { duration: 4500 });
      this.setTemporaryExpression('shy', 4500);
      this.ui.showBubble({
        text: '我换了个样子。\n你还认得出我吗？',
        autoHideMs: 9000,
        source: 'restyle',
        emotion: 'shy',
      });
    }
  }

  handleSetupCancel() {
    const returnToNotebook = this._returnToNotebook;
    this._returnToNotebook = false;
    this.leaveSetupMode();
    if (returnToNotebook) {
      this.openMind('notebook');
    }
  }

  leaveSetupMode() {
    this.setupActive = false;
    this.setupWizard?.destroy();
    this.setupWizard = null;
    this.ui.app.classList.remove('setup-active');
    this.api.setSetupMode?.(false);
    this.setWindowInteractive(false);
    this.refreshSnapshot();
  }

  async openSettingsSetup(mode) {
    if (this.setupActive) return;
    this._returnToNotebook = true;
    if (this.ui.isOverlayOpen) {
      this.ui.closeOverlay();
      await wait(260);
    }
    await this.fetchAIConfig();
    this.openSetupWizard({ mode, required: false });
  }

  handlePanelAction(action, id) {
    if (action === 'edit-ai') {
      this.openSettingsSetup('ai');
      return;
    }
    if (action === 'restyle') {
      this.openSettingsSetup('style');
      return;
    }
    if (action === 'redefine') {
      this.openSettingsSetup('redefine');
      return;
    }
    if (action === 'routine-done') {
      this.completeUserRoutine(id);
      return;
    }
    if (action === 'routine-remove') {
      this.removeUserRoutine(id);
      return;
    }
    if (action === 'quit') {
      this.flushSave();
      this.api.quit();
    }
  }

  recordAIUsage(usage, kind) {
    if (!this.mind) return;
    const recorded = this.mind.recordAIUsage(usage, kind, new Date());
    if (!recorded) return;
    this.refreshSnapshot();
    this.scheduleSave(0);
  }

  /* ── boot helpers ──────────────────────────────────────── */

  setupInteractivity() {
    this.api.setIgnoreMouse(true);
    this.ui.setNear(false);
  }

  startHeartbeat() {
    if (this.staticMode || this.heartbeatTimer) return;
    this.heartbeatTimer = window.setInterval(() => {
      if (!this.demo) this.scheduleSave(0);
    }, 30000);
  }

  async pollIdle() {
    if (this.idlePollTimer) return;
    const read = async () => {
      try {
        const value = await this.api.getIdleSeconds();
        const next = Number(value) || 0;
        const previous = this.idleSeconds;
        this.idleSeconds = next;
        if (next >= 600) this.idleWasAway = true;
        if (this.idleWasAway && next < 25 && previous >= 25) {
          this.idleWasAway = false;
          this.onReturnFromAway();
        }
      } catch {
        this.idleSeconds = 0;
      }
    };
    await read();
    this.idlePollTimer = window.setInterval(read, 15000);
  }

  startGazeLoop() {
    if (this.gazeTimer) return;
    this.gazeTimer = window.setInterval(() => {
      if (this.staticMode || this.overlayOpen || this.idleSeconds > 600) return;
      if (Date.now() - (this.lastGazeMoveAt || 0) < 7000) return;
      if (Math.random() < 0.65) {
        this.ui.character.setGaze(randomBetween(-2, 2), randomBetween(-1.4, 1.4));
        window.setTimeout(() => {
          if (!this.overlayOpen) this.ui.lookCenter();
        }, 1700);
      }
    }, 7600);
  }

  attachCommandChannel() {
    this.api.onCommand?.((command) => this.handleCommand(command));
  }

  applyBaseSettings() {
    const settings = this.mind.state.settings;
    this.sound.setEnabled(Boolean(settings.sound));
    try {
      const result = this.api.setAlwaysOnTop?.(Boolean(settings.alwaysOnTop));
      if (result && typeof result.catch === 'function') result.catch(() => {});
    } catch {
      // ignore
    }
    try {
      this.api.setPetScale?.(settings.petScale || 1);
    } catch {
      // ignore
    }
    try {
      this.api.setOverlayMode?.(false);
    } catch {
      // ignore
    }
  }

  refreshSnapshot() {
    if (!this.mind) return null;
    this.snapshot = this.mind.getSnapshot(new Date());
    this.ui?.updateCharacterFromSnapshot(this.snapshot);
    this.updateQuestionPetal();
    return this.snapshot;
  }

  updateQuestionPetal() {
    if (!this.mind || !this.ui) return;
    const active = this.mind.getActiveQuestion();
    this.ui.mindPetal.classList.toggle('has-question', Boolean(active));
  }

  /* ── mind events ───────────────────────────────────────── */

  bindMindEvents() {
    this.mind.onEvent((event) => this.handleMindEvent(event));
  }

  handleMindEvent(event) {
    switch (event.type) {
      case 'changed':
        this.refreshSnapshot();
        this.schedulePanelRefresh();
        this.scheduleSave();
        break;
      case 'speech':
        this.onAutonomousSpeech(event);
        break;
      case 'question':
        this.refreshSnapshot();
        this.onQuestionEvent(event);
        this.scheduleSave();
        break;
      case 'habit':
        this.refreshSnapshot();
        this.onHabitEvent(event);
        this.scheduleSave();
        break;
      case 'celebrate':
        this.onCelebration(event);
        break;
      case 'intention-complete':
        this.onAutonomousSpeech(event);
        break;
      default:
        break;
    }
  }

  canSpeakAutonomously() {
    return (
      !this.staticMode &&
      !this.setupActive &&
      this.windowVisible &&
      !this.onboardingActive &&
      !this.overlayOpen &&
      !this.quietActive &&
      !this.responding &&
      !this.ui.isBubbleBusy()
    );
  }

  onAutonomousSpeech(event) {
    if (!this.mind.state.flags.onboarded) return;
    if (!this.canSpeakAutonomously() || Date.now() < this.startupProtectUntil) {
      if (event.source === 'intention') {
        this._deferredHabitId = this._deferredHabitId || null;
      }
      return;
    }
    const isThought = event.kind === 'thought' || event.source === 'thought';
    this.setTemporaryExpression(event.emotion || 'soft', 3600);
    if (event.gesture && event.gesture !== 'idle') {
      this.ui.setGesture(event.gesture, 1000);
    }
    this.ui.showBubble({
      text: event.text,
      aside: event.aside,
      kind: isThought ? 'thought' : 'speech',
      tag: isThought ? '心里的声音' : event.source === 'intention' ? '它的一个小打算' : '',
      chips: event.chips || [],
      autoHideMs: isThought ? 10000 : 14000,
      source: event.source || 'autonomous',
      emotion: event.emotion,
    });
  }

  onQuestionEvent(event) {
    if (!this.mind.state.flags.onboarded) return;
    if (this.onboardingActive) return;
    this.updateQuestionPetal();
    if (this.ui.isOverlayOpen) {
      this.ui.showPanelToast('它刚刚想到了一个问题，等你闲下来的时候可以看看。');
      return;
    }
    if (this.quietActive) return;
    this.showQuestion(event.question);
  }

  onHabitEvent(event) {
    if (!this.mind.state.flags.onboarded || this.onboardingActive) return;
    if (this.ui.isOverlayOpen) {
      this._deferredHabitId = event.habit?.id || null;
      return;
    }
    if (this.quietActive || this.responding) return;
    this.setTemporaryExpression(event.emotion || 'curious', 4200);
    this.ui.setGesture(event.gesture || 'tilt', 1000);
    this.ui.spawnParticles('motes', 5);
    this.ui.showBubble({
      text: event.text,
      tag: '到点了',
      chips: event.chips || [],
      autoHideMs: 22000,
      source: 'habit',
      emotion: event.emotion || 'curious',
    });
  }

  onCelebration(event) {
    const intention = event.intention;
    this.refreshSnapshot();
    if (intention?.key === 'crane') this.ui.setCrane(true);
    this.setTemporaryExpression('happy', 4400);
    this.ui.spawnParticles('sparkles', 12);
    this.sound.play('complete');
    if (intention) {
      this.ui.showToast(
        `「${intention.title}」完成了。${String(intention.completionLine || '').slice(0, 34)}`,
        { duration: 4800 },
      );
    }
    this.schedulePanelRefresh();
    this.scheduleSave(0);
  }

  showQuestion(question) {
    if (!question) return;
    this.updateQuestionPetal();
    this.setTemporaryExpression('curious', 5200);
    this.ui.setGesture('tilt', 1100);
    this.ui.showBubble({
      text: question.text,
      tag: '它想问你',
      chips: [
        { label: '回答它', action: 'answer-inline', primary: true },
        { label: '先收着', action: 'shelve-question' },
      ],
      autoHideMs: 24000,
      source: 'question',
      emotion: 'curious',
    });
  }

  /* ── scheduler ─────────────────────────────────────────── */

  startNormalSession() {
    if (this.staticMode || this.setupActive || this.normalSessionStarted) return;
    this.normalSessionStarted = true;
    this.startScheduler();
    this.runStartupMoment();
  }

  startScheduler() {
    if (this.schedulerTimer || this.staticMode) return;
    this.startupProtectUntil = Date.now() + 2500;
    this.schedulerTimer = window.setInterval(() => this.tick(), 1000);
    this.startIdleActions();
  }

  startIdleActions() {
    if (this.staticMode || this.idleActionTimer) return;
    this.nextIdleActionAt = Date.now() + randomBetween(7000, 12000);
    this.idleActionTimer = window.setInterval(() => this.maybeIdleAction(), 2600);
  }

  maybeIdleAction() {
    if (!this.mind || this.staticMode) return;
    const now = Date.now();
    if (now < this.nextIdleActionAt) return;
    if (
      this.onboardingActive ||
      this.setupActive ||
      this.overlayOpen ||
      this.quickChatOpen ||
      this.quietActive ||
      this.dragging ||
      this.responding ||
      this.chatBusy ||
      !this.windowVisible ||
      this.ui?.isBubbleBusy() ||
      this.expressionHoldUntil > now ||
      this.idleSeconds > 300
    ) {
      return;
    }
    const action = selectIdleAction({
      hour: new Date().getHours(),
      energy: this.mind.state.needs?.energy,
      species: this.mind.state.style?.species || 'human',
      recent: this.recentIdleActions,
    });
    this.playIdleAction(action);
    this.nextIdleActionAt = now + randomBetween(9000, 18000);
  }

  playIdleAction(action) {
    if (!action || this.staticMode) return;
    const duration = Math.max(900, Number(action.duration) || 1800);
    this.recentIdleActions.push(action.id);
    this.recentIdleActions = this.recentIdleActions.slice(-6);
    this.lastIdleActionAt = Date.now();
    this.setTemporaryExpression(action.expression || 'soft', duration + 500);
    this.ui.setGesture(action.id, duration);
    if (action.gaze) {
      this.lastGazeMoveAt = Date.now() + duration + 1500;
      this.ui.character.setGaze(action.gaze.x, action.gaze.y);
      window.setTimeout(() => {
        if (!this.overlayOpen && !this.dragging) this.ui.lookCenter();
      }, duration + 120);
    }
    if (action.steam) {
      this.idleSteamUntil = Date.now() + duration + 1200;
      this.ui.setSteam(true);
    }
    if (action.particles) {
      this.ui.spawnParticles(action.particles, action.particleCount || 4);
    }
    if (action.nudge) this.ui.character.nudge();
    if (
      action.line &&
      action.sayChance &&
      Math.random() < action.sayChance &&
      this.mind.state.settings.thoughtsAloud &&
      !this.ui.isBubbleBusy()
    ) {
      this.ui.showBubble({
        text: action.line,
        autoHideMs: 4800,
        source: 'idle-action',
        emotion: action.expression || 'soft',
      });
    }
  }

  tick() {
    if (!this.mind || this.staticMode || this.onboardingActive || this.setupActive) return;
    const now = new Date();
    this.ui.setTimeOfDay(now);
    const bubbleBusy = this.ui.isBubbleBusy() || Date.now() < this.startupProtectUntil;
    const quietUntil = Number(this.mind.state.settings.quietUntil) || 0;
    const context = {
      overlayOpen: this.overlayOpen,
      quiet: this.quietActive || quietUntil > now.getTime(),
      bubbleBusy,
      typing: this.responding || this.chatBusy,
      userPresent: this.windowVisible && this.idleSeconds < 300,
    };
    try {
      this.mind.tick(now, context);
    } catch (error) {
      console.error('[app] tick failed', error);
    }
    if (!this.expressionHoldUntil || Date.now() > this.expressionHoldUntil) {
      this.applyIdleExpression();
    }
    this.updateTeaSteam();
    if (this.idleSeconds > 900 && !this.quietActive && !this.overlayOpen) {
      this.ui.setExpression('sleepy');
    }
  }

  applyIdleExpression() {
    if (this.staticMode || this.ui.isOverlayOpen) return;
    if (this.quietActive) {
      this.ui.setExpression('soft');
      return;
    }
    const hour = new Date().getHours();
    const needs = this.mind.state.needs;
    if (needs.energy < 27 || hour >= 23 || hour < 5) {
      this.ui.setExpression('sleepy');
    } else {
      this.ui.setExpression('soft');
    }
  }

  setTemporaryExpression(expression, duration = 4200) {
    if (!this.ui) return;
    if (this.expressionTimer) window.clearTimeout(this.expressionTimer);
    this.expressionHoldUntil = Date.now() + duration;
    this.ui.setExpression(expression);
    this.expressionTimer = window.setTimeout(() => {
      this.expressionHoldUntil = 0;
      this.applyIdleExpression();
    }, duration);
  }

  updateTeaSteam() {
    if (!this.ui) return;
    if (
      (this.lastTeaAt && Date.now() - this.lastTeaAt < 180000) ||
      (this.idleSteamUntil && Date.now() < this.idleSteamUntil)
    ) {
      this.ui.setSteam(true);
    } else {
      this.ui.setSteam(false);
    }
  }

  async runStartupMoment() {
    if (this.staticMode) return;
    await wait(750);
    if (this.ui.isOverlayOpen) return;
    const catchup = this.mind.consumeCatchup();
    if (catchup) {
      this.setTemporaryExpression(catchup.emotion || 'soft', 4800);
      this.ui.showBubble({
        text: catchup.text,
        tag: '你不在的时候',
        chips: [
          { label: '我回来了', action: 'send', value: '我回来了' },
          { label: '看看你的心事', action: 'open-mind' },
        ],
        autoHideMs: 22000,
        source: 'catchup',
        emotion: catchup.emotion || 'soft',
      });
      if (this.mind.state.stats.chats === 0) {
        this.ui.showDockTemporarily(5500);
      }
      this.scheduleSave(0);
      return;
    }

    const activeQuestion = this.mind.getActiveQuestion();
    if (activeQuestion) {
      this.ui.showDockTemporarily(3800);
      window.setTimeout(() => {
        if (this.ui.isBubbleVisible() || this.ui.isOverlayOpen || this.quietActive) return;
        this.showQuestion(activeQuestion);
      }, 450);
      return;
    }

    const thought = this.snapshot?.thoughts?.[0];
    if (thought) {
      this.ui.showDockTemporarily(4200);
      window.setTimeout(() => {
        if (this.ui.isBubbleVisible() || this.ui.isOverlayOpen || this.quietActive) return;
        this.ui.showBubble({
          text: thought.text,
          kind: 'thought',
          tag: '心里的声音',
          autoHideMs: 8500,
          source: 'startup',
        });
      }, 600);
    } else {
      this.ui.showDockTemporarily(3500);
    }

    if (this.mind.state.stats.chats === 0 && this.mind.state.stats.pets === 0) {
      window.setTimeout(() => this.ui.showHint(ONBOARDING.hint, 9000), 1200);
    }
  }

  onReturnFromAway() {
    if (this.staticMode || this.onboardingActive || this.ui.isOverlayOpen || this.quietActive) return;
    if (this.mind.state.settings.thoughtsAloud === false) return;
    this.setTemporaryExpression('soft', 5000);
    this.ui.showBubble({
      text: '你回来啦。\n我把杯子往你那边挪了一点。',
      chips: [{ label: '今天有点累', action: 'send' }, { label: '你在想什么？', action: 'send' }],
      autoHideMs: 12000,
      source: 'return',
    });
    this.ui.spawnParticles('motes', 5);
  }

  /* ── onboarding ────────────────────────────────────────── */

  startStyledOnboarding() {
    if (this.staticMode || this.setupActive) return;
    if (!this.mind.state.style) {
      this.openSetupWizard({ mode: 'style', required: true });
      return;
    }
    this.onboardingActive = true;
    this.onboardingStep = 1;
    this.onboardingBusy = false;
    this.setWindowInteractive(true);
    this.ui.app.classList.add('is-onboarding');
    this.mind.setOnboardingStep(1);
    const style = this.mind.state.style;
    const expression =
      style.voice === 'playful' ? 'happy' : style.voice === 'poetic' ? 'thinking' : 'curious';
    this.ui.setExpression(expression);
    this.ui.setGesture('wave', 1200);
    const greeting = style.greeting || `你好呀。我是${this.mind.state.petName}。`;
    this.ui.showBubble({
      text: `${greeting}\n\n${ONBOARDING.askName}`,
      form: {
        type: 'onboarding-name',
        label: '你的名字',
        placeholder: '写一个它叫得出口的名字',
        maxLength: 12,
      },
      chips: [{ label: '先跳过', action: 'onboarding-skip-name' }],
      stayOpen: true,
      source: 'onboarding',
      focusForm: true,
    });
    this.scheduleSave(0);
  }

  async handleOnboardingName(value) {
    if (!this.onboardingActive || this.onboardingBusy) return;
    this.onboardingBusy = true;
    const name = this.mind.setUserName(value);
    this.ui.setExpression('happy');
    this.ui.spawnParticles('sparkles', 5);
    const habit = this.mind.state.style?.habit?.title;
    const intention = this.mind.state.style?.intention?.title;
    const lines = [
      name ? ONBOARDING.nameAccepted(name) : ONBOARDING.nameSkipped,
      habit ? `我给自己留了一个小习惯：${habit}。以后到点了我自己去。` : '',
      intention ? `还有一个小打算：${intention}。慢慢来，不着急。` : '',
      '你可以摸摸我的头，或者点旁边的小灯看我在想什么。',
    ].filter(Boolean);
    await this.ui.showBubble({
      text: lines.join('\n\n'),
      stayOpen: true,
      source: 'onboarding',
      emotion: 'happy',
    });
    this.scheduleSave(0);
    await wait(1100);
    this.onboardingBusy = false;
    this.completeStyledOnboarding();
  }

  async skipOnboardingName() {
    if (!this.onboardingActive || this.onboardingBusy) return;
    this.onboardingBusy = true;
    this.ui.setExpression('soft');
    const habit = this.mind.state.style?.habit?.title;
    await this.ui.showBubble({
      text: `${ONBOARDING.nameSkipped}\n\n${
        habit ? `我给自己留了一个小习惯：${habit}。` : ''
      }你可以摸摸我的头，或者点旁边的小灯看我在想什么。`,
      stayOpen: true,
      source: 'onboarding',
    });
    this.scheduleSave(0);
    await wait(900);
    this.onboardingBusy = false;
    this.completeStyledOnboarding();
  }

  completeStyledOnboarding() {
    if (!this.mind.state.flags.onboarded) {
      this.mind.finishOnboarding(new Date());
    }
    this.onboardingActive = false;
    this.onboardingBusy = false;
    this.ui.app.classList.remove('is-onboarding');
    this.normalSessionStarted = true;
    this.ui.setBubbleAutoHide(14000);
    this.ui.showDockTemporarily(7000);
    window.setTimeout(() => this.ui.showHint(ONBOARDING.hint, 8500), 1400);
    this.sound.play('warm');
    this.startScheduler();
    this.setWindowInteractive(false);
    this.refreshSnapshot();
    this.scheduleSave(0);
  }

  finishOnboarding() {
    this.completeStyledOnboarding();
  }

  dismissOnboarding() {
    if (!this.onboardingActive) return;
    this.onboardingActive = false;
    this.onboardingBusy = false;
    this.ui.app.classList.remove('is-onboarding');
    this.ui.hideBubble();
    if (!this.mind.state.flags.onboarded) {
      this.mind.finishOnboarding(new Date());
    }
    this.normalSessionStarted = true;
    this.startScheduler();
    this.setWindowInteractive(false);
    this.ui.showDockTemporarily(5000);
    this.ui.showHint(ONBOARDING.hint, 7000);
    this.refreshSnapshot();
    this.scheduleSave(0);
  }

  /* ── interaction plumbing ──────────────────────────────── */

  bindGlobalEvents() {
    document.addEventListener('mousemove', this._boundPointerMove, { passive: true });
    document.addEventListener('mouseleave', this._boundMouseLeave);
    document.addEventListener('keydown', this._boundKeyDown);
  }

  onPointerMove(event) {
    if (this.staticMode) return;
    this.lastPointer = { x: event.clientX, y: event.clientY };
    this.lastGazeMoveAt = Date.now();
    if (!this.overlayOpen) {
      this.ui.lookAt(event.clientX, event.clientY);
    }
    if (this._moveRaf) return;
    this._moveRaf = window.requestAnimationFrame(() => {
      this._moveRaf = null;
      this.evaluatePointerState();
    });
  }

  evaluatePointerState() {
    if (this.staticMode) return;
    if (this.setupActive) {
      this.setWindowInteractive(true);
      this.ui.setNear(false);
      return;
    }
    if (this.ui.isOverlayOpen) {
      this.setWindowInteractive(true);
      this.ui.setNear(false);
      return;
    }
    const { x, y } = this.lastPointer;
    if (x < 0 || y < 0) return;
    const interactive = this.ui.isPointInteractive(x, y);
    const near =
      this.ui.isPointNearPet(x, y) || this.ui.isPointInDockZone(x, y) || this.dragging;

    if (near) {
      this.nearGraceUntil = performance.now() + 900;
      this.ui.setNear(true);
      this.setWindowInteractive(true);
      return;
    }

    if (interactive) {
      this.setWindowInteractive(true);
      if (performance.now() < this.nearGraceUntil) {
        this.ui.setNear(true);
      } else {
        this.ui.setNear(false);
      }
      return;
    }

    if (performance.now() < this.nearGraceUntil && !this.dragging) {
      this.setWindowInteractive(true);
      this.ui.setNear(true);
      window.clearTimeout(this.recheckTimer);
      this.recheckTimer = window.setTimeout(
        () => this.evaluatePointerState(),
        Math.max(25, this.nearGraceUntil - performance.now() + 20),
      );
      return;
    }

    this.ui.setNear(false);
    this.setWindowInteractive(false);
  }

  setWindowInteractive(interactive) {
    if (this.staticMode) return;
    const next = Boolean(interactive);
    if (this.isInteractive === next) return;
    this.isInteractive = next;
    try {
      this.api.setIgnoreMouse(!next);
    } catch {
      // Browser preview has no window to configure.
    }
  }

  onMouseLeave() {
    if (this.staticMode || this.dragging || this.ui?.isOverlayOpen || this.setupActive) return;
    this.ui?.setNear(false);
    this.nearGraceUntil = 0;
    window.clearTimeout(this.recheckTimer);
    this.setWindowInteractive(false);
    this.ui?.lookCenter();
  }

  onKeyDown(event) {
    if (this.setupActive) return;
    if (event.key !== 'Escape') return;
    if (this.quickChatOpen) {
      this.closeQuickChat();
      return;
    }
    if (this.ui?.isOverlayOpen) {
      this.closeOverlay();
      return;
    }
    if (this.quietActive) {
      this.stopQuietMoment(false);
      return;
    }
    if (this.onboardingActive) {
      this.dismissOnboarding();
      return;
    }
    if (this.ui?.isBubbleVisible()) {
      const payload = this.ui.currentBubble;
      this.ui.hideBubble();
      this.handleBubbleClosed(payload);
    }
  }

  bindCharacterDrag() {
    this.ui.host.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      if (this.setupActive || this.staticMode || this.ui.isOverlayOpen) return;
      const hitElement = event.target.closest('[data-hit]');
      if (!hitElement || !this.ui.host.contains(hitElement)) return;
      const hit = hitElement.dataset.hit || 'pet';
      event.preventDefault();
      this.drag = {
        pointerId: event.pointerId,
        startX: event.screenX,
        startY: event.screenY,
        hit,
        moved: false,
        target: hitElement,
      };
      this.dragging = false;
      this.ui.setNear(true);
      this.setWindowInteractive(true);
      try {
        hitElement.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture is a nicety, not a requirement.
      }
      try {
        this.api.dragStart();
      } catch {
        // ignore
      }
      document.addEventListener('pointermove', this.onDragMove);
      document.addEventListener('pointerup', this.onDragEnd, { once: true });
      document.addEventListener('pointercancel', this.onDragCancel, { once: true });
    });

    this.onDragMove = (event) => {
      if (!this.drag || event.pointerId !== this.drag.pointerId) return;
      const dx = event.screenX - this.drag.startX;
      const dy = event.screenY - this.drag.startY;
      if (!this.drag.moved && Math.hypot(dx, dy) > 4) {
        this.drag.moved = true;
        this.dragging = true;
        this.ui.setDragging(true);
        this.ui.hideBubble();
        this.ui.setNear(false);
        this.ui.hideHint();
      }
      if (this.drag.moved) {
        event.preventDefault();
        try {
          this.api.dragMove();
        } catch {
          // ignore
        }
      }
    };

    this.onDragEnd = (event) => {
      if (!this.drag) return;
      const drag = this.drag;
      const moved = drag.moved;
      this.cleanupDrag();
      try {
        this.api.dragEnd();
      } catch {
        // ignore
      }
      if (moved) {
        this.afterDrag();
      } else {
        this.triggerHit(drag.hit);
      }
    };

    this.onDragCancel = () => {
      if (!this.drag) return;
      this.cleanupDrag();
      try {
        this.api.dragEnd();
      } catch {
        // ignore
      }
    };
  }

  cleanupDrag() {
    if (this.drag?.target?.hasPointerCapture?.(this.drag.pointerId)) {
      try {
        this.drag.target.releasePointerCapture(this.drag.pointerId);
      } catch {
        // ignore
      }
    }
    this.drag = null;
    this.dragging = false;
    this.ui.setDragging(false);
    document.removeEventListener('pointermove', this.onDragMove);
    document.removeEventListener('pointerup', this.onDragEnd);
    document.removeEventListener('pointercancel', this.onDragCancel);
  }

  bindContextMenu() {
    this.ui.host.addEventListener('contextmenu', (event) => {
      if (this.setupActive || this.staticMode || this.ui.isOverlayOpen || this.onboardingActive) {
        return;
      }
      const target = event.target;
      if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      // Native menu commands reopen the window. Keep this path pet-only so
      // right-clicking a text field or a settings panel never summons it.
      this.api.showContextMenu?.();
    });
  }

  afterDrag() {
    this.ui.setExpression('curious');
    window.setTimeout(() => {
      if (!this.overlayOpen && !this.onboardingActive) this.applyIdleExpression();
    }, 1200);
    if (this.onboardingActive) return;
    if (Math.random() < 0.38) {
      this.ui.showBubble({
        text: Math.random() < 0.5 ? '这里的光也不错。' : '搬去哪儿？窗边吗？',
        autoHideMs: 5000,
        source: 'drag',
      });
    }
    this.scheduleSave(0);
  }

  triggerHit(hit) {
    if (hit === 'tea') {
      this.giveTea();
      return;
    }
    if (hit === 'sprout') {
      this.inspectSprout();
      return;
    }
    this.petCharacter();
  }

  petCharacter() {
    if (this.ui.isOverlayOpen) return;
    const now = new Date();
    const result = this.mind.pet(now);
    this.ui.hideHint();
    const expression = result.emotion === 'soft' ? 'happy' : result.emotion || 'happy';
    this.setTemporaryExpression(expression, 3400);
    this.ui.setGesture(result.gesture || 'pet', 900);
    this.ui.spawnParticles(result.particles || 'hearts', 6);
    this.sound.play('pet');
    if (!this.onboardingActive) {
      this.ui.showBubble({
        text: result.text,
        aside: result.aside,
        autoHideMs: 6000,
        source: 'pet',
        emotion: result.emotion || 'happy',
      });
    }
    this.refreshSnapshot();
    this.scheduleSave();
  }

  giveTea() {
    if (this.onboardingActive) {
      this.ui.setExpression('shy');
      this.ui.setGesture('shake', 600);
      return;
    }
    const result = this.mind.giveTea(new Date());
    this.lastTeaAt = Date.now();
    this.ui.setSteam(true);
    this.ui.spawnParticles('steam', 5);
    this.sound.play('warm');
    this.setTemporaryExpression(result.emotion || 'happy', 4000);
    this.ui.setGesture(result.gesture || 'sip', 900);
    this.ui.showBubble({
      text: result.text,
      aside: result.aside,
      autoHideMs: 8000,
      source: 'tea',
      emotion: result.emotion,
    });
    this.refreshSnapshot();
    this.scheduleSave();
    window.clearTimeout(this.teaTimer);
    this.teaTimer = window.setTimeout(() => this.ui.setSteam(false), 180000);
  }

  inspectSprout() {
    const bean = this.mind.state.intentions.find((intention) => intention.key === 'bean');
    if (!bean) {
      this.ui.showBubble({
        text: '这是一颗还没有名字的豆子。\n我忘了是谁给我的了。',
        autoHideMs: 6000,
        source: 'sprout',
      });
      return;
    }
    const step = bean.steps[bean.stepIndex];
    const text =
      bean.status === 'completed'
        ? bean.completionLine
        : `这是我和豆子的事。\n现在在「${step ? step.text : '等它慢慢长'}」。\n不着急。`;
    this.setTemporaryExpression('thinking', 4200);
    this.ui.showBubble({
      text,
      chips: [{ label: '看看它的打算', action: 'open-mind' }],
      autoHideMs: 10000,
      source: 'sprout',
    });
  }

  /* ── UI events ────────────────────────────────────────── */

  handleUiEvent(event) {
    if (this.staticMode) return;
    switch (event.type) {
      case 'overlay-change':
        this.onOverlayChange(event);
        break;
      case 'panel-action':
        this.handlePanelAction(event.action, event.id);
        break;
      case 'dock-action':
        this.handleDockAction(event.action);
        break;
      case 'mind-petal':
        this.openMind('now');
        break;
      case 'bubble-chip':
        this.handleChip(event.chip);
        break;
      case 'bubble-form-submit':
        this.handleBubbleForm(event.value, event.form);
        break;
      case 'bubble-closed':
        this.handleBubbleClosed(event.payload);
        break;
      case 'bubble-auto-hidden':
        this.handleBubbleAutoHidden();
        break;
      case 'overlay-close':
      case 'overlay-backdrop':
        this.closeOverlay();
        break;
      case 'chat-send':
        this.sendChat(event.value);
        break;
      case 'quick-chat-send':
        this.handleQuickChatSend(event.value);
        break;
      case 'quick-chat-close':
        this.closeQuickChat();
        break;
      case 'chat-quick-action':
        this.handleChatQuickAction(event.action);
        break;
      case 'panel-help-intention':
        this.helpIntention(event.id);
        break;
      case 'panel-answer':
        this.answerQuestion(event.id, event.value);
        break;
      case 'panel-shelve-question':
        this.shelveQuestion(event.id);
        break;
      case 'panel-ask-pending':
        this.askPendingQuestion(event.id);
        break;
      case 'panel-add-habit':
        this.addHabit(event.title, event.time);
        break;
      case 'panel-remove-habit':
        this.removeHabit(event.id);
        break;
      case 'panel-add-routine':
        this.addUserRoutine(event.title, event.time);
        break;
      case 'panel-complete-routine':
        this.completeUserRoutine(event.id);
        break;
      case 'panel-remove-routine':
        this.removeUserRoutine(event.id);
        break;
      case 'setting-change':
        this.changeSetting(event.key, event.value);
        break;
      case 'pet-scale-change':
        this.changePetScale(event.value);
        break;
      case 'panel-reset':
        this.handleReset();
        break;
      case 'quiet-stop':
        this.stopQuietMoment(false);
        break;
      default:
        break;
    }
  }

  handleDockAction(action) {
    if (this.onboardingActive || this.setupActive) return;
    if (action === 'chat') this.openChat();
    else if (action === 'pet') this.petCharacter();
    else if (action === 'mind') this.openMind('now');
    else if (action === 'quiet') this.startQuietMoment();
  }

  handleChip(chip) {
    if (!chip) return;
    if (chip.action === 'onboarding-skip-name') {
      this.skipOnboardingName();
      return;
    }
    if (chip.action === 'onboarding-intro' || chip.action === 'onboarding-bean') return;
    if (this.onboardingActive) return;

    if (chip.action === 'send') {
      const value = chip.value || chip.label;
      this.respondInBubble(value);
      return;
    }
    if (chip.action === 'answer-inline') {
      const question = this.mind.getActiveQuestion();
      if (!question) {
        this.ui.showToast('它现在没有问题要问。');
        return;
      }
      this.ui.showBubbleForm({
        type: 'question',
        questionId: question.id,
        label: '你的回答',
        placeholder: '写在这里，它会收进本子里…',
        maxLength: 160,
      });
      return;
    }
    if (chip.action === 'shelve-question') {
      const question = this.mind.getActiveQuestion();
      if (question) {
        this.mind.shelveQuestion(question.id, new Date());
        this.ui.showBubble({
          text: '好。\n我把它收回口袋里。它不会丢。',
          autoHideMs: 6000,
          source: 'shelved',
        });
        this.refreshSnapshot();
        this.scheduleSave(0);
      }
      return;
    }
    if (chip.action === 'habit-join' || chip.action === 'habit-solo') {
      const habitId = chip.value || this.mind.state.pendingHabitId;
      if (!habitId) return;
      const result =
        chip.action === 'habit-join'
          ? this.mind.sharedHabit(habitId, new Date())
          : this.mind.dismissHabit(habitId, new Date());
      if (result) {
        this.setTemporaryExpression(result.emotion || 'happy', 3600);
        this.ui.setGesture(result.gesture || 'nod', 900);
        if (chip.action === 'habit-join') {
          this.ui.spawnParticles('motes', 6);
          this.sound.play('warm');
        }
        this.ui.showBubble({
          text: result.text,
          autoHideMs: 10000,
          source: 'habit-reply',
          emotion: result.emotion,
        });
      }
      this.refreshSnapshot();
      this.scheduleSave(0);
      return;
    }
    if (chip.action === 'open-mind') {
      this.openMind('now');
      return;
    }
    if (chip.action === 'open-notebook') {
      this.openMind('notebook');
      return;
    }
    if (chip.action === 'open-settings') {
      this.openMind('notebook');
      window.setTimeout(() => this.ui.flashSettings(), 600);
      return;
    }
    if (chip.action === 'ask-question') {
      this.askQuestionNow({ closeOverlayFirst: true });
      return;
    }
    if (chip.action === 'quiet') {
      this.startQuietMoment(true);
    }
  }

  handleBubbleForm(value, form) {
    if (!form) return;
    if (this.onboardingActive) {
      if (form.type === 'onboarding-name') this.handleOnboardingName(value);
      return;
    }
    if (form.questionId) {
      const result = this.mind.answerQuestion(form.questionId, value, new Date());
      if (!result) return;
      this.ui.hideBubble();
      this.setTemporaryExpression('soft', 4600);
      this.ui.spawnParticles('motes', 4);
      this.sound.play('receive');
      this.ui.showBubble({
        text: result.text,
        autoHideMs: 14000,
        source: 'answer',
        chips: [
          { label: '再问一个', action: 'ask-question' },
          { label: '陪我坐会儿', action: 'quiet' },
        ],
      });
      this.refreshSnapshot();
      this.scheduleSave(0);
    }
  }

  handleBubbleClosed(payload) {
    if (this.onboardingActive) {
      this.dismissOnboarding();
      return;
    }
    if (payload?.source === 'habit') {
      const habitId = this.mind.state.pendingHabitId;
      if (habitId) {
        this.mind.dismissHabit(habitId, new Date());
        this.refreshSnapshot();
        this.scheduleSave(0);
      }
    }
    this.updateQuestionPetal();
    this.scheduleSave();
  }

  handleBubbleAutoHidden() {
    if (this.onboardingActive) return;
    if (this.mind.state.pendingHabitId) {
      const habitId = this.mind.state.pendingHabitId;
      this.mind.dismissHabit(habitId, new Date());
      this.refreshSnapshot();
      this.scheduleSave(0);
    }
  }

  /* ── overlay actions ───────────────────────────────────── */

  openMind(tab = 'now') {
    if (this.staticMode || this.setupActive) return;
    if (this.onboardingActive) {
      this.ui.showToast('等我把自己介绍完，好不好？');
      return;
    }
    if (this.quickChatOpen) this.closeQuickChat(false);
    if (this.quietActive) this.stopQuietMoment(false, { silent: true });
    this.refreshSnapshot();
    this.ui.openMind(this.snapshot, tab);
    this.sound.play('open');
  }

  openChat() {
    if (this.staticMode || this.setupActive) return;
    if (this.quickChatOpen) {
      this.ui.focusQuickChat();
      return;
    }
    if (this.onboardingActive) this.dismissOnboarding();
    if (this.ui.isOverlayOpen) {
      this.closeOverlay();
    }
    if (this.quietActive) this.stopQuietMoment(false, { silent: true });
    this.ui.hideBubble();
    this.ui.setNear(true);
    this.ui.openQuickChat();
    this.quickChatOpen = true;
    try {
      this.api.setOverlayMode?.(true);
    } catch {
      // ignore
    }
    this.setWindowInteractive(true);
    try {
      this.api.focusWindow?.();
    } catch {
      // ignore
    }
    this.sound.play('open');
  }

  closeQuickChat(releaseLock = true) {
    if (!this.quickChatOpen) return;
    this.quickChatOpen = false;
    this.ui.closeQuickChat();
    this.ui.setNear(true);
    if (releaseLock && !this.ui.isOverlayOpen) {
      try {
        this.api.setOverlayMode?.(false);
      } catch {
        // ignore
      }
      this.setWindowInteractive(false);
    }
  }

  handleQuickChatSend(value) {
    const text = String(value || '').trim();
    if (!text || !this.quickChatOpen) return;
    this.respondInBubble(text);
  }

  closeOverlay() {
    if (!this.ui.isOverlayOpen) return;
    this.sound.play('close');
    this.responding = false;
    this.ui.closeOverlay();
    this.ui.chatBusy = false;
  }

  onOverlayChange(event) {
    this.overlayOpen = Boolean(event.open);
    if (this.overlayOpen && this.quickChatOpen) {
      this.quickChatOpen = false;
      this.ui.closeQuickChat();
    }
    try {
      this.api.setOverlayMode?.(this.overlayOpen);
    } catch {
      // ignore
    }
    if (!this.overlayOpen) {
      this.ui.chatBusy = false;
      this.chatBusy = false;
      this.setWindowInteractive(false);
      if (this._deferredHabitId) {
        const habitId = this._deferredHabitId;
        this._deferredHabitId = null;
        const habit = this.mind.state.habits.find((item) => item.id === habitId);
        if (habit && this.mind.state.pendingHabitId === habitId) {
          window.setTimeout(() => {
            if (this.ui.isOverlayOpen || this.quietActive) return;
            this.ui.showBubble({
              text: habit.inviteLine || `到点了，我要去${habit.title}。你要一起吗？`,
              tag: '到点了',
              chips: [
                { label: '一起', action: 'habit-join', value: habitId },
                { label: '你去吧', action: 'habit-solo', value: habitId },
              ],
              autoHideMs: 18000,
              source: 'habit',
              emotion: 'curious',
            });
          }, 350);
        }
      }
      this.scheduleSave();
    } else {
      this.setWindowInteractive(true);
      this.ui.setNear(false);
      this.overlayOpen = true;
    }
  }

  async sendChat(value) {
    const text = String(value || '').trim();
    if (!text || this.chatBusy || this.responding) return;
    this.chatBusy = true;
    this.responding = true;
    this.ui.setChatBusy(true);
    this.ui.appendChatMessage({ role: 'user', text });
    this.ui.showChatTyping();
    this.ui.setChatSuggestions([]);
    this.sound.play('send');
    this.setTemporaryExpression('thinking', 4000);
    try {
      await wait(randomBetween(360, 760));
      const result = this.mind.handleUserInput(text, new Date());
      this.ui.hideChatTyping();
      if (!result) {
        this.ui.appendChatMessage({ role: 'pet', text: '嗯。我在听。' });
        return;
      }
      this.refreshSnapshot();
      this.applyReplyPresentation(result);
      if (this.ui.overlayType === 'chat') {
        this.ui.appendChatMessage({
          role: 'pet',
          text: result.speak,
          aside: result.aside,
        });
        this.ui.setChatSuggestions(this.chatSuggestionsFromChips(result.chips));
        this.ui.setChatBusy(false);
        this.sound.play('receive');
      } else if (this.ui.isOverlayOpen) {
        this.ui.showPanelToast(result.speak);
      } else {
        this.deliverReplyBubble(result);
      }
      if (result.effects?.quietMinutes) {
        this.ui.showToast('它把声音收小了。你叫它，它还是会在。');
      }
      this.handleReplyAction(result.action);
      this.scheduleSave(0);
    } catch (error) {
      console.error('[app] chat failed', error);
      this.ui.hideChatTyping();
      this.ui.appendChatMessage({
        role: 'pet',
        text: '我刚刚走神了一下。你再说一次，好吗？',
      });
    } finally {
      this.chatBusy = false;
      this.responding = false;
      this.ui.setChatBusy(false);
    }
  }

  async respondInBubble(value) {
    const text = String(value || '').trim();
    if (!text || this.responding || this.onboardingActive) return;
    const fromQuickChat = this.quickChatOpen;
    if (fromQuickChat) this.ui.setQuickChatBusy(true);
    this.responding = true;
    this.sound.play('send');
    this.setTemporaryExpression('thinking', 5000);
    try {
      await wait(randomBetween(260, 620));
      const result = this.mind.handleUserInput(text, new Date());
      if (!result) return;
      this.refreshSnapshot();
      this.applyReplyPresentation(result);
      this.deliverReplyBubble(result);
      if (result.effects?.quietMinutes) {
        this.ui.showToast('它把声音收小了。你叫它，它还是会在。');
      }
      this.handleReplyAction(result.action);
      this.scheduleSave(0);
    } catch (error) {
      console.error('[app] reply failed', error);
      this.ui.showToast('它刚刚没听清。可以再说一次吗？');
    } finally {
      this.responding = false;
      if (fromQuickChat && this.quickChatOpen) {
        this.ui.setQuickChatBusy(false);
        this.ui.focusQuickChat();
      }
    }
  }

  applyReplyPresentation(result) {
    if (!result) return;
    const expression = result.emotion || 'soft';
    this.setTemporaryExpression(
      expression,
      ['sad', 'shy'].includes(expression) ? 6500 : 4200,
    );
    if (result.gesture && result.gesture !== 'idle') {
      this.ui.setGesture(result.gesture, 1050);
    }
    if (result.particles) {
      this.ui.spawnParticles(result.particles, expression === 'happy' ? 8 : 5);
    }
    this.updateQuestionPetal();
  }

  deliverReplyBubble(result) {
    if (!result?.speak) return;
    this.ui.showBubble({
      text: result.speak,
      aside: result.aside,
      chips: result.chips || [],
      autoHideMs: 16000,
      source: 'reply',
      emotion: result.emotion,
    });
  }

  chatSuggestionsFromChips(chips = []) {
    return (chips || [])
      .filter((chip) => chip && chip.label)
      .slice(0, 3)
      .map((chip) => {
        if (!chip.action || chip.action === 'send') {
          return { label: chip.label, value: chip.value || chip.label };
        }
        return { label: chip.label, action: chip.action };
      });
  }

  handleReplyAction(action) {
    if (!action || !action.type) return;
    switch (action.type) {
      case 'open-mind':
        window.setTimeout(() => this.openMind('now'), 500);
        break;
      case 'open-notebook':
        window.setTimeout(() => this.openMind('notebook'), 500);
        break;
      case 'open-settings':
        window.setTimeout(() => {
          this.openMind('notebook');
          window.setTimeout(() => this.ui.flashSettings(), 650);
        }, 500);
        break;
      case 'ask-question':
        window.setTimeout(() => this.askQuestionNow({ closeOverlayFirst: true }), 900);
        break;
      case 'quiet':
        window.setTimeout(() => this.startQuietMoment(true), 600);
        break;
      case 'hide':
        this.scheduleSave(0);
        window.setTimeout(() => this.api.hide(), 1500);
        break;
      case 'quit':
        this.scheduleSave(0);
        window.setTimeout(() => this.api.quit(), 1700);
        break;
      default:
        break;
    }
  }

  async askQuestionNow({ closeOverlayFirst = false } = {}) {
    if (this.onboardingActive || !this.mind.state.flags.onboarded) return;
    if (this.ui.isOverlayOpen && closeOverlayFirst) {
      this.closeOverlay();
      await wait(280);
    }
    if (this.ui.isOverlayOpen) return;
    if (this.quietActive) this.stopQuietMoment(false, { silent: true });
    const active = this.mind.getActiveQuestion();
    if (active) {
      this.showQuestion(active);
      return;
    }
    this.ui.hideBubble();
    await this.mind.askQuestionNow(new Date());
    this.scheduleSave(0);
  }

  async askPendingQuestion(questionId) {
    if (this.ui.isOverlayOpen) {
      this.closeOverlay();
      await wait(280);
    }
    const active = this.mind.getActiveQuestion();
    if (active) {
      this.showQuestion(active);
      return;
    }
    const question = this.mind.askQuestionById(questionId, new Date());
    if (question) {
      this.refreshSnapshot();
      this.showQuestion(question);
      this.scheduleSave(0);
    }
  }

  /* ── panel actions ─────────────────────────────────────── */

  async helpIntention(id) {
    const result = this.mind.helpIntention(id, new Date());
    if (result.text) this.ui.showPanelToast(result.text);
    if (result.ok) {
      this.ui.spawnParticles(result.particles || 'sparkles', 7);
      this.sound.play('receive');
      this.setTemporaryExpression(result.emotion || 'happy', 3600);
    }
    this.refreshSnapshot();
    this.ui.refreshMind(this.snapshot);
    this.scheduleSave(0);
  }

  answerQuestion(id, value) {
    const result = this.mind.answerQuestion(id, value, new Date());
    if (!result) return;
    this.ui.showPanelToast(result.text);
    this.setTemporaryExpression('soft', 4200);
    this.sound.play('receive');
    this.refreshSnapshot();
    this.ui.refreshMind(this.snapshot);
    this.scheduleSave(0);
  }

  shelveQuestion(id) {
    if (!id) return;
    this.mind.shelveQuestion(id, new Date());
    this.ui.showPanelToast('它把问题收回口袋里了。');
    this.refreshSnapshot();
    this.ui.refreshMind(this.snapshot);
    this.scheduleSave(0);
  }

  addHabit(title, time) {
    const result = this.mind.addHabit({ title, time }, new Date());
    if (!result.ok) {
      this.ui.showPanelToast(result.text);
      return;
    }
    this.ui.showPanelToast(result.text);
    this.sound.play('warm');
    this.refreshSnapshot();
    this.ui.refreshMind(this.snapshot);
    this.scheduleSave(0);
  }

  removeHabit(id) {
    const removed = this.mind.removeHabit(id);
    if (removed) {
      this.ui.showPanelToast('好。这个习惯我拿走了。');
      this.refreshSnapshot();
      this.ui.refreshMind(this.snapshot);
      this.scheduleSave(0);
    }
  }

  addUserRoutine(title, time) {
    const result = this.mind.addUserRoutine({ title, time }, new Date());
    this.ui.showPanelToast(result.text);
    if (!result.ok) return;
    this.sound.play('warm');
    this.refreshSnapshot();
    this.ui.refreshMind(this.snapshot);
    this.scheduleSave(0);
  }

  removeUserRoutine(id) {
    if (!id) return;
    if (this.mind.removeUserRoutine(id)) {
      this.ui.showPanelToast('好。这件事我不再替你记着了。');
      this.refreshSnapshot();
      this.ui.refreshMind(this.snapshot);
      this.scheduleSave(0);
    }
  }

  completeUserRoutine(id) {
    if (!id) return;
    const result = this.mind.completeUserRoutine(id, new Date());
    if (!result.ok) {
      this.ui.showPanelToast(result.text);
      return;
    }
    this.setTemporaryExpression(result.emotion || 'happy', 3600);
    this.ui.setGesture(result.gesture || 'nod', 900);
    this.ui.spawnParticles('motes', 6);
    this.sound.play('warm');
    this.ui.showBubble({
      text: result.text,
      autoHideMs: 9000,
      source: 'routine-done',
      emotion: result.emotion || 'happy',
    });
    this.refreshSnapshot();
    this.ui.refreshMind(this.snapshot);
    this.scheduleSave(0);
  }

  async changeSetting(key, value) {
    if (!['sound', 'thoughtsAloud', 'alwaysOnTop', 'launchAtLogin'].includes(key)) return;
    if (key === 'launchAtLogin') {
      try {
        const result = await this.api.setLogin(Boolean(value));
        if (!result?.ok) {
          const checkbox = this.ui.overlayRoot.querySelector(`[data-setting="launchAtLogin"]`);
          if (checkbox) checkbox.checked = !value;
          this.ui.showPanelToast(
            result?.reason === 'dev' ? '打包成应用之后，这个开关才会生效。' : '这个开关暂时打不开。',
          );
          return;
        }
      } catch {
        const checkbox = this.ui.overlayRoot.querySelector(`[data-setting="launchAtLogin"]`);
        if (checkbox) checkbox.checked = !value;
        this.ui.showPanelToast('这个开关暂时打不开。');
        return;
      }
    }
    this.mind.setSettings({ [key]: Boolean(value) });
    if (key === 'sound') {
      this.sound.setEnabled(Boolean(value));
      if (value) this.sound.play('open');
    }
    if (key === 'alwaysOnTop') {
      try {
        await this.api.setAlwaysOnTop(Boolean(value));
      } catch {
        // ignore
      }
    }
    if (key === 'thoughtsAloud' && !value) {
      this.ui.showToast('好。之后你不找它，它就不吵你。');
    }
    this.scheduleSave(0);
    this.refreshSnapshot();
  }
 
  changePetScale(value) {
    const scale = Math.min(1.5, Math.max(0.8, Number(value) || 1));
    this.mind.setSettings({ petScale: scale });
    try {
      this.api.setPetScale?.(scale);
    } catch {
      // ignore
    }
    this.scheduleSave(0);
    this.refreshSnapshot();
    this.ui.refreshMind(this.snapshot);
    this.ui.showPanelToast(`好，我变成 ${Math.round(scale * 100)}% 的大小了。`);
  }

  handleReset() {
    if (this.demoMode) return;
    const now = Date.now();
    const button = this.ui.overlayRoot.querySelector('.reset-button');
    if (!this.resetArmedUntil || now > this.resetArmedUntil) {
      this.resetArmedUntil = now + 6000;
      if (button) button.textContent = '再点一次，就会忘掉一切';
      this.ui.showPanelToast('它会把你们一起记得的事都忘掉。再点一次，确定重来。');
      window.setTimeout(() => {
        if (Date.now() > this.resetArmedUntil && button?.isConnected) {
          button.textContent = '让它重新开始';
        }
      }, 6000);
      return;
    }
    this.resetArmedUntil = 0;
    clearState()
      .catch(() => {})
      .finally(() => {
        window.location.reload();
      });
  }

  /* ── chat quick actions ────────────────────────────────── */

  handleChatQuickAction(action) {
    if (action === 'quiet') {
      this.closeOverlay();
      window.setTimeout(() => this.startQuietMoment(false), 300);
      return;
    }
    if (action === 'answer-active-question') {
      const question = this.mind.getActiveQuestion();
      if (!question) return;
      this.ui.appendChatMessage({
        role: 'pet',
        text: `好，我再问一遍：\n${question.text}`,
      });
      this.ui.setChatSuggestions([
        { label: '先收着', action: 'shelve-question' },
        { label: '你在想什么？' },
      ]);
      this.ui.overlayRoot.querySelector('.chat-composer textarea')?.focus();
      return;
    }
    if (action === 'answer-inline') {
      const question = this.mind.getActiveQuestion();
      if (!question) return;
      this.ui.appendChatMessage({
        role: 'pet',
        text: `好，我再问一遍：\n${question.text}`,
      });
      this.ui.overlayRoot.querySelector('.chat-composer textarea')?.focus();
      return;
    }
    if (action === 'open-mind') {
      this.openMind('now');
      return;
    }
    if (action === 'open-notebook') {
      this.openMind('notebook');
      return;
    }
    if (action === 'open-settings') {
      this.openMind('notebook');
      window.setTimeout(() => this.ui.flashSettings(), 650);
      return;
    }
    if (action === 'ask-question') {
      this.askQuestionNow({ closeOverlayFirst: true });
      return;
    }
    if (action === 'shelve-question') {
      const question = this.mind.getActiveQuestion();
      if (!question) return;
      this.mind.shelveQuestion(question.id, new Date());
      this.ui.appendChatMessage({
        role: 'pet',
        text: '好。我把它收回口袋里。它不会丢。',
      });
      this.ui.setChatSuggestions([
        { label: '你在想什么？' },
        { label: '今天有点累' },
      ]);
      this.refreshSnapshot();
      this.scheduleSave(0);
    }
  }

  /* ── quiet moment ──────────────────────────────────────── */

  async startQuietMoment(fromChat = false) {
    if (this.staticMode || this.onboardingActive || this.quietActive) return;
    if (this.quickChatOpen) this.closeQuickChat();
    if (this.ui.isOverlayOpen) {
      this.closeOverlay();
      await wait(280);
    }
    if (this.quietActive) return;
    this.quietActive = true;
    this.quietEndsAt = Date.now() + 20000;
    this.ui.setQuiet(true, '一起安静一会儿 · 00:20');
    this.ui.setExpression('soft');
    this.ui.setGesture('idle');
    this.ui.spawnParticles('motes', 4);
    this.sound.play('warm');
    this.ui.showBubble({
      text: pickQuietLine(),
      autoHideMs: 4200,
      source: 'quiet-start',
    });
    this.quietTimer = window.setInterval(() => {
      const remaining = Math.max(0, this.quietEndsAt - Date.now());
      const seconds = Math.ceil(remaining / 1000);
      this.ui.setQuietLabel(`一起安静一会儿 · 00:${String(seconds).padStart(2, '0')}`);
      if (remaining <= 0) this.completeQuietMoment();
    }, 250);
  }

  completeQuietMoment() {
    if (!this.quietActive) return;
    window.clearInterval(this.quietTimer);
    this.quietTimer = null;
    this.quietActive = false;
    this.ui.setQuiet(false);
    const result = this.mind.finishQuietMoment(new Date());
    this.ui.spawnParticles('motes', 8);
    this.sound.play('warm');
    this.setTemporaryExpression('soft', 4800);
    this.ui.showBubble({
      text: result.text,
      autoHideMs: 12000,
      source: 'quiet',
    });
    this.refreshSnapshot();
    this.scheduleSave(0);
  }

  stopQuietMoment(giveReward = false, options = {}) {
    if (!this.quietActive) return;
    window.clearInterval(this.quietTimer);
    this.quietTimer = null;
    this.quietActive = false;
    this.quietEndsAt = 0;
    this.ui.setQuiet(false);
    if (!options.silent) {
      this.ui.showToast('下次再一起坐。');
      this.applyIdleExpression();
    }
  }

  /* ── commands, saving, static shots ───────────────────── */

  handleCommand(command) {
    if (!command || !command.type) return;
    if (this.setupActive) {
      if (command.type === 'prepare-quit') this.flushSave();
      return;
    }
    if ((command.type === 'chat' || command.type === 'mind') && this.ui.isOverlayOpen) {
      this.closeOverlay();
      window.setTimeout(() => this.handleCommand(command), 320);
      return;
    }
    if (command.type === 'chat') {
      this.openChat();
      return;
    }
    if (command.type === 'mind') {
      this.openMind('now');
      return;
    }
    if (command.type === 'quiet') {
      this.startQuietMoment(false);
      return;
    }
    if (command.type === 'always-on-top') {
      this.mind.setSettings({ alwaysOnTop: Boolean(command.value) });
      this.refreshSnapshot();
      this.scheduleSave(0);
      return;
    }
    if (command.type === 'prepare-quit') {
      this.flushSave();
      return;
    }
    if (command.type === 'hidden') {
      this.windowVisible = false;
      this.isInteractive = false;
      this.ui?.setNear(false);
      this.dragging = false;
      this.ui?.setDragging(false);
      return;
    }
    if (command.type === 'shown') {
      this.windowVisible = true;
      this.refreshSnapshot();
      return;
    }
    if (command.type === 'system-resume') {
      if (this.staticMode || this.onboardingActive) return;
      this.mind.tick(new Date(), {
        overlayOpen: this.overlayOpen,
        quiet: false,
        bubbleBusy: this.ui.isBubbleBusy(),
        typing: false,
        userPresent: true,
      });
      this.refreshSnapshot();
      if (!this.ui.isOverlayOpen && !this.quietActive) {
        this.setTemporaryExpression('sleepy', 4000);
        this.ui.showBubble({
          text: '你回来了。\n我刚刚也睡着了。',
          autoHideMs: 9000,
          source: 'resume',
        });
      }
      this.scheduleSave(0);
    }
  }

  scheduleSave(delay = 900) {
    if (this.staticMode || this.demo || !this.mind) return;
    window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => this.flushSave(), delay);
  }

  async flushSave() {
    if (this.staticMode || this.demo || !this.mind || this._saveInFlight) return;
    this._saveInFlight = true;
    try {
      await saveState(this.mind.serialize(new Date()));
    } catch (error) {
      console.warn('[app] save failed', error);
    } finally {
      this._saveInFlight = false;
    }
  }

  schedulePanelRefresh() {
    if (this.ui?.overlayType !== 'mind') return;
    window.clearTimeout(this._panelRefreshTimer);
    this._panelRefreshTimer = window.setTimeout(() => {
      if (this.ui.overlayType !== 'mind') return;
      this.refreshSnapshot();
      this.ui.refreshMind(this.snapshot);
    }, 500);
  }

  renderStaticShot() {
    const snapshot = this.refreshSnapshot();
    this.ui.setTimeOfDay(new Date());
    this.ui.staticMode = true;
    this.ui.lookCenter();

    if (this.shotMode === 'setup-ai' || this.shotMode === 'setup-style' || this.shotMode === 'setup-preview') {
      this.renderStaticSetupShot(this.shotMode);
      return;
    }

    if (this.shotMode === 'styled') {
      const style = inferStyleLocally(
        {
          sentence: '像雨后窗台上的一只小猫，安静地陪我把今天过完。',
          mood: 'forest',
          form: 'cat',
          voice: 'gentle',
          company: 'rain',
          flaw: 'daze',
        },
        0,
      );
      this.mind.state.style = normalizeStyle(style, style.quiz);
      this.mind.state.petName = this.mind.state.style.name;
      this.applyCurrentStyle();
      this.refreshSnapshot();
      this.ui.prepareStaticScene({
        text: '我把窗台擦干净了。\n你回来的时候，会看见一小块新的光。',
        chips: [
          { label: '看看它在想什么', action: 'open-mind' },
          { label: '陪它坐会儿', action: 'quiet' },
        ],
        expression: 'soft',
        gesture: 'idle',
      });
      this.ui.spawnParticles('motes', 6);
      return;
    }

    if (
      this.shotMode === 'mind' ||
      this.shotMode === 'habits' ||
      this.shotMode === 'notebook' ||
      this.shotMode === 'notebook-talk'
    ) {
      const tab = this.shotMode === 'habits' ? 'habits' : this.shotMode === 'notebook' || this.shotMode === 'notebook-talk' ? 'notebook' : 'now';
      this.overlayOpen = true;
      this.ui.openMind(snapshot, tab);
      if (this.shotMode === 'notebook-talk') {
        window.setTimeout(() => {
          const details = document.querySelector('.conversation-details');
          if (details) details.open = true;
          document.querySelector('.conversation-section')?.scrollIntoView({ block: 'start' });
        }, 500);
      }
      return;
    }

    if (this.shotMode === 'chat') {
      this.ui.openQuickChat();
      this.quickChatOpen = true;
      if (this.ui.quickChatInput) this.ui.quickChatInput.value = '今天有点累';
      this.ui.prepareStaticScene({
        text: '累的时候，连说话都要用力。\n那就先说这一句，剩下的明天再讲。',
        expression: 'soft',
        gesture: 'nod',
      });
      return;
    }

    if (this.shotMode === 'thought') {
      this.ui.prepareStaticScene({
        text: '你忙起来的时候，会忘记喝水吗？\n……我先把这个问句收进口袋。',
        kind: 'thought',
        expression: 'curious',
        gesture: 'tilt',
      });
      this.ui.spawnParticles('motes', 5);
      return;
    }

    this.ui.prepareStaticScene({
      text: '下午的光有点软。\n我把豆子往窗边挪了一点，等你回来。',
      chips: [
        { label: '看看它在想什么', action: 'open-mind' },
        { label: '陪它坐会儿', action: 'quiet' },
      ],
      expression: 'soft',
      gesture: 'idle',
    });
    this.ui.spawnParticles('motes', 6);
  }

  renderStaticSetupShot(mode) {
    this.setupActive = true;
    this.ui.app.classList.add('setup-active');
    const config =
      mode === 'setup-ai'
        ? {
            configured: false,
            providerId: 'deepseek',
            baseUrl: 'https://api.deepseek.com/v1',
            model: 'deepseek-chat',
            hasKey: false,
            keyHint: '',
            encryption: null,
          }
        : {
            configured: true,
            providerId: 'deepseek',
            baseUrl: 'https://api.deepseek.com/v1',
            model: 'deepseek-chat',
            hasKey: true,
            keyHint: '••••••8f2a',
            encryption: 'os',
          };
    this.setupWizard = new SetupWizard({
      container: document.getElementById('setup-root'),
      api: this.api,
      config,
      existingStyle: null,
      mode: mode === 'setup-ai' ? 'initial' : 'style',
      required: true,
      allowSimple: true,
      onComplete: () => {},
      onCancel: () => {},
      onExit: () => {},
      onSimpleStart: () => {},
    });
    if (mode === 'setup-preview') {
      const style = inferStyleLocally(
        {
          sentence: '像雨后窗台上的一只小猫，安静地陪我把今天过完。',
          mood: 'forest',
          form: 'cat',
          voice: 'gentle',
          company: 'rain',
          flaw: 'daze',
        },
        0,
      );
      this.setupWizard.generatedStyle = style;
      this.setupWizard.step = 'preview';
      this.setupWizard.render();
    }
  }
}

function pickQuietLine() {
  return QUIET_LINES[Math.floor(Math.random() * QUIET_LINES.length)];
}

window.addEventListener('DOMContentLoaded', () => {
  const app = new PetApp();
  window.__anian = app;
  app.boot().catch((error) => {
    console.error('[app] boot failed', error);
  });
});
