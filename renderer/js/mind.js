import {
  APP_NAME,
  CATCHUP_THOUGHTS,
  DEFAULT_HABITS,
  HABIT_MISS_LINES,
  INTENTION_POOL,
  PET_REPLIES,
  QUESTIONS,
  QUIET_END_LINES,
  RELATIONSHIP_LEVELS,
  SELF_FACTS,
  SEED_DIARY,
  TEA_REPLIES,
  THOUGHTS,
} from './content.js';
import { composeReply, reflectAnswer } from './dialogue.js';
import {
  createSpeechStyle,
  describeSpeechStyle,
  learnSpeechStyle,
  normalizeSpeechStyle,
  shapeReplyForStyle,
} from './speech-style.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const CONVERSATION_LIMIT = 240;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const chance = (probability) => Math.random() < probability;
const uid = (prefix = 'id') =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

function pad(value) {
  return String(value).padStart(2, '0');
}

export function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function iso(date) {
  return date.toISOString();
}

function minutesOfDay(date) {
  return date.getHours() * 60 + date.getMinutes();
}

function parseHabitMinutes(time, fallback = 12 * 60) {
  if (typeof time !== 'string') return fallback;
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return fallback;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return fallback;
  return hours * 60 + minutes;
}

export function dayPart(date = new Date()) {
  const hour = date.getHours();
  if (hour < 5) return 'lateNight';
  if (hour < 8) return 'dawn';
  if (hour < 11) return 'morning';
  if (hour < 14) return 'noon';
  if (hour < 17) return 'afternoon';
  if (hour < 19) return 'dusk';
  if (hour < 22) return 'evening';
  return 'night';
}

function timeBucket(date = new Date()) {
  const part = dayPart(date);
  if (part === 'lateNight') return 'night';
  if (part === 'dawn') return 'morning';
  return part;
}

