import { QUESTIONS, SELF_FACTS } from './content.js';
import { buildIntention, createInitialState, dateKey } from './mind.js';
import { createSpeechStyle, learnSpeechStyle } from './speech-style.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function isoAgo(now, minutes) {
  return new Date(now.getTime() - minutes * MINUTE).toISOString();
}

function isoDaysAgo(now, days) {
  return new Date(now.getTime() - days * DAY).toISOString();
}

function questionById(id) {
  return QUESTIONS.find((question) => question.id === id);
}

export function createDemoState(now = new Date()) {
  const state = createInitialState(now);
  const today = dateKey(now);
  state.createdAt = isoDaysAgo(now, 12);
  state.lastSeenAt = now.toISOString();
  state.lastTickAt = now.toISOString();
  state.lastInteractionAt = isoAgo(now, 3);
  state.flags.onboarded = true;
  state.onboarding = { step: 99, choice: 'wrinkled' };
  state.userName = '小满';
  state.affinity = 47;
  state.mood = 76;
  state.needs = { energy: 66, social: 61, curiosity: 78, comfort: 69 };
  state.settings = {
    sound: true,
    thoughtsAloud: true,
    alwaysOnTop: true,
    launchAtLogin: false,
    quietUntil: 0,
  };
  state.stats = {
    chats: 126,
    pets: 73,
    answers: 9,
    helps: 6,
    quiet: 3,
    sharedHabits: 5,
  };
  state.pendingHabitId = null;
  state.nextQuestionAt = new Date(now.getTime() + HOUR).toISOString();
  state.nextIntentionSeedAt = new Date(now.getTime() + 2 * HOUR).toISOString();
  state.nextEventAt = new Date(now.getTime() + 10 * MINUTE).toISOString();

  state.habits = state.habits.map((habit, index) => {
    const seedStreaks = { wake: 7, tea: 12, tidy: 5, window: 8, hum: 2, bean: 6, journal: 11, fold: 9 };
    return {
      ...habit,
      streak: seedStreaks[habit.id] ?? 4,
      best: Math.max(displayBest(habit.id), seedStreaks[habit.id] ?? 4),
      lastDone: today,
    };
  });

  const habitLog = {
    wake: { status: 'auto', at: isoAgo(now, 540) },
    tea: { status: 'shared', shared: true, at: isoAgo(now, 445) },
    tidy: { status: 'done', at: isoAgo(now, 330) },
    window: { status: 'done', at: isoAgo(now, 145) },
    hum: { status: 'missed', at: isoAgo(now, 60) },
    bean: { status: 'pending' },
    journal: { status: 'pending' },
    fold: { status: 'pending' },
  };
  state.habitLog = { [today]: habitLog };

  const bean = buildIntention('bean', { stepIndex: 2, stepProgress: 0.45, now });
  bean.choice = 'wrinkled';
  bean.lastTouchedAt = isoAgo(now, 70);
  bean.lastHelpedAt = isoAgo(now, 6);
  bean.mentionedAt = isoAgo(now, 150);
  bean.askMentionedAt = isoAgo(now, 1400);

  const note = buildIntention('note', { stepIndex: 1, stepProgress: 0.16, now });
  note.lastTouchedAt = isoAgo(now, 220);
  note.lastHelpedAt = isoAgo(now, 280);

  const crane = buildIntention('crane', { stepIndex: 3, stepProgress: 0, now });
  crane.status = 'completed';
  crane.completedAt = isoAgo(now, 2600);
  crane.steps = crane.steps.map((step) => ({ ...step, done: true }));
  crane.stepIndex = crane.steps.length;

  state.intentions = [bean, note, crane];
  state.questionHistory = [
    {
      id: 'slow',
      text: questionById('slow').text,
      kind: 'deep',
      askedAt: isoDaysAgo(now, 1),
      answeredAt: isoAgo(now, 1500),
      answer: '有，下午在窗边发呆的时候。',
      shelved: false,
    },
    {
      id: 'forget-water',
      text: questionById('forget-water').text,
      kind: 'small',
      askedAt: isoAgo(now, 4),
      answeredAt: null,
      answer: null,
      shelved: false,
    },
    {
      id: 'company',
      text: questionById('company').text,
      kind: 'deep',
      askedAt: isoDaysAgo(now, 2),
      answeredAt: isoDaysAgo(now, 2),
      answer: '不一定。有时候各做各的，也算陪着。',
      shelved: false,
    },
    {
      id: 'weather',
      text: questionById('weather').text,
      kind: 'playful',
      askedAt: isoDaysAgo(now, 5),
      answeredAt: isoDaysAgo(now, 5),
      answer: '像下过雨的阴天，但不冷。',
      shelved: false,
    },
  ];
  state.activeQuestionId = 'forget-water';
  state.askedQuestionIds = ['slow', 'forget-water', 'weather', 'name', 'company'];
  state.questionQueue = ['self-talk', 'hug'];

  state.thoughts = [
    {
      id: 't1',
      text: '豆子今天又往窗边偏了一点。它是在找光，还是只是被风吹的？',
      kind: 'observation',
      at: isoAgo(now, 1),
    },
    {
      id: 't2',
      text: '小满今天回消息比平时慢。可能只是忙。我没有在等。',
      kind: 'memory',
      at: isoAgo(now, 18),
    },
    {
      id: 't3',
      text: '我是不是问得太多了？……可是不问，又怎么会知道。',
      kind: 'question',
      at: isoAgo(now, 37),
    },
    {
      id: 't4',
      text: '下午的光有点像没拧干的蜂蜜。',
      kind: 'observation',
      at: isoAgo(now, 54),
    },
    {
      id: 't5',
      text: '那本书的第二页一直空着。空着也挺好。',
      kind: 'idea',
      at: isoAgo(now, 80),
    },
    {
      id: 't6',
      text: '被记住的感觉，大概像冬天摸到一只晒过太阳的袖子。',
      kind: 'warm',
      at: isoAgo(now, 120),
    },
  ];

  state.memories = [
    {
      id: 'm1',
      text: '你说你最近在做一个很难的项目。我帮不上忙，只能把茶温着。',
      kind: 'user',
      at: isoAgo(now, 42),
    },
    {
      id: 'm2',
      text: '你喜欢雨天，但不喜欢淋湿鞋。',
      kind: 'user',
      at: isoDaysAgo(now, 2),
    },
    {
      id: 'm3',
      text: '小满有时候会忘记吃饭。我记下了。',
      kind: 'user',
      at: isoDaysAgo(now, 3),
    },
    {
      id: 'm4',
      text: '有一次，我们什么都没说，一起坐了二十秒。',
      kind: 'shared',
      at: isoDaysAgo(now, 4),
    },
    {
      id: 'm5',
      text: '你说你不喜欢别人问“你怎么了”。所以我一般不问。',
      kind: 'user',
      at: isoDaysAgo(now, 5),
    },
    ...SELF_FACTS.slice(0, 4).map((text, index) => ({
      id: `self-${index}`,
      text,
      kind: 'self',
      at: isoDaysAgo(now, 9 - index),
    })),
  ];

  state.diary = [
    {
      id: 'd1',
      date: dateKey(new Date(now.getTime() - DAY)),
      title: '窗台记',
      text: '今天的光比昨天软一点。我做了四件自己的小事，其中有一件是和小满一起。最想留下的是：小满说“你在这儿就好”。我把这句话夹在本子最后。',
      at: isoAgo(now, 850),
    },
    {
      id: 'd2',
      date: dateKey(new Date(now.getTime() - 2 * DAY)),
      title: '安静的一天',
      text: '今天很安静。安静得能听见杯子里的水晃了一下。我把窗台擦了两遍，给豆子换了水。没有发生什么，也算发生了一天。',
      at: isoDaysAgo(now, 2),
    },
    {
      id: 'd3',
      date: dateKey(new Date(now.getTime() - 3 * DAY)),
      title: '搬家前夜',
      text: '搬家前最后一晚，我把杯子、豆子和一本没写完的本子装进一个纸箱。纸箱很轻。我坐在上面想，新的窗台会不会有太阳。',
      at: isoDaysAgo(now, 3),
    },
  ];

  state.conversation = [
    { role: 'user', text: '今天好累。', at: isoAgo(now, 22) },
    {
      role: 'pet',
      text: '那你先把肩膀放下来一点。\n不用现在就振作。\n我在这儿。',
      at: isoAgo(now, 21),
    },
    { role: 'user', text: '你说，人为什么要这么努力啊。', at: isoAgo(now, 17) },
    {
      role: 'pet',
      text: '我不知道。\n但我觉得，努力的时候，最好有人给你留一盏灯。',
      at: isoAgo(now, 16),
    },
    { role: 'user', text: '你在干嘛？', at: isoAgo(now, 6) },
    {
      role: 'pet',
      text: '刚刚在想：豆子今天又往窗边偏了一点。\n还有，我在等你回来。',
      at: isoAgo(now, 5),
    },
  ];
  let demoSpeechStyle = createSpeechStyle();
  for (const message of state.conversation) {
    if (message.role === 'user') {
      demoSpeechStyle = learnSpeechStyle(demoSpeechStyle, message.text, now);
    }
  }
  state.chatStyle = demoSpeechStyle;

  state.dayStats = {
    date: today,
    chats: 3,
    pets: 2,
    answers: 1,
    helps: 1,
    sharedHabits: 1,
    habitDone: 4,
    highlights: [
      '「种下一颗豆子」往前挪了一步。',
      '你陪我给豆子换了水。',
      '你说今天有点累，我们就安静地坐了一会儿。',
    ],
    quotes: ['今天好累。', '你说，人为什么要这么努力啊。', '你在干嘛？'],
  };
  state.highlights = [...state.dayStats.highlights];

  // Screenshot state is intentionally stable: nothing should progress while the
  // still image is being captured.
  state.demo = true;
  return state;
}

function displayBest(habitId) {
  const best = { wake: 11, tea: 14, tidy: 8, window: 10, hum: 5, bean: 9, journal: 15, fold: 12 };
  return best[habitId] || 4;
}