function truncate(text, max = 56) {
  const value = String(text || '').replace(/\s+/g, ' ').trim();
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

function formatDuration(ms) {
  const minutes = Math.max(1, Math.round(ms / MINUTE));
  if (minutes < 60) return `${minutes} 分钟`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} 个小时`;
  const days = Math.round(hours / 24);
  return `${days} 天`;
}

function cleanUserName(raw) {
  return String(raw || '')
    .replace(/[，。！？、,.!?；;：:\s]/g, '')
    .trim()
    .slice(0, 12);
}

function freshDayStats(now = new Date()) {
  return {
    date: dateKey(now),
    chats: 0,
    pets: 0,
    answers: 0,
    helps: 0,
    sharedHabits: 0,
    habitDone: 0,
    highlights: [],
    quotes: [],
  };
}

export function buildIntention(key, options = {}) {
  const def = INTENTION_POOL.find((item) => item.key === key);
  if (!def) return null;
  const stepIndex = clamp(options.stepIndex ?? 0, 0, def.steps.length - 1);
  const steps = def.steps.map((step, index) => ({
    text: step.text,
    line: step.line,
    done: index < stepIndex || (index === stepIndex && Boolean(options.finishCurrent)),
  }));
  return {
    id: key,
    key,
    title: def.title,
    motive: def.motive,
    intro: def.intro,
    ask: def.ask,
    choices: def.choices,
    tone: def.tone,
    hours: def.hours,
    steps,
    stepIndex,
    stepProgress: options.stepProgress ?? 0,
    status: 'active',
    createdAt: options.now ? iso(options.now) : iso(new Date()),
    lastTouchedAt: iso(new Date()),
    lastHelpedAt: null,
    completedAt: null,
    mentionedAt: null,
    askMentionedAt: null,
    choice: null,
    completionLine: def.completionLine,
    helperLines: def.helperLines,
  };
}

function freshDefaults(now) {
  return {
    version: 1,
    createdAt: iso(now),
    lastSeenAt: iso(now),
    lastTickAt: iso(now),
    userName: null,
    petName: '阿念',
    style: null,
    styleIntentionSeeded: false,
    affinity: 10,
    mood: 70,
    needs: {
      energy: 78,
      social: 56,
      curiosity: 72,
      comfort: 70,
    },
    traits: {
      curiosity: 0.82,
      warmth: 0.78,
      order: 0.64,
      melancholy: 0.36,
    },
    habits: DEFAULT_HABITS.map((habit) => ({
      ...habit,
      source: 'innate',
      streak: habit.streakSeed || 0,
      best: Math.max(habit.streakSeed || 0, 0),
      createdAt: iso(now),
      lastDone: null,
    })),
    habitLog: {},
    userRoutines: [],
    aiUsage: {
      date: dateKey(now),
      todayTokens: 0,
      todayPrompt: 0,
      todayCompletion: 0,
      todayCalls: 0,
      totalTokens: 0,
      totalPrompt: 0,
      totalCompletion: 0,
      totalCalls: 0,
      lastAt: null,
      lastKind: null,
    },
    intentions: [],
    questionHistory: [],
    askedQuestionIds: [],
    questionQueue: [],
    activeQuestionId: null,
    nextQuestionAt: iso(new Date(now.getTime() + 3 * HOUR)),
    nextEventAt: iso(new Date(now.getTime() + 2 * MINUTE)),
    nextThoughtAt: iso(new Date(now.getTime() + 30 * 1000)),
    nextIntentionSeedAt: iso(new Date(now.getTime() + 45 * MINUTE)),
    thoughts: [],
    memories: [],
    diary: [],
    conversation: [],
    chatStyle: createSpeechStyle(),
    highlights: [],
    dayStats: freshDayStats(now),
    stats: {
      chats: 0,
      pets: 0,
      answers: 0,
      helps: 0,
      quiet: 0,
      sharedHabits: 0,
    },
    flags: {
      onboarded: false,
      simpleMode: false,
    },
    onboarding: {
      step: 0,
      choice: null,
    },
    settings: {
      sound: true,
      thoughtsAloud: true,
      alwaysOnTop: true,
      launchAtLogin: false,
      petScale: 1,
      quietUntil: 0,
    },
    pendingHabitId: null,
    lastInteractionAt: iso(now),
    lastQuestionAt: null,
    lastSurfaceAt: null,
    lastHabitPromptAt: null,
    offlineSummaryAt: null,
  };
}

function applyHabitStatus(state, habit, status, date, now, extra = {}) {
  state.habitLog[date] = state.habitLog[date] || {};
  if (state.habitLog[date][habit.id]) return false;
  state.habitLog[date][habit.id] = {
    status,
    at: iso(now),
    ...extra,
  };
  if (status === 'done' || status === 'auto' || status === 'shared') {
    if (habit.lastDone !== date) {
      habit.streak = Math.max(0, Number(habit.streak) || 0) + 1;
      habit.lastDone = date;
      habit.best = Math.max(Number(habit.best) || 0, habit.streak);
    }
    if (state.dayStats.date === date) {
      state.dayStats.habitDone += 1;
    }
  } else if (status === 'missed') {
    habit.streak = 0;
  }
  return true;
}

function seedTodayHabits(state, now) {
  const nowMinutes = minutesOfDay(now);
  const today = dateKey(now);
  let doneCount = 0;
  for (const habit of state.habits) {
    const start = parseHabitMinutes(habit.time);
    const end = start + (habit.window || 45);
    if (nowMinutes <= end) continue;
    const didIt = Math.random() < (habit.autoChance ?? 0.75);
    applyHabitStatus(state, habit, didIt ? 'auto' : 'missed', today, now);
    if (didIt) {
      doneCount += 1;
      if (doneCount <= 2) {
        state.dayStats.highlights.push(`它自己记得「${habit.title}」。`);
      }
    }
  }
}

function chooseQuestionCandidates(state, now, count = 3) {
  const nowPart = timeBucket(now);
  const asked = new Set(state.askedQuestionIds);
  const active = state.activeQuestionId;
  let pool = QUESTIONS.filter(
    (question) =>
      !asked.has(question.id) &&
      question.id !== active &&
      (state.affinity || 0) >= (question.minAffinity || 0) &&
      (question.tags.includes('any') ||
        question.tags.some((tag) =>
          tag === 'quiet' ? true : tag === nowPart || (tag === 'night' && nowPart === 'lateNight'),
        )),
  );
  if (!pool.length) {
    pool = QUESTIONS.filter(
      (question) =>
        !asked.has(question.id) &&
        question.id !== active &&
        (state.affinity || 0) >= (question.minAffinity || 0),
    );
  }
  const scored = pool.map((question) => {
    let score = Math.random();
    if (question.tags.some((tag) => tag === nowPart || (tag === 'night' && nowPart === 'lateNight'))) {
      score += 2.5;
    }
    if (question.kind === 'deep' && (state.affinity || 0) > 30) score += 0.7;
    return { question, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, count).map((entry) => entry.question);
}

function fillQuestionQueue(state, now) {
  state.questionQueue = Array.isArray(state.questionQueue) ? state.questionQueue : [];
  state.questionQueue = state.questionQueue.filter(
    (id) =>
      !state.askedQuestionIds.includes(id) &&
      QUESTIONS.some((question) => question.id === id),
  );
  while (state.questionQueue.length < 2) {
    const candidates = chooseQuestionCandidates(state, now, 6).filter(
      (question) => !state.questionQueue.includes(question.id),
    );
    if (!candidates.length) break;
    state.questionQueue.push(candidates[0].id);
  }
}

function normalizeState(raw, now) {
  const defaults = freshDefaults(now);
  if (!raw || typeof raw !== 'object') return defaults;

  const merged = {
    ...defaults,
    ...raw,
    needs: { ...defaults.needs, ...(raw.needs || {}) },
    traits: { ...defaults.traits, ...(raw.traits || {}) },
    stats: { ...defaults.stats, ...(raw.stats || {}) },
    flags: { ...defaults.flags, ...(raw.flags || {}) },
    onboarding: { ...defaults.onboarding, ...(raw.onboarding || {}) },
    settings: { ...defaults.settings, ...(raw.settings || {}) },
    dayStats: { ...freshDayStats(now), ...(raw.dayStats || {}) },
  };

  const rawHabits = Array.isArray(raw.habits) ? raw.habits : [];
  if (rawHabits.length) {
    merged.habits = rawHabits
      .map((habit) => {
        const base = DEFAULT_HABITS.find((item) => item.id === habit.id);
        if (!base && !habit.title) return null;
        return {
          ...(base || {}),
          ...habit,
          streak: Number(habit.streak ?? base?.streakSeed ?? 0),
          best: Number(habit.best ?? base?.streakSeed ?? 0),
        };
      })
      .filter(Boolean);
  }

  merged.habitLog =
    raw.habitLog && typeof raw.habitLog === 'object' && !Array.isArray(raw.habitLog)
      ? raw.habitLog
      : {};

  merged.userRoutines = Array.isArray(raw.userRoutines)
    ? raw.userRoutines
        .filter((routine) => routine && typeof routine === 'object')
        .map((routine) => ({
          ...routine,
          title: String(routine.title || '').slice(0, 24),
          time: String(routine.time || '09:00'),
          lastDoneDate: routine.lastDoneDate || null,
          linkedHabitId: routine.linkedHabitId || null,
        }))
    : [];

  const usageDefaults = freshDefaults(now).aiUsage;
  merged.aiUsage = { ...usageDefaults, ...(raw.aiUsage && typeof raw.aiUsage === 'object' ? raw.aiUsage : {}) };
  if (merged.aiUsage.date !== dateKey(now)) {
    merged.aiUsage.date = dateKey(now);
    merged.aiUsage.todayTokens = 0;
    merged.aiUsage.todayPrompt = 0;
    merged.aiUsage.todayCompletion = 0;
    merged.aiUsage.todayCalls = 0;
  }

  merged.intentions = Array.isArray(raw.intentions)
    ? raw.intentions
        .filter((intention) => intention && typeof intention === 'object')
        .map((intention) => ({
          ...intention,
          steps: Array.isArray(intention.steps) ? intention.steps : [],
          stepIndex: clamp(Number(intention.stepIndex) || 0, 0, Math.max(0, (intention.steps?.length || 1) - 1)),
          stepProgress: clamp(Number(intention.stepProgress) || 0, 0, 1),
          status: intention.status || 'active',
        }))
    : [];

  merged.questionHistory = Array.isArray(raw.questionHistory) ? raw.questionHistory : [];
  merged.askedQuestionIds = Array.isArray(raw.askedQuestionIds) ? raw.askedQuestionIds : [];
  merged.questionQueue = Array.isArray(raw.questionQueue) ? raw.questionQueue : [];
  merged.thoughts = Array.isArray(raw.thoughts) ? raw.thoughts : [];
  merged.memories = Array.isArray(raw.memories) ? raw.memories : [];
  merged.diary = Array.isArray(raw.diary) ? raw.diary : [];
  merged.conversation = Array.isArray(raw.conversation) ? raw.conversation : [];
  merged.chatStyle = normalizeSpeechStyle(raw.chatStyle);
  if (!merged.chatStyle.samples && merged.conversation.length) {
    let learned = createSpeechStyle();
    for (const message of merged.conversation) {
      if (message.role === 'user' && message.text) {
        learned = learnSpeechStyle(learned, message.text, now);
      }
    }
    merged.chatStyle = learned;
  }
  merged.highlights = Array.isArray(raw.highlights) ? raw.highlights : [];

  // A clock change or an old save should never make the little person live in the future.
  const lastSeen = Date.parse(merged.lastSeenAt);
  if (!Number.isFinite(lastSeen) || lastSeen > now.getTime() + 5 * MINUTE) {
    merged.lastSeenAt = iso(now);
  }
  if (!merged.createdAt) merged.createdAt = iso(now);
  if (!merged.dayStats.date) merged.dayStats.date = dateKey(now);
  merged.settings.petScale = clamp(Number(merged.settings.petScale) || 1, 0.8, 1.5);

  return merged;
}

export function createInitialState(now = new Date()) {
  const state = freshDefaults(now);
  state.intentions = [
    buildIntention('bean', {
      stepIndex: 1,
      stepProgress: 0.18,
      now,
    }),
    buildIntention('note', {
      stepIndex: 0,
      stepProgress: 0.42,
      now,
    }),
  ].filter(Boolean);

  state.memories = [
    ...SELF_FACTS.sort(() => Math.random() - 0.5)
      .slice(0, 4)
      .map((text) => ({
        id: uid('mem'),
        text,
        kind: 'self',
        at: iso(now),
      })),
    {
      id: uid('mem'),
      text: '我搬来这张桌子的第一天，窗台的光比我想的亮。',
      kind: 'self',
      at: iso(now),
    },
  ];

  const yesterday = new Date(now.getTime() - DAY);
  state.diary = [
    {
      id: uid('diary'),
      date: dateKey(yesterday),
      title: SEED_DIARY.title,
      text: SEED_DIARY.text,
      at: iso(yesterday),
      seeded: true,
    },
  ];

  seedTodayHabits(state, now);
  fillQuestionQueue(state, now);
  return state;
}

export class Mind {
  constructor(rawState, now = new Date(), options = {}) {
    this.isFresh = !rawState;
    this.state = rawState ? normalizeState(rawState, now) : createInitialState(now);
    this._listeners = new Set();
    this._lastTick = now.getTime();
    this._speechThisTick = false;
    this._petCombo = { count: 0, at: 0 };
    this._pendingMilestones = [];
    this._milestonesSeen = new Set();
    this._offline = null;
    this._quietTimer = null;
    this.catchup = null;

    if (!this.isFresh && !this.state.demo) {
      this._boot(now);
    } else {
      this.state.lastTickAt = iso(now);
      this.state.lastSeenAt = iso(now);
      this._lastTick = now.getTime();
    }
    fillQuestionQueue(this.state, now);
    this.state.activeQuestionId = this._validActiveQuestionId();
  }

  _validActiveQuestionId() {
    const id = this.state.activeQuestionId;
    if (!id) return null;
    const question = this.state.questionHistory.find((item) => item.id === id);
    if (!question || question.answer || question.shelved) return null;
    return id;
  }

  _boot(now) {
    const lastSeen = Date.parse(this.state.lastSeenAt);
    const awayMs = Number.isFinite(lastSeen) ? clamp(now.getTime() - lastSeen, 0, 72 * HOUR) : 0;

    this._ensureDay(now);
    this._settlePastHabits(now);
    this._regenerateNeeds(awayMs, now);

    if (this.state.flags.onboarded && awayMs > 15 * MINUTE) {
      const before = this.state.intentions.map((intention) => ({
        id: intention.id,
        stepIndex: intention.stepIndex,
        status: intention.status,
      }));
      this._advanceIntentionTime(awayMs, now, { offline: true });
      this._buildCatchup(awayMs, before, now);
    } else {
      this._advanceIntentionTime(awayMs, now, { offline: true });
    }

    this._lastTick = now.getTime();
    this.state.lastTickAt = iso(now);
    this.state.lastSeenAt = iso(now);
    this._appendThought(
      pick([
        '重新坐回窗台，杯子还在原来的位置。',
        '回来了。桌面上有一层很薄的光。',
        '我刚刚好像在想一件很重要的事，现在忘了。',
      ]),
      'observation',
      now,
    );
  }

  onEvent(listener) {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  _emit(event) {
    for (const listener of this._listeners) {
      try {
        listener(event);
      } catch (error) {
        console.error('[mind] listener failed', error);
      }
    }
  }

  _changed(reason = 'update') {
    this._emit({ type: 'changed', reason });
  }

  _touch(now = new Date()) {
    this.state.lastInteractionAt = iso(now);
  }

  _regenerateNeeds(elapsedMs, now) {
    const minutes = clamp(elapsedMs / MINUTE, 0, 72 * 60);
    if (minutes <= 0) return;
    const hour = now.getHours();
    const night = hour >= 23 || hour < 7;
    this.state.needs.energy = clamp(
      this.state.needs.energy + (night ? 0.045 : -0.012) * minutes,
      0,
      100,
    );
    this.state.needs.social = clamp(this.state.needs.social - 0.022 * minutes, 5, 100);
    this.state.needs.curiosity = clamp(this.state.needs.curiosity + 0.014 * minutes, 0, 100);
    this.state.needs.comfort = clamp(this.state.needs.comfort - 0.009 * minutes, 0, 100);
    this._recomputeMood();
  }

  _recomputeMood() {
    const n = this.state.needs;
    const target =
      n.comfort * 0.34 +
      n.energy * 0.26 +
      n.social * 0.18 +
      n.curiosity * 0.12 +
      this.state.affinity * 0.1;
    const current = Number.isFinite(this.state.mood) ? this.state.mood : target;
    this.state.mood = clamp(Math.round(current * 0.72 + target * 0.28), 0, 100);
  }

  _ensureDay(now) {
    const today = dateKey(now);
    if (!this.state.dayStats || this.state.dayStats.date !== today) {
      if (this.state.dayStats && this.state.flags.onboarded) {
        this._writeDiary(this.state.dayStats, now);
      }
      this.state.dayStats = freshDayStats(now);
      this.state.highlights = [];
    }
    this.state.dayStats.date = today;
    if (this.state.aiUsage && this.state.aiUsage.date !== today) {
      this.state.aiUsage.date = today;
      this.state.aiUsage.todayTokens = 0;
      this.state.aiUsage.todayPrompt = 0;
      this.state.aiUsage.todayCompletion = 0;
      this.state.aiUsage.todayCalls = 0;
    }
  }

  _writeDiary(stats, now) {
    if (!stats || !stats.date) return null;
    if (this.state.diary.some((entry) => entry.date === stats.date)) return null;
    const doneCount = Object.values(this.state.habitLog[stats.date] || {}).filter((entry) =>
      ['done', 'auto', 'shared'].includes(entry.status),
    ).length;
    const highlight =
      stats.highlights?.[stats.highlights.length - 1] ||
      this.state.highlights?.[this.state.highlights.length - 1] ||
      null;
    const quote = stats.quotes?.[stats.quotes.length - 1] || null;
    const noInteraction = !stats.chats && !stats.pets && !stats.answers && !stats.helps;

    const quietOpeners = [
      '今天很安静。安静得能听见杯子里的水晃了一下。',
      '今天几乎没有人说话。我把窗台擦了两遍。',
      '今天的太阳走得很慢。我看了它很久。',
    ];
    const openers = [
      '今天的光比昨天软一点。',
      '今天过得不算快，但我记住了几个很小的瞬间。',
      '今天我把袖子卷起来了，好像这样就能多做一点事。',
      '今天有几段时间，我觉得桌角这里很像一个家。',
    ];
    let text = noInteraction ? pick(quietOpeners) : pick(openers);
    if (doneCount > 0) {
      text += ` 我做了 ${doneCount} 件自己的小事`;
      if (stats.sharedHabits) text += `，其中 ${stats.sharedHabits} 件有你陪着`;
      text += '。';
    }
    if (highlight) {
      text += ` 最想留下的是：${truncate(highlight, 48)}`;
      if (!/[。！？]$/.test(text)) text += '。';
    }
    if (quote) {
      text += ` 你说“${truncate(quote, 34)}”，我把它夹在本子最后。`;
    }
    const closings = noInteraction
      ? ['明天也这样过，也可以。', '我把今天折好，放在杯子下面。', '没有发生什么，也算发生了一天。']
      : [
          '关灯之前，我跟今天说了一声“可以了”。',
          '明天要是也有这样一小段，就好了。',
          '我把今天收进本子里。纸有一点鼓。',
        ];
    text += ` ${pick(closings)}`;

    const entry = {
      id: uid('diary'),
      date: stats.date,
      title: noInteraction ? '安静的一天' : '窗台记',
      text,
      at: iso(now),
    };
    this.state.diary.unshift(entry);
    this.state.diary = this.state.diary.slice(0, 30);
    return entry;
  }

  _settlePastHabits(now) {
    const today = dateKey(now);
    const nowMinutes = minutesOfDay(now);
    for (const habit of this.state.habits) {
      if (this.state.habitLog[today]?.[habit.id]) continue;
      const start = parseHabitMinutes(habit.time);
      const end = start + (habit.window || 45);
      if (nowMinutes <= end) continue;
      const didIt = Math.random() < (habit.autoChance ?? 0.75);
      applyHabitStatus(this.state, habit, didIt ? 'auto' : 'missed', today, now);
    }
  }

  async _maybeHabit(now, context) {
    if (!this.state.flags.onboarded) return false;
    if (!context.allowSpeech) return false;
    if (this.state.pendingHabitId) return false;
    if (this._speechThisTick) return false;
    const lastPrompt = Date.parse(this.state.lastHabitPromptAt || 0);
    if (Number.isFinite(lastPrompt) && now.getTime() - lastPrompt < 3 * MINUTE) return false;

    const today = dateKey(now);
    const nowMinutes = minutesOfDay(now);
    const candidates = this.state.habits.filter((habit) => {
      if (this.state.habitLog[today]?.[habit.id]) return false;
      const start = parseHabitMinutes(habit.time);
      return nowMinutes >= start && nowMinutes <= start + (habit.window || 45);
    });
    if (!candidates.length) return false;

    const habit = candidates[0];
    if (habit.invite) {
      this.state.lastHabitPromptAt = iso(now);
      this.state.pendingHabitId = habit.id;
      this._speechThisTick = true;
      this._emit({
        type: 'habit',
        habit: { ...habit },
        text: habit.inviteLine || `到点了，我要去${habit.title}。你要一起吗？`,
        chips: [
          { label: '一起', action: 'habit-join', value: habit.id },
          { label: '你去吧', action: 'habit-solo', value: habit.id },
        ],
        emotion: 'curious',
        gesture: 'tilt',
      });
      return true;
    }

    const didIt = chance(habit.autoChance ?? 0.75);
    applyHabitStatus(this.state, habit, didIt ? 'auto' : 'missed', today, now);
    this.state.lastHabitPromptAt = iso(now);
    this._recomputeMood();
    if (didIt) {
      this.state.dayStats.highlights.push(habit.afterLine);
      this._appendThought(habit.afterLine, 'observation', now);
    } else {
      this._appendThought(pick(HABIT_MISS_LINES), 'worry', now);
    }
    this._changed('habit');
    return false;
  }

  async _maybeSeedIntention(now) {
    if (!this.state.flags.onboarded) return;
    const active = this.state.intentions.filter((intention) => intention.status === 'active');
    if (active.length >= 2) return;
    if (this.state.style?.intention && !this.state.styleIntentionSeeded) {
      const intention = this._makeStyleIntention(now);
      if (intention) {
        this.state.intentions.unshift(intention);
        this.state.styleIntentionSeeded = true;
        this.state.nextIntentionSeedAt = iso(new Date(now.getTime() + 90 * MINUTE));
        this._appendThought(
          `我给自己找了一个小打算：${intention.title}。是长成现在这个样子之后才想到的。`,
          'idea',
          now,
        );
        this._changed('intention-seed');
        return;
      }
    }
    const nextSeed = Date.parse(this.state.nextIntentionSeedAt || 0);
    if (Number.isFinite(nextSeed) && now.getTime() < nextSeed) return;
    const used = new Set(this.state.intentions.map((intention) => intention.key));
    const available = INTENTION_POOL.filter((definition) => !used.has(definition.key));
    if (!available.length) return;
    const definition = pick(available);
    const intention = buildIntention(definition.key, { stepIndex: 0, stepProgress: 0, now });
    if (!intention) return;
    this.state.intentions.unshift(intention);
    this.state.nextIntentionSeedAt = iso(new Date(now.getTime() + 90 * MINUTE));
    this._appendThought(
      `我又给自己找了一个小打算：${intention.title}。先不声张。`,
      'idea',
      now,
    );
    this._changed('intention-seed');
    if (this.state.flags.onboarded && this.state.settings.thoughtsAloud) {
      this._pendingMilestones.push({
        kind: 'seed',
        intention,
        text: `我刚刚给自己找了个新打算：${intention.title}。`,
      });
    }
  }

  _advanceIntentionTime(elapsedMs, now, { offline = false } = {}) {
    const hours = clamp(elapsedMs / HOUR, 0, 72);
    if (hours <= 0) return;
    for (const intention of this.state.intentions) {
      if (intention.status !== 'active') continue;
      if (!Array.isArray(intention.steps) || !intention.steps.length) continue;
      const hoursNeeded = Math.max(1, Number(intention.hours) || 12);
      const stepUnitsPerHour = intention.steps.length / hoursNeeded;
      const delta = hours * stepUnitsPerHour * (offline ? 0.62 : 0.8);
      this._applyIntentionDelta(intention, delta, now, { offline });
    }
    this._maybeSeedIntention(now);
  }

  _applyIntentionDelta(intention, delta, now, { offline = false } = {}) {
    if (!delta || intention.status !== 'active') return;
    const total = intention.steps.length;
    let position = intention.stepIndex + intention.stepProgress + delta;
    let completedSteps = 0;
    let completedIntention = false;

    while (intention.stepIndex < total && position >= intention.stepIndex + 1) {
      const step = intention.steps[intention.stepIndex];
      if (step) {
        step.done = true;
        completedSteps += 1;
        step.doneAt = iso(now);
        if (offline) {
          this._offlineSteps = this._offlineSteps || [];
          this._offlineSteps.push({ intention, step });
        } else {
          this._pendingMilestones.push({ kind: 'step', intention, step });
          this._appendThought(step.line, 'observation', now);
        }
        this.state.dayStats.highlights.push(step.line);
        if (this.state.dayStats.highlights.length > 12) this.state.dayStats.highlights.shift();
      }
      intention.stepIndex += 1;
      intention.stepProgress = 0;
      intention.lastTouchedAt = iso(now);
      if (intention.stepIndex >= total) {
        intention.status = 'completed';
        intention.completedAt = iso(now);
        intention.stepProgress = 0;
        completedIntention = true;
        this.state.affinity = clamp(this.state.affinity + 1.6, 0, 100);
        this._remember(
          `「${intention.title}」完成了。${truncate(intention.completionLine, 42)}`,
          'shared',
          now,
        );
        this.state.dayStats.highlights.push(
          `「${intention.title}」有了结果。${truncate(intention.completionLine, 36)}`,
        );
        this.state.nextIntentionSeedAt = iso(new Date(now.getTime() + 50 * MINUTE));
        if (offline) {
          this._offlineCompletions = this._offlineCompletions || [];
          this._offlineCompletions.push(intention);
        } else {
          this._pendingMilestones.push({ kind: 'complete', intention });
          this._emit({
            type: 'celebrate',
            intention,
            text: intention.completionLine,
          });
          this._appendThought(intention.completionLine, 'idea', now);
        }
        break;
      }
    }

    if (intention.status === 'active') {
      intention.stepProgress = clamp(position - intention.stepIndex, 0, 0.999);
    }

    this._recomputeMood();
    if (completedSteps || completedIntention) {
      this._changed('intention-progress');
    }
  }

  _appendThought(text, kind = 'observation', now = new Date()) {
    if (!text) return null;
    const thought = {
      id: uid('thought'),
      text: String(text).trim(),
      kind,
      at: iso(now),
    };
    this.state.thoughts.unshift(thought);
    this.state.thoughts = this.state.thoughts.slice(0, 80);
    return thought;
  }

  _remember(text, kind = 'shared', now = new Date()) {
    if (!text) return null;
    const clean = String(text).trim();
    if (!clean) return null;
    const duplicate = this.state.memories.find((memory) => memory.text === clean);
    if (duplicate) return duplicate;
    const memory = {
      id: uid('mem'),
      text: clean,
      kind,
      at: iso(now),
    };
    this.state.memories.unshift(memory);
    this.state.memories = this.state.memories.slice(0, 80);
    return memory;
  }

  _makeThought(now) {
    const pools = [];
    const bucket = timeBucket(now);
    if (THOUGHTS[bucket]) pools.push(...THOUGHTS[bucket].map((text) => ({ text, kind: 'observation' })));
    if (this.state.needs.energy < 35) {
      pools.push(...THOUGHTS.lowEnergy.map((text) => ({ text, kind: 'body' })));
    }
    if (this.state.needs.social < 38) {
      pools.push(...THOUGHTS.lowSocial.map((text) => ({ text, kind: 'want' })));
    }
    if (this.state.needs.comfort < 38) {
      pools.push(...THOUGHTS.lowComfort.map((text) => ({ text, kind: 'worry' })));
    }
    if (this.state.needs.curiosity > 68) {
      pools.push(...THOUGHTS.highCuriosity.map((text) => ({ text, kind: 'question' })));
    }
    if (this.state.affinity > 38) {
      pools.push(...THOUGHTS.loved.map((text) => ({ text, kind: 'warm' })));
    }
    pools.push(...THOUGHTS.self.map((text) => ({ text, kind: 'self' })));

    const userMemories = this.state.memories.filter((memory) => memory.kind === 'user');
    const liked = userMemories.map((memory) => /喜欢(.+)/.exec(memory.text)).find(Boolean);
    if (userMemories.length && chance(0.22)) {
      pools.push(
        ...THOUGHTS.aboutUser.map((text) => ({
          text: text
            .replaceAll('{name}', this.state.userName || '你')
            .replaceAll('{like}', liked ? truncate(liked[1], 18) : '一些小事'),
          kind: 'memory',
        })),
      );
    }

    const activeIntentions = this.state.intentions.filter((intention) => intention.status === 'active');
    if (activeIntentions.length && chance(0.45)) {
      const intention = pick(activeIntentions);
      const currentStep = intention.steps[intention.stepIndex];
      const options = [
        `「${intention.title}」这件事，今天只往前挪了一点点。一点点也算。`,
        currentStep
          ? `我现在卡在「${truncate(currentStep.text, 18)}」上。不是不会，是想慢一点。`
          : '',
        `${intention.motive}这个念头，还在。`,
        `等会儿要给「${intention.title}」留一点时间。`,
      ].filter(Boolean);
      pools.push(...options.map((text) => ({ text, kind: 'idea' })));
    }

    if (this.state.activeQuestionId) {
      pools.push(...THOUGHTS.aboutQuestions.map((text) => ({ text, kind: 'question' })));
    }

    const stylePhrases = this.state.style?.catchphrases;
    if (Array.isArray(stylePhrases) && stylePhrases.length && chance(0.28)) {
      pools.push(...stylePhrases.map((text) => ({ text, kind: 'voice' })));
    }

    const recent = new Set(this.state.thoughts.slice(0, 6).map((thought) => thought.text));
    const candidates = pools.filter((thought) => thought.text && !recent.has(thought.text));
    const chosen = pick(candidates.length ? candidates : pools.length ? pools : [{ text: '我在。', kind: 'warm' }]);
    return this._appendThought(chosen.text, chosen.kind, now);
  }

  _maybeGenerateThought(now) {
    const nextAt = Date.parse(this.state.nextThoughtAt || 0);
    if (Number.isFinite(nextAt) && now.getTime() < nextAt) return null;
    this.state.nextThoughtAt = iso(new Date(now.getTime() + (45 + Math.random() * 55) * 1000));
    return this._makeThought(now);
  }

  _pickQuestionForAsking(now) {
    fillQuestionQueue(this.state, now);
    const nextId = this.state.questionQueue.shift();
    if (!nextId) return null;
    const definition = QUESTIONS.find((question) => question.id === nextId);
    if (!definition) return null;
    const history = {
      id: definition.id,
      text: definition.text,
      kind: definition.kind,
      askedAt: iso(now),
      answeredAt: null,
      answer: null,
      shelved: false,
    };
    this.state.questionHistory.unshift(history);
    this.state.questionHistory = this.state.questionHistory.slice(0, 80);
    this.state.askedQuestionIds.push(definition.id);
    this.state.activeQuestionId = definition.id;
    this.state.lastQuestionAt = iso(now);
    this.state.nextQuestionAt = iso(new Date(now.getTime() + (25 + Math.random() * 25) * MINUTE));
    fillQuestionQueue(this.state, now);
    this._appendThought(`问出口了：${definition.text}`, 'question', now);
    this._changed('question-ask');
    return history;
  }

  getActiveQuestion() {
    if (!this.state.activeQuestionId) return null;
    return (
      this.state.questionHistory.find(
        (question) => question.id === this.state.activeQuestionId && !question.answer && !question.shelved,
      ) || null
    );
  }

  _emitQuestion(now) {
    const question = this._pickQuestionForAsking(now);
    if (!question) return null;
    this._speechThisTick = true;
    this._emit({
      type: 'question',
      question: { ...question },
      text: question.text,
      chips: [
        { label: '回答它', action: 'answer-inline', value: question.id },
        { label: '先收着', action: 'shelve-question', value: question.id },
      ],
      emotion: 'curious',
      gesture: 'tilt',
    });
    return question;
  }

  async _maybeAsk(now, context) {
    if (!this.state.flags.onboarded) return false;
    if (!context.allowSpeech) return false;
    if (this.getActiveQuestion()) return false;
    if (this._speechThisTick) return false;
    if (!context.userPresent) return false;
    const nextAt = Date.parse(this.state.nextQuestionAt || 0);
    if (Number.isFinite(nextAt) && now.getTime() < nextAt) return false;
    this._emitQuestion(now);
    return true;
  }

  _maybeAmbient(now, context) {
    if (!this.state.flags.onboarded) return false;
    if (!context.allowSpeech) return false;
    if (this._speechThisTick) return false;
    if (this.state.pendingHabitId) return false;
    const nextAt = Date.parse(this.state.nextEventAt || 0);
    if (Number.isFinite(nextAt) && now.getTime() < nextAt) return false;
    this.state.nextEventAt = iso(new Date(now.getTime() + (150 + Math.random() * 180) * 1000));

    const milestone = this._pendingMilestones.shift();
    if (milestone) {
      this._speechThisTick = true;
      const text =
        milestone.kind === 'complete'
          ? milestone.intention.completionLine
          : milestone.kind === 'seed'
            ? milestone.text
            : milestone.step.line;
      this._emit({
        type: milestone.kind === 'complete' ? 'intention-complete' : 'speech',
        source: 'intention',
        text,
        aside:
          milestone.kind === 'complete'
            ? '它把两只手放在膝盖上，很认真地看了一会儿窗台。'
            : undefined,
        emotion: milestone.kind === 'complete' ? 'happy' : 'thinking',
        gesture: milestone.kind === 'complete' ? 'sparkle' : 'tilt',
        chips:
          milestone.kind === 'complete'
            ? [{ label: '太好了', action: 'send', value: '太好了，恭喜你' }]
            : undefined,
      });
      return true;
    }

    if (chance(0.26)) {
      const thought = this._makeThought(now);
      if (thought) {
        this._speechThisTick = true;
        this.state.lastSurfaceAt = iso(now);
        this._emit({
          type: 'speech',
          source: 'thought',
          kind: 'thought',
          text: thought.text,
          emotion: 'soft',
          gesture: 'idle',
        });
        return true;
      }
    }

    const thought = this._makeThought(now);
    if (thought && thought.kind === 'idea' && chance(0.4)) {
      this._speechThisTick = true;
      this._emit({
        type: 'speech',
        source: 'thought',
        kind: 'thought',
        text: thought.text,
        emotion: 'thinking',
        gesture: 'tilt',
      });
      return true;
    }

    const pool = [
      '今天的光有点软。我刚刚看了一会儿窗外。',
      '杯子里的水凉了。我还没舍得倒掉。',
      '你忙你的。我就在这儿。',
      '我刚刚想到一个很小的问题，又忘了。',
      '如果今天有一件小事值得记住，会是什么呢。',
    ];
    this._speechThisTick = true;
    this._emit({
      type: 'speech',
      source: 'thought',
      kind: 'thought',
      text: pick(pool),
      emotion: 'soft',
      gesture: 'idle',
    });
    return true;
  }

  tick(now = new Date(), context = {}) {
    this._speechThisTick = false;
    const nowMs = now.getTime();
    const elapsed = clamp(nowMs - this._lastTick, 0, 6 * HOUR);
    this._lastTick = nowMs;
    this.state.lastTickAt = iso(now);

    this._ensureDay(now);
    this._regenerateNeeds(elapsed, now);
    this._settlePastHabits(now);
    this._advanceIntentionTime(elapsed, now);

    this._maybeGenerateThought(now);
    this._recomputeMood();

    const allowSpeech =
      this.state.flags.onboarded &&
      context.userPresent !== false &&
      !context.overlayOpen &&
      !context.quiet &&
      !context.bubbleBusy &&
      !context.typing &&
      this.state.settings.thoughtsAloud &&
      (this.state.settings.quietUntil || 0) < nowMs;

    const speakContext = {
      ...context,
      allowSpeech,
    };

    if (allowSpeech) {
      this._maybeHabit(now, speakContext);
      this._maybeAsk(now, speakContext);
      this._maybeAmbient(now, speakContext);
    }

    if (this.state.pendingHabitId) {
      const pendingAt = Date.parse(this.state.lastHabitPromptAt || 0);
      if (!Number.isFinite(pendingAt) || nowMs - pendingAt > 15 * MINUTE) {
        this.state.pendingHabitId = null;
      }
    }

    this._recomputeMood();
    return this.state;
  }

  _buildCatchup(awayMs, before, now) {
    const after = this.state.intentions;
    const completed = (this._offlineCompletions || []).filter(Boolean);
    const steps = this._offlineSteps || [];
    const doneHabits = Object.entries(this.state.habitLog[dateKey(now)] || {})
      .filter(([, entry]) => ['done', 'auto', 'shared'].includes(entry.status))
      .map(([id]) => this.state.habits.find((habit) => habit.id === id))
      .filter(Boolean);
    const duration = formatDuration(awayMs);
    const lines = ['你回来啦。'];

    if (completed.length) {
      const latest = completed[completed.length - 1];
      lines.push(`「${latest.title}」有结果了。${truncate(latest.completionLine, 44)}`);
    } else if (steps.length) {
      const latest = steps[steps.length - 1];
      lines.push(`你不在的 ${duration}，我把「${latest.intention.title}」往前挪了一点。`);
    } else if (awayMs > 3 * HOUR) {
      lines.push(`你不在的 ${duration}，我大部分时间都在窗边。`);
    } else {
      lines.push(`你不在的 ${duration}，我把桌子又看了一遍。`);
    }

    if (doneHabits.length && awayMs > 45 * MINUTE) {
      lines.push(
        doneHabits.length > 1
          ? `也做完了 ${doneHabits.length} 件自己的小事。`
          : `也记得去${doneHabits[0].title.replace(/^给自己/, '').replace(/^把/, '')}。`,
      );
    }

    lines.push(pick(CATCHUP_THOUGHTS));
    this.catchup = {
      text: lines.join('\n'),
      emotion: 'soft',
      gesture: 'idle',
      at: iso(now),
    };
    this.state.offlineSummaryAt = iso(now);
    if (completed.length) {
      this._emit({ type: 'celebrate', intention: completed[completed.length - 1] });
    }
  }

  consumeCatchup() {
    const value = this.catchup;
    this.catchup = null;
    return value;
  }

  _onboardingNameLine() {
    return this.state.userName ? this.state.userName : '你';
  }

  setUserName(name, now = new Date()) {
    const clean = cleanUserName(name);
    if (!clean) return null;
    this.state.userName = clean;
    this._remember(`你的名字是${clean}。我在心里念了两遍。`, 'user', now);
    this._touch(now);
    this._changed('name');
    return clean;
  }

  _makeStyleIntention(now = new Date()) {
    const source = this.state.style?.intention;
    if (!source || !source.title || !Array.isArray(source.steps) || source.steps.length < 2) {
      return null;
    }
    const steps = source.steps.slice(0, 4).map((step) => ({
      text: String(step.text || '').slice(0, 30),
      line: String(step.line || `我把「${String(step.text || '').slice(0, 24)}」做完了。`).slice(0, 90),
      done: false,
    }));
    if (!steps.length) return null;
    return {
      id: `style-intent-${Date.now().toString(36)}`,
      key: 'style-intent',
      title: String(source.title).slice(0, 30),
      motive: String(source.motive || this.state.style.tagline || '想给自己找一点小事做。').slice(0, 90),
      intro: String(source.motive || '这是长成现在这个样子之后，想认真做的一件小事。').slice(0, 90),
      ask: '你愿意偶尔问问我，这件事做到哪儿了吗？',
      choices: ['好啊', '你自己慢慢来'],
      tone: 'moss',
      hours: 10,
      steps,
      stepIndex: 0,
      stepProgress: 0,
      status: 'active',
      createdAt: iso(now),
      lastTouchedAt: iso(now),
      lastHelpedAt: null,
      completedAt: null,
      mentionedAt: null,
      askMentionedAt: null,
      choice: null,
      completionLine: '这件事做完了。没有多盛大，但我把它放进了自己的口袋里。',
      helperLines: [
        '谢谢。你搭手的时候，这件事就不只是我的了。',
        '我本来想自己慢慢做的。不过有人陪，感觉也不错。',
        '你帮我的时候，我偷偷记住了。',
      ],
    };
  }

  _makeStyleHabit(now = new Date()) {
    const source = this.state.style?.habit;
    if (!source || !source.title) return null;
    const timeByHint = {
      morning: '08:50',
      midday: '12:30',
      afternoon: '15:20',
      dusk: '18:10',
      evening: '20:30',
      night: '22:40',
    };
    const time = timeByHint[source.timeHint] || '15:20';
    return {
      id: `style-habit-${Date.now().toString(36)}`,
      title: String(source.title).slice(0, 28),
      time,
      window: 55,
      icon: 'spark',
      ritual: String(source.ritual || '这是属于它自己的、很小的一件事。').slice(0, 90),
      invite: true,
      autoChance: 0.88,
      streakSeed: 0,
      streak: 0,
      best: 0,
      source: 'style',
      createdAt: iso(now),
      lastDone: null,
      inviteLine: `到 ${time} 了。我要去${String(source.title).slice(0, 28)}。你要一起吗？`,
      sharedLine: '那我把动作放慢一点，让你看得清。',
      afterLine: `做完了${String(source.title).slice(0, 24)}。这件小事现在是我的了。`,
    };
  }

  applyStyle(style, options = {}) {
    if (!style || typeof style !== 'object') return null;
    const now = options.now ? new Date(options.now) : new Date();
    this.state.style = JSON.parse(JSON.stringify(style));
    this.state.petName = String(style.name || this.state.petName || '阿念').slice(0, 12);
    this.state.styleIntentionSeeded = false;

    if (options.fresh) {
      this.state.habits = this.state.habits.filter((habit) => habit.id !== 'hum');
      this.state.intentions = this.state.intentions.filter(
        (intention) => !(intention.key === 'note' && intention.status === 'active'),
      );
    }

    const customHabit = this._makeStyleHabit(now);
    if (customHabit) {
      const existingStyleHabit = this.state.habits.find((habit) => habit.source === 'style');
      if (existingStyleHabit) {
        Object.assign(existingStyleHabit, {
          title: customHabit.title,
          time: customHabit.time,
          window: customHabit.window,
          ritual: customHabit.ritual,
          inviteLine: customHabit.inviteLine,
          sharedLine: customHabit.sharedLine,
          afterLine: customHabit.afterLine,
        });
      } else {
        this.state.habits.push(customHabit);
      }
    }

    const assistant = this.getAssistant();
    for (const habit of this.state.habits) {
      if (habit.source !== 'assist') continue;
      const routine = this.state.userRoutines.find(
        (item) => item.linkedHabitId === habit.id,
      );
      if (routine) {
        habit.inviteLine = `${assistant.checkIn}\n${assistant.duty} 你说过想「${routine.title}」，我陪你一起。`;
      }
    }

    const activeCount = this.state.intentions.filter((intention) => intention.status === 'active').length;
    if (style.intention && activeCount < 2) {
      const customIntention = this._makeStyleIntention(now);
      if (customIntention) {
        this.state.intentions.unshift(customIntention);
        this.state.styleIntentionSeeded = true;
      }
    }

    this._remember(
      `它给自己选了一个名字：${this.state.petName}。${String(style.tagline || '').slice(0, 48)}`,
      'self',
      now,
    );
    this._changed('style');
    return this.state.style;
  }

  getPetName() {
    return this.state.petName || '阿念';
  }

  getStylePhrase() {
    const phrases = this.state.style?.catchphrases;
    if (!Array.isArray(phrases) || !phrases.length) return null;
    return pick(phrases);
  }

  setOnboardingStep(step, choice = null) {
    this.state.onboarding.step = step;
    if (choice !== null) this.state.onboarding.choice = choice;
    this._changed('onboarding');
  }

  finishOnboarding(now = new Date()) {
    this.state.flags.onboarded = true;
    this.state.onboarding.step = 99;
    this.state.nextQuestionAt = iso(new Date(now.getTime() + 45 * 1000));
    this.state.nextEventAt = iso(new Date(now.getTime() + 3 * MINUTE));
    this.state.nextThoughtAt = iso(new Date(now.getTime() + 30 * 1000));
    this.state.nextIntentionSeedAt = iso(new Date(now.getTime() + 90 * MINUTE));
    this._touch(now);
    this._changed('onboarded');
  }

  chooseBean(choice, now = new Date()) {
    const bean = this.state.intentions.find((intention) => intention.key === 'bean');
    if (bean) {
      bean.choice = choice;
      const step = bean.steps[bean.stepIndex];
      if (step && !step.done) {
        step.done = true;
        step.doneAt = iso(now);
        bean.stepProgress = 0;
        bean.stepIndex = clamp(bean.stepIndex + 1, 0, bean.steps.length - 1);
        bean.lastTouchedAt = iso(now);
        this.state.dayStats.highlights.push(
          choice === 'round'
            ? '我们一起挑了一颗圆豆子。'
            : choice === 'wrinkled'
              ? '我们一起挑了一颗有点皱的豆子。'
              : '我挑了一颗最不起眼的豆子。',
        );
        this._changed('intention');
      }
      const text =
        choice === 'round'
          ? '圆一点的。好，听起来很稳妥。我会把它放在杯子最中间。'
          : choice === 'wrinkled'
            ? '有点皱的。好。皱皱的豆子，也许更知道怎么长大。'
            : '好吧，那我自己挑。\n我可能会挑一颗最不起眼的。';
      this._remember(`我们一起挑了豆子：${choice === 'round' ? '圆一点的' : choice === 'wrinkled' ? '有点皱的' : '它自己挑的'}。`, 'shared', now);
      return text;
    }
    return '豆子的事，我记下了。';
  }

  handleUserInput(text, now = new Date()) {
    const input = String(text || '').trim().slice(0, 300);
    if (!input) return null;
    this._touch(now);
    this.state.stats.chats += 1;
    this.state.dayStats.chats += 1;
    this.state.conversation.push({ role: 'user', text: input, at: iso(now) });
    this.state.conversation = this.state.conversation.slice(-CONVERSATION_LIMIT);
    this.state.chatStyle = learnSpeechStyle(this.state.chatStyle, input, now);
    this.state.dayStats.quotes.push(input);
    this.state.dayStats.quotes = this.state.dayStats.quotes.slice(-6);

    const result = composeReply(input, this, now);

    if (result?.effects) this._applyEffects(result.effects, now);
    if (result?.speak) {
      result.speak = shapeReplyForStyle(result.speak, this.state.chatStyle);
      this.state.conversation.push({ role: 'pet', text: result.speak, at: iso(now) });
      this.state.conversation = this.state.conversation.slice(-CONVERSATION_LIMIT);
    }
    this.state.needs.social = clamp(this.state.needs.social + 2.4, 0, 100);
    this.state.needs.comfort = clamp(this.state.needs.comfort + 0.8, 0, 100);
    this.state.needs.curiosity = clamp(this.state.needs.curiosity - 1.5, 0, 100);
    this.state.affinity = clamp(this.state.affinity + 0.35, 0, 100);
    this._recomputeMood();
    this._changed('chat');
    return result;
  }

  _applyEffects(effects, now) {
    if (!effects) return;
    if (Number.isFinite(effects.affinity)) {
      this.state.affinity = clamp(this.state.affinity + effects.affinity, 0, 100);
    }
    if (effects.needs) {
      for (const [key, delta] of Object.entries(effects.needs)) {
        if (Number.isFinite(delta) && Number.isFinite(this.state.needs[key])) {
          this.state.needs[key] = clamp(this.state.needs[key] + delta, 0, 100);
        }
      }
    }
    if (effects.userName) {
      this.setUserName(effects.userName, now);
    }
    if (effects.memory) {
      const memories = Array.isArray(effects.memory) ? effects.memory : [effects.memory];
      for (const memory of memories) this._remember(memory.text || memory, memory.kind || 'shared', now);
    }
    if (effects.highlight) {
      this.state.dayStats.highlights.push(effects.highlight);
      if (this.state.dayStats.highlights.length > 12) this.state.dayStats.highlights.shift();
    }
    if (effects.answerQuestion) {
      this._recordAnswer(effects.answerQuestion.id, effects.answerQuestion.answer, now);
    }
    if (effects.shelveQuestion) {
      this.shelveQuestion(effects.shelveQuestion, now);
    }
    if (effects.shareHabit) {
      this.sharedHabit(effects.shareHabit, now);
    }
    if (effects.dismissHabit) {
      this.dismissHabit(effects.dismissHabit, now);
    }
    if (effects.quietMinutes) {
      this.state.settings.quietUntil = now.getTime() + effects.quietMinutes * MINUTE;
    }
    if (effects.settings) {
      Object.assign(this.state.settings, effects.settings);
    }
    if (effects.thought) {
      this._appendThought(effects.thought, effects.thoughtKind || 'observation', now);
    }
    this._touch(now);
  }

  _recordAnswer(questionId, answer, now) {
    const question = this.state.questionHistory.find((item) => item.id === questionId);
    if (!question) return null;
    if (question.answer) return question;
    question.answer = String(answer).trim().slice(0, 300);
    question.answeredAt = iso(now);
    question.shelved = false;
    if (this.state.activeQuestionId === questionId) this.state.activeQuestionId = null;
    this.state.stats.answers += 1;
    this.state.dayStats.answers += 1;
    this.state.affinity = clamp(this.state.affinity + 1.15, 0, 100);
    this.state.needs.curiosity = clamp(this.state.needs.curiosity - 8, 0, 100);
    this.state.needs.comfort = clamp(this.state.needs.comfort + 4, 0, 100);
    this.state.dayStats.highlights.push(`你回答了我一个问题。`);
    this._remember(
      `关于「${truncate(question.text, 22)}」，你说：${truncate(question.answer, 48)}`,
      'shared',
      now,
    );
    const next = new Date(now.getTime() + (20 + Math.random() * 25) * MINUTE);
    this.state.nextQuestionAt = iso(next);
    fillQuestionQueue(this.state, now);
    this._changed('question-answer');
    return question;
  }

  answerQuestion(questionId, answer, now = new Date()) {
    const question = this.state.questionHistory.find((item) => item.id === questionId);
    if (!question) return null;
    if (question.answer) return { text: '这个你回答过啦。我收着呢。', question };
    const response = reflectAnswer(question, answer);
    this.state.chatStyle = learnSpeechStyle(this.state.chatStyle, answer, now);
    this.state.conversation.push({ role: 'user', text: String(answer).slice(0, 300), at: iso(now) });
    this._recordAnswer(questionId, answer, now);
    this.state.conversation.push({ role: 'pet', text: response, at: iso(now) });
    this.state.conversation = this.state.conversation.slice(-CONVERSATION_LIMIT);
    this._touch(now);
    return { text: response, question };
  }

  answerActiveQuestion(answer, now = new Date()) {
    const question = this.getActiveQuestion();
    if (!question) return null;
    return this.answerQuestion(question.id, answer, now);
  }

  shelveQuestion(questionId, now = new Date()) {
    const question = this.state.questionHistory.find((item) => item.id === questionId);
    if (!question) return false;
    question.shelved = true;
    question.shelvedAt = iso(now);
    if (this.state.activeQuestionId === questionId) this.state.activeQuestionId = null;
    this.state.nextQuestionAt = iso(new Date(now.getTime() + (35 + Math.random() * 30) * MINUTE));
    this._appendThought('我把那个问题收回口袋里了。它有点不情愿。', 'question', now);
    this._changed('question-shelved');
    return true;
  }

  async askQuestionNow(now = new Date()) {
    if (this.getActiveQuestion()) return this.getActiveQuestion();
    return this._emitQuestion(now);
  }

  askQuestionById(questionId, now = new Date()) {
    if (this.getActiveQuestion()) return this.getActiveQuestion();
    this.state.questionQueue = (this.state.questionQueue || []).filter((id) => id !== questionId);
    const definition = QUESTIONS.find((question) => question.id === questionId);
    if (!definition) return null;
    const history = {
      id: definition.id,
      text: definition.text,
      kind: definition.kind,
      askedAt: iso(now),
      answeredAt: null,
      answer: null,
      shelved: false,
    };
    this.state.questionHistory.unshift(history);
    this.state.questionHistory = this.state.questionHistory.slice(0, 80);
    if (!this.state.askedQuestionIds.includes(definition.id)) {
      this.state.askedQuestionIds.push(definition.id);
    }
    this.state.activeQuestionId = definition.id;
    this.state.lastQuestionAt = iso(now);
    this.state.nextQuestionAt = iso(new Date(now.getTime() + (25 + Math.random() * 25) * MINUTE));
    fillQuestionQueue(this.state, now);
    this._appendThought(`问出口了：${definition.text}`, 'question', now);
    this._changed('question-ask');
    return history;
  }

  scheduleQuestionSoon(now = new Date(), delayMs = 35 * 1000) {
    this.state.nextQuestionAt = iso(new Date(now.getTime() + delayMs));
  }

  pet(now = new Date()) {
    this._touch(now);
    this.state.stats.pets += 1;
    this.state.dayStats.pets += 1;
    const nowMs = now.getTime();
    if (nowMs - this._petCombo.at > 2200) {
      this._petCombo.count = 1;
    } else {
      this._petCombo.count += 1;
    }
    this._petCombo.at = nowMs;
    this.state.needs.comfort = clamp(this.state.needs.comfort + 3.5, 0, 100);
    this.state.needs.social = clamp(this.state.needs.social + 2.2, 0, 100);
    this.state.affinity = clamp(this.state.affinity + 0.28, 0, 100);
    this._recomputeMood();

    let pool = PET_REPLIES.normal;
    if (this._petCombo.count > 4) pool = PET_REPLIES.repeat;
    else if (this.state.needs.energy < 32) pool = PET_REPLIES.sleepy;
    else if (this.state.mood > 78) pool = PET_REPLIES.happy;
    else if (this.state.affinity < 16) pool = PET_REPLIES.distant;
    else if (this.state.needs.comfort < 38) pool = PET_REPLIES.low;
    const text = pick(pool);

    if (this._petCombo.count === 3) {
      this.state.dayStats.highlights.push('被摸了好几下头，头发真的乱了。');
    }
    this._changed('pet');
    return {
      text,
      aside: this._petCombo.count >= 3 ? '（它用手把翘起来的一撮头发按下去，没成功。）' : '',
      emotion: this.state.mood > 72 ? 'happy' : 'soft',
      gesture: this._petCombo.count >= 2 ? 'shy' : 'pet',
      particles: 'hearts',
    };
  }

  giveTea(now = new Date()) {
    this._touch(now);
    const last = Date.parse(this.state.lastTeaAt || 0);
    if (Number.isFinite(last) && now.getTime() - last < 4 * MINUTE) {
      return {
        text: '茶还没凉呢。不过谢谢你。',
        emotion: 'happy',
        gesture: 'shake',
        particles: 'steam',
      };
    }
    this.state.lastTeaAt = iso(now);
    this.state.needs.energy = clamp(this.state.needs.energy + 4, 0, 100);
    this.state.needs.comfort = clamp(this.state.needs.comfort + 6, 0, 100);
    this.state.affinity = clamp(this.state.affinity + 0.4, 0, 100);
    this._recomputeMood();
    const text = pick(TEA_REPLIES);
    this.state.dayStats.highlights.push(`你给我倒了一杯热茶。`);
    this._changed('tea');
    return {
      text,
      aside: '（它把两只手拢在杯子两侧，热气把睫毛弄得有点湿。）',
      emotion: 'happy',
      gesture: 'sip',
      particles: 'steam',
    };
  }

  finishQuietMoment(now = new Date()) {
    this._touch(now);
    this.state.stats.quiet += 1;
    this.state.needs.comfort = clamp(this.state.needs.comfort + 6, 0, 100);
    this.state.needs.social = clamp(this.state.needs.social + 4, 0, 100);
    this.state.affinity = clamp(this.state.affinity + 1.5, 0, 100);
    this.state.dayStats.highlights.push('我们一起安静地坐了一会儿。');
    this._remember(`有一次，我们什么都没说，一起坐了二十秒。`, 'shared', now);
    this._recomputeMood();
    this._changed('quiet');
    return {
      text: pick(QUIET_END_LINES),
      emotion: 'soft',
      gesture: 'idle',
      particles: 'motes',
    };
  }

  sharedHabit(habitId, now = new Date()) {
    const today = dateKey(now);
    const habit = this.state.habits.find((item) => item.id === habitId);
    if (!habit) return null;
    const existing = this.state.habitLog[today]?.[habit.id];
    if (!existing) {
      applyHabitStatus(this.state, habit, 'shared', today, now, { shared: true });
    } else {
      existing.status = 'shared';
      existing.shared = true;
      existing.at = iso(now);
    }
    this.state.pendingHabitId = null;
    this.state.stats.sharedHabits += 1;
    this.state.dayStats.sharedHabits += 1;
    const linkedRoutine = this.state.userRoutines.find(
      (routine) => routine.linkedHabitId === habit.id,
    );
    if (linkedRoutine) linkedRoutine.lastDoneDate = today;
    this.state.affinity = clamp(this.state.affinity + 1.1, 0, 100);
    this.state.needs.social = clamp(this.state.needs.social + 4, 0, 100);
    this._remember(`我${habit.title}的时候，你在旁边。`, 'shared', now);
    this._touch(now);
    this._changed('habit-shared');
    return {
      text: habit.sharedLine || '那我们一起。你站这边，我站那边。',
      emotion: 'happy',
      gesture: 'nod',
      particles: 'motes',
    };
  }

  dismissHabit(habitId, now = new Date()) {
    const today = dateKey(now);
    const habit = this.state.habits.find((item) => item.id === habitId);
    this.state.pendingHabitId = null;
    if (!habit) return null;
    if (!this.state.habitLog[today]?.[habit.id]) {
      applyHabitStatus(this.state, habit, 'auto', today, now);
    }
    this._touch(now);
    this._changed('habit');
    return {
      text: '好，那我自己去。你忙你的。',
      emotion: 'soft',
      gesture: 'nod',
    };
  }

  helpIntention(intentionId, now = new Date()) {
    const intention = this.state.intentions.find((item) => item.id === intentionId);
    if (!intention) return { ok: false, text: '这件事好像不在我的口袋里。' };
    if (intention.status !== 'active') {
      return { ok: false, text: '这件事已经做完了。它现在站在窗台上。' };
    }
    const lastHelp = Date.parse(intention.lastHelpedAt || 0);
    if (Number.isFinite(lastHelp) && now.getTime() - lastHelp < 20 * 1000) {
      return {
        ok: false,
        text: '让我自己来一点。你刚刚已经帮了很大忙了。',
        cooldownMs: 20000 - (now.getTime() - lastHelp),
      };
    }
    intention.lastHelpedAt = iso(now);
    intention.lastTouchedAt = iso(now);
    const beforeStatus = intention.status;
    this._applyIntentionDelta(intention, 0.6, now, { offline: false });
    this.state.affinity = clamp(this.state.affinity + 1.0, 0, 100);
    this.state.dayStats.helps += 1;
    this.state.stats.helps += 1;
    this.state.dayStats.highlights.push(`我帮了它一把：${intention.title}。`);
    this._touch(now);

    let text;
    if (intention.status === 'completed' && beforeStatus === 'active') {
      text = intention.completionLine;
    } else {
      const completedStep = intention.steps[intention.stepIndex - 1];
      if (completedStep && completedStep.doneAt && now.getTime() - Date.parse(completedStep.doneAt) < 5000) {
        text = completedStep.line;
      } else {
        text = pick(intention.helperLines);
      }
    }
    if (text === undefined) text = pick(intention.helperLines);
    this._changed('intention-help');
    return {
      ok: true,
      text,
      completed: intention.status === 'completed',
      intention,
      emotion: 'happy',
      gesture: 'nod',
      particles: 'sparkles',
    };
  }

  touchIntention(intentionId) {
    const intention = this.state.intentions.find((item) => item.id === intentionId);
    if (intention) {
      intention.lastTouchedAt = iso(new Date());
      intention.mentionedAt = iso(new Date());
      this._changed('intention-touch');
    }
  }

  getAssistant() {
    const assistant = this.state.style?.assistant || {};
    return {
      duty: String(assistant.duty || '守着你把答应自己的小事慢慢做完。').slice(0, 60),
      offer: String(assistant.offer || '不催你，我就在旁边。').slice(0, 60),
      checkIn: String(assistant.checkIn || '到点了。要不要一起？').slice(0, 70),
    };
  }

  recordAIUsage(usageInput, kind = 'chat', now = new Date()) {
    const raw =
      usageInput && typeof usageInput === 'object' && usageInput.usage
        ? usageInput.usage
        : usageInput;
    if (!raw || typeof raw !== 'object') return null;
    const prompt = Math.max(0, Number(raw.prompt_tokens ?? raw.input_tokens ?? 0) || 0);
    const completion = Math.max(0, Number(raw.completion_tokens ?? raw.output_tokens ?? 0) || 0);
    const total = Math.max(0, Number(raw.total_tokens ?? 0) || prompt + completion);
    if (!total) return null;
    const today = dateKey(now);
    const usage = this.state.aiUsage;
    if (usage.date !== today) {
      usage.date = today;
      usage.todayTokens = 0;
      usage.todayPrompt = 0;
      usage.todayCompletion = 0;
      usage.todayCalls = 0;
    }
    usage.todayTokens += total;
    usage.todayPrompt += prompt;
    usage.todayCompletion += completion;
    usage.todayCalls += 1;
    usage.totalTokens += total;
    usage.totalPrompt += prompt;
    usage.totalCompletion += completion;
    usage.totalCalls += 1;
    usage.lastAt = iso(now);
    usage.lastKind = String(kind || 'chat').slice(0, 24);
    this._changed('ai-usage');
    return { ...usage };
  }

  addUserRoutine({ title, time }, now = new Date()) {
    const cleanTitle = String(title || '').trim().slice(0, 20);
    if (cleanTitle.length < 2) return { ok: false, text: '再写具体一点，我才能记住。' };
    if (this.state.userRoutines.length >= 5) {
      return { ok: false, text: '先记五件就好，太多我会顾不过来。' };
    }
    if (this.state.userRoutines.some((routine) => routine.title === cleanTitle)) {
      return { ok: false, text: '这件事我已经在替你记着了。' };
    }
    const match = /^(\d{1,2}):(\d{2})$/.exec(String(time || ''));
    if (!match) return { ok: false, text: '这个时间我看不懂。' };
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (hour > 23 || minute > 59) return { ok: false, text: '这个时间不在一天里。' };
    if (this.state.habits.length >= 14) return { ok: false, text: '我的小本子快写满了。' };

    const assistant = this.getAssistant();
    const routineId = uid('routine');
    const habitId = uid('habit');
    const normalizedTime = `${pad(hour)}:${pad(minute)}`;
    const routine = {
      id: routineId,
      title: cleanTitle,
      time: normalizedTime,
      createdAt: iso(now),
      lastDoneDate: null,
      linkedHabitId: habitId,
    };
    const habit = {
      id: habitId,
      title: `陪你${cleanTitle}`.slice(0, 22),
      time: normalizedTime,
      window: 45,
      icon: 'heart',
      ritual: `到 ${normalizedTime}，它会来问问你这件小事。`,
      invite: true,
      autoChance: 0,
      source: 'assist',
      linkedRoutineId: routineId,
      inviteLine: `${assistant.checkIn}\n${assistant.duty} 你说过想「${cleanTitle}」，我陪你一起。`,
      sharedLine: `好。${cleanTitle}，一起。`,
      afterLine: `今天也把「${cleanTitle}」往前挪了一点。`,
      streak: 0,
      best: 0,
      createdAt: iso(now),
      lastDone: null,
    };
    this.state.userRoutines.push(routine);
    this.state.habits.push(habit);
    this.state.dayStats.highlights.push(`你让我搭把手：${cleanTitle}。`);
    this._remember(`你让我帮你记得「${cleanTitle}」（${normalizedTime}）。我会来问一句。`, 'user', now);
    this._changed('routine-add');
    return {
      ok: true,
      routine,
      habit,
      text: `好，我记住了。\n${normalizedTime}，我会来问你「${cleanTitle}」。我也有了一个陪你做的小习惯。`,
    };
  }

  removeUserRoutine(routineId) {
    const routine = this.state.userRoutines.find((item) => item.id === routineId);
    if (!routine) return false;
    this.state.userRoutines = this.state.userRoutines.filter((item) => item.id !== routineId);
    this.state.habits = this.state.habits.filter((habit) => habit.id !== routine.linkedHabitId);
    if (this.state.pendingHabitId === routine.linkedHabitId) this.state.pendingHabitId = null;
    this._changed('routine-remove');
    return true;
  }

  completeUserRoutine(routineId, now = new Date()) {
    const routine = this.state.userRoutines.find((item) => item.id === routineId);
    if (!routine) return { ok: false, text: '这件事我找不到了。' };
    const today = dateKey(now);
    if (routine.lastDoneDate === today) {
      return { ok: false, text: '今天已经一起做过了。' };
    }
    const result = this.sharedHabit(routine.linkedHabitId, now);
    if (!result) {
      routine.lastDoneDate = today;
      this._changed('routine-done');
    }
    return {
      ok: true,
      text: result?.text || '好，我记一笔。今天这件事算我们一起完成的。',
      emotion: result?.emotion || 'happy',
      gesture: result?.gesture || 'nod',
    };
  }

  addHabit({ title, time }, now = new Date()) {
    const cleanTitle = String(title || '').trim().slice(0, 18);
    if (cleanTitle.length < 2) return { ok: false, text: '这个名字太短了，我记不住。' };
    if (this.state.habits.length >= 14) return { ok: false, text: '我的小本子快写满了。' };
    if (!/^\d{1,2}:\d{2}$/.test(String(time || ''))) {
      return { ok: false, text: '这个时间我看不懂。' };
    }
    if (this.state.habits.some((habit) => habit.source === 'user' && habit.title === cleanTitle)) {
      return { ok: false, text: '这个习惯我已经有了。' };
    }
    const [hour, minute] = time.split(':').map(Number);
    if (hour > 23 || minute > 59) return { ok: false, text: '这个时间不在一天里。' };
    const habit = {
      id: uid('habit'),
      title: cleanTitle,
      time: `${pad(hour)}:${pad(minute)}`,
      window: 50,
      icon: 'spark',
      ritual: '这是你希望我试着做的小事。',
      invite: false,
      autoChance: 0.9,
      source: 'user',
      streak: 0,
      best: 0,
      createdAt: iso(now),
      lastDone: null,
    };
    this.state.habits.push(habit);
    this.state.dayStats.highlights.push(`你教我养成一个小习惯：${cleanTitle}。`);
    this._remember(`你希望我养成一个小习惯：${cleanTitle}（${habit.time}）。`, 'shared', now);
    this._changed('habit-add');
    return {
      ok: true,
      habit,
      text: `好，我把「${cleanTitle}」写进本子了。每天 ${habit.time}，我试试看。\n要是我哪天忘了，你别失望。`,
    };
  }

  removeHabit(habitId) {
    const habit = this.state.habits.find((item) => item.id === habitId);
    if (!habit || habit.source !== 'user') return false;
    this.state.habits = this.state.habits.filter((item) => item.id !== habitId);
    this._changed('habit-remove');
    return true;
  }

  setSettings(patch) {
    if (!patch || typeof patch !== 'object') return;
    for (const key of ['sound', 'thoughtsAloud', 'alwaysOnTop', 'launchAtLogin']) {
      if (key in patch) this.state.settings[key] = Boolean(patch[key]);
    }
    if ('petScale' in patch) {
      this.state.settings.petScale = clamp(Number(patch.petScale) || 1, 0.8, 1.5);
    }
    if (this.state.settings.thoughtsAloud) {
      this.state.settings.quietUntil = 0;
    }
    this._changed('settings');
  }

  setQuiet(minutes = 60, now = new Date()) {
    this.state.settings.quietUntil = now.getTime() + minutes * MINUTE;
    this._changed('quiet-mode');
  }

  getRelationship() {
    const level = [...RELATIONSHIP_LEVELS].reverse().find((item) => this.state.affinity >= item.min);
    return level || RELATIONSHIP_LEVELS[0];
  }

  getProgress(intention) {
    if (!intention) return 0;
    if (intention.status === 'completed') return 100;
    const total = intention.steps.length || 1;
    return clamp(Math.round(((intention.stepIndex + intention.stepProgress) / total) * 100), 0, 100);
  }

  getPendingQuestions() {
    return (this.state.questionQueue || [])
      .map((id) => QUESTIONS.find((question) => question.id === id))
      .filter(Boolean)
      .slice(0, 3);
  }

  getHabitToday(habitId) {
    return this.state.habitLog[dateKey(new Date())]?.[habitId] || null;
  }

  getSnapshot(now = new Date()) {
    const relationship = this.getRelationship();
    const doneToday = Object.values(this.state.habitLog[dateKey(now)] || {}).filter((entry) =>
      ['done', 'auto', 'shared'].includes(entry.status),
    ).length;
    const activeIntentions = this.state.intentions.filter((intention) => intention.status === 'active');
    const completedIntentions = this.state.intentions.filter(
      (intention) => intention.status === 'completed',
    );
    const activeQuestion = this.getActiveQuestion();
    const daysKnown = Math.max(
      1,
      Math.ceil((now.getTime() - Date.parse(this.state.createdAt || iso(now))) / DAY),
    );
    const answered = this.state.questionHistory.filter((question) => question.answer).length;

    return {
      userName: this.state.userName,
      petName: this.state.petName || '阿念',
      style: this.state.style || null,
      affinity: Math.round(this.state.affinity),
      relationship,
      daysKnown,
      mood: Math.round(this.state.mood),
      needs: this.state.needs,
      traits: this.state.traits,
      habits: this.state.habits.map((habit) => ({
        ...habit,
        today: this.state.habitLog[dateKey(now)]?.[habit.id] || null,
      })),
      doneToday,
      habitsTotal: this.state.habits.length,
      intentions: [...activeIntentions, ...completedIntentions].map((intention) => ({
        ...intention,
        progress: this.getProgress(intention),
        currentStep:
          intention.status === 'active' ? intention.steps[intention.stepIndex] || null : null,
      })),
      activeQuestion,
      pendingQuestions: this.getPendingQuestions(),
      thoughts: this.state.thoughts.slice(0, 8),
      questions: this.state.questionHistory.slice(0, 12),
      memories: this.state.memories.slice(0, 26),
      diary: this.state.diary.slice(0, 12),
      conversation: this.state.conversation.slice(-120),
      conversationTotal: this.state.conversation.length,
      chatStyle: { ...this.state.chatStyle },
      speechStyleSummary: describeSpeechStyle(this.state.chatStyle),
      userRoutines: (this.state.userRoutines || []).map((routine) => {
        const habit = this.state.habits.find((item) => item.id === routine.linkedHabitId);
        const log = this.state.habitLog[dateKey(now)]?.[routine.linkedHabitId] || null;
        const doneToday =
          routine.lastDoneDate === dateKey(now) ||
          ['done', 'auto', 'shared'].includes(log?.status);
        return {
          ...routine,
          doneToday,
          linkedHabitTitle: habit?.title || '',
          habitStatus: log?.status || null,
        };
      }),
      aiUsage: { ...this.state.aiUsage },
      assistant: this.getAssistant(),
      stats: {
        ...this.state.stats,
        answered,
      },
      flags: this.state.flags,
      settings: this.state.settings,
      pendingHabitId: this.state.pendingHabitId,
      day: {
        done: doneToday,
        chats: this.state.dayStats.chats,
        answers: this.state.dayStats.answers,
        sharedHabits: this.state.dayStats.sharedHabits,
      },
    };
  }

  serialize(now = new Date()) {
    this.state.lastSeenAt = iso(now);
    this.state.lastTickAt = iso(now);
    // Never persist runtime-only queues.
    const copy = JSON.parse(JSON.stringify(this.state));
    delete copy.lastTeaAt;
    return copy;
  }

  getStateForTest() {
    return this.state;
  }
}
