/**
 * The style lab: a small, local-first art-direction engine.
 *
 * The questions narrow the space; the configured LLM proposes a coherent
 * character. If the model is unavailable, `inferStyleLocally` still produces a
 * complete, deterministic style so the desk never goes empty.
 */

export const FORM_LABELS = {
  human: '穿毛衣的小孩',
  cat: '有猫耳的小人',
  deer: '林间小鹿',
  spirit: '有影子的小精灵',
};

export const VOICE_LABELS = {
  gentle: '温柔少话',
  playful: '古怪俏皮',
  calm: '平静可靠',
  poetic: '诗意跳脱',
};

export const ACCESSORY_LABELS = {
  leaf: '一片叶子',
  star: '一颗小星星',
  flower: '一朵小花',
  glasses: '圆框眼镜',
  bell: '一颗小铃铛',
  none: '什么都不戴',
};

export const HABITAT_LABELS = {
  books: '一摞旧书',
  cloud: '一小朵云',
  moss: '一块青苔',
  desk: '一张小桌',
};

export const TIME_LABELS = {
  morning: '早上',
  midday: '中午',
  afternoon: '下午',
  dusk: '黄昏',
  evening: '晚上',
  night: '夜里',
};

export const MOOD_PALETTES = {
  warm: {
    outfit: '#7C8967',
    hair: '#4A352C',
    accent: '#BF674B',
    glow: '#E8C47E',
    paper: '#F7EBD7',
    books: '#B56D4F',
    leaf: '#89986D',
    tagline: '像一杯放温的茶，安静，但一直热着。',
  },
  forest: {
    outfit: '#5E7664',
    hair: '#3F342E',
    accent: '#8F9D70',
    glow: '#B7C7AA',
    paper: '#EFF0E3',
    books: '#6E7B5D',
    leaf: '#8FA471',
    tagline: '身上带着雨后的苔藓味，说话轻轻的。',
  },
  paper: {
    outfit: '#898777',
    hair: '#453A34',
    accent: '#A76B56',
    glow: '#DCCCAC',
    paper: '#FAF1E1',
    books: '#C49A58',
    leaf: '#9BA07C',
    tagline: '像从一本旧书里走下来，袖口沾着一点墨。',
  },
  dusk: {
    outfit: '#696C87',
    hair: '#3D3130',
    accent: '#C87455',
    glow: '#E3A286',
    paper: '#F5E9DB',
    books: '#9B654F',
    leaf: '#86916E',
    tagline: '像黄昏最后一班电车，慢一点，但一定会来。',
  },
  candy: {
    outfit: '#9285A5',
    hair: '#523B36',
    accent: '#D28088',
    glow: '#F2C8B8',
    paper: '#FBF0E4',
    books: '#C98F5E',
    leaf: '#A1A36E',
    tagline: '好像刚从糖水铺子里出来，口袋里还藏着一颗糖。',
  },
  neon: {
    outfit: '#4F6C74',
    hair: '#303A43',
    accent: '#8C6FA8',
    glow: '#70C3B6',
    paper: '#ECEFF0',
    books: '#586C78',
    leaf: '#72A899',
    tagline: '在霓虹和夜色中间，留了一盏不刺眼的小灯。',
  },
};

export const STYLE_QUESTIONS = [
  {
    id: 'mood',
    title: '你想要什么样的桌角？',
    hint: '先挑一种光',
    options: [
      { id: 'warm', label: '暖灯木屋', hint: '蜂蜜色 / 苔绿' },
      { id: 'forest', label: '雨后森林', hint: '雾绿 / 灰蓝' },
      { id: 'paper', label: '月白纸页', hint: '旧纸 / 墨色' },
      { id: 'dusk', label: '黄昏电车', hint: '橘红 / 靛蓝' },
      { id: 'candy', label: '糖水铺子', hint: '奶粉 / 草莓' },
      { id: 'neon', label: '霓虹夜行', hint: '紫罗兰 / 薄荷' },
    ],
  },
  {
    id: 'form',
    title: '它应该长成什么样？',
    hint: '外形会直接画出来',
    options: [
      { id: 'human', label: '穿毛衣的小孩', hint: '最像一个小小的人' },
      { id: 'cat', label: '有猫耳的小人', hint: '会假装听不见' },
      { id: 'deer', label: '林间小鹿', hint: '胆子不大，角很认真' },
      { id: 'spirit', label: '小精灵', hint: '有一圈很淡的光' },
    ],
  },
  {
    id: 'voice',
    title: '它开口时，你希望是什么感觉？',
    hint: '决定它平时的语气',
    options: [
      { id: 'gentle', label: '温柔少话', hint: '不追问，只陪着' },
      { id: 'playful', label: '古怪俏皮', hint: '一句话里藏一个弯' },
      { id: 'calm', label: '平静可靠', hint: '像一张稳当的桌子' },
      { id: 'poetic', label: '诗意跳脱', hint: '总能看见奇怪的东西' },
    ],
  },
  {
    id: 'company',
    title: '你最想和它一起做什么？',
    hint: '会成为它的一种习惯或小打算',
    options: [
      { id: 'tea', label: '喝茶发呆', hint: '让时间慢下来' },
      { id: 'rain', label: '听雨看窗外', hint: '什么也不做' },
      { id: 'tidy', label: '整理小东西', hint: '把桌角变成家' },
      { id: 'night', label: '夜里说几句', hint: '关灯之前聊一会儿' },
    ],
  },
  {
    id: 'flaw',
    title: '允许它有一个小毛病吗？',
    hint: '有点缺点的才像活的',
    options: [
      { id: 'daze', label: '容易发呆', hint: '看着光就走神' },
      { id: 'collect', label: '爱捡奇怪的小东西', hint: '口袋里总有碎屑' },
      { id: 'stubborn', label: '嘴硬心软', hint: '说没事，但没走' },
      { id: 'dark', label: '有点怕黑', hint: '会把灯留一条缝' },
    ],
  },
];

const NAME_POOLS = {
  warm: ['小满', '阿栗', '暖豆', '米糕', '阿茶'],
  forest: ['苔生', '小蕨', '森屿', '阿青', '蘑菇'],
  paper: ['纸月', '阿页', '墨白', '知秋', '小笺'],
  dusk: ['晚舟', '阿橘', '暮迟', '小满', '晚灯'],
  candy: ['奶糖', '桃酥', '布丁', '软软', '小糖'],
  neon: ['霓霓', '星野', '阿蓝', '薄荷', '一闪'],
};

const GREETINGS = {
  gentle: [
    '我在。灯给你留着，慢慢来。',
    '你回来啦。我把椅子往有光的地方挪了一点。',
  ],
  playful: [
    '你可算来了。我刚刚差点把豆子当成糖吃掉。',
    '我给自己找了个新差事，不过它现在还在睡觉。',
  ],
  calm: [
    '我在。你忙你的，不用管我。',
    '今天的光刚好。我给自己倒了一杯水，也给你留了位置。',
  ],
  poetic: [
    '你回来的时候，光正好落在杯口，像一句没说完的话。',
    '桌角今天很安静。我把窗户打开了一条缝，替我们听了一会儿风。',
  ],
};

const CATCHPHRASES = {
  gentle: ['不着急。', '你先忙，我在这儿。', '慢一点也没关系。'],
  playful: ['我宣布，今天到此为止。', '这件事我要记在小本子的最后一页。', '再摸一下，我就要收费了。'],
  calm: ['一件一件来。', '水凉了可以再热。', '坐一会儿再走。'],
  poetic: ['黄昏像一句没说完的话。', '我把今天的光收好了一点。', '有些答案要等一会儿才浮上来。'],
};

function hashText(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function pick(list, seed = 0) {
  if (!Array.isArray(list) || !list.length) return '';
  return list[seed % list.length];
}

function cleanText(value, max = 80) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')
    .trim()
    .slice(0, max);
}

function cleanName(value, fallback) {
  const text = cleanText(value, 16)
    .replace(/[^\u4e00-\u9fa5A-Za-z0-9·]/g, '')
    .slice(0, 8);
  return text || fallback;
}

function localHabit(answers) {
  const company = answers.company || 'tea';
  const flaw = answers.flaw || 'daze';
  const byCompany = {
    tea: {
      title: '给自己泡一杯刚刚好的茶',
      timeHint: 'afternoon',
      ritual: '太烫就等一会儿，太凉就重新倒。总能等到刚好入口的那一口。',
    },
    rain: {
      title: '在窗边听一会儿雨',
      timeHint: 'dusk',
      ritual: '不用看出什么，只要知道外面还在下雨。',
    },
    tidy: {
      title: '把桌角理出一小块空地',
      timeHint: 'evening',
      ritual: '只收三样东西：杯子、纸片，和今天的心情。',
    },
    night: {
      title: '在夜里把灯调暗一点',
      timeHint: 'night',
      ritual: '灯暗下来之后，人比较容易说真话。',
    },
  };
  const habit = byCompany[company] || byCompany.tea;
  const flawRitual = {
    daze: '发着发着，就会忘记自己本来要去做什么。',
    collect: '今天捡到的是：一根很直的树枝，和一小块蓝色的纸。',
    stubborn: '嘴上说不用，手已经把杯子往你那边推了一点。',
    dark: '会把灯留一条缝，然后假装只是忘记关。',
  }[flaw];
  return { ...habit, ritual: `${habit.ritual} ${flawRitual || ''}`.trim() };
}

function localIntention(answers) {
  const company = answers.company || 'tea';
  const flaw = answers.flaw || 'daze';
  const companyIntentions = {
    tea: {
      title: '找到一杯不会凉得太快的茶',
      motive: '想在忙起来的时候，也有一口温度刚好的东西。',
      steps: [
        { text: '试三种不同的杯子', line: '第一个杯子太薄，第二个太深。第三个刚好。' },
        { text: '记住水倒进去的声音', line: '热水落进杯底的时候，声音会从高变低。' },
        { text: '在茶凉掉之前喝完它', line: '今天做到了。最后一口还是温的。' },
      ],
    },
    rain: {
      title: '收集七个让人安心的声音',
      motive: '想给自己做一个随身携带的安静角落。',
      steps: [
        { text: '记下雨落在窗沿上的声音', line: '雨点没有节奏，但也没有催我。' },
        { text: '记下热水倒进杯子的声音', line: '第二个声音，比第一个更暖。' },
        { text: '把七个声音收进一只火柴盒', line: '火柴盒摇起来没有声音，但我知道它们都在。' },
      ],
    },
    tidy: {
      title: '给桌角做一块小牌子',
      motive: '想给这块小小的桌面一个正式一点的名字。',
      steps: [
        { text: '想一个只写一半的名字', line: '名字想好了，最后一笔先空着。' },
        { text: '从旧纸上裁一块合适的纸板', line: '边缘有点毛，但远看很认真。' },
        { text: '把它挂在你容易看见的地方', line: '挂上去的时候歪了一点。我决定先不扶正。' },
      ],
    },
    night: {
      title: '记住一个只属于夜晚的问题',
      motive: '有些问题白天问不出口，只能等灯暗下来。',
      steps: [
        { text: '在灯下坐一会儿，不急着说话', line: '灯很亮的时候，问题都躲起来了。' },
        { text: '把灯调暗，听见外面的车声', line: '城市翻身的时候，我终于想起要问什么。' },
        { text: '把问题写在纸角，不回答', line: '问题写下了。它不需要今晚就有答案。' },
      ],
    },
  };
  const chosen = companyIntentions[company] || companyIntentions.tea;
  if (flaw === 'dark') {
    return {
      ...chosen,
      motive: `${chosen.motive} 另外，想让这盏灯不只是为我亮着。`,
    };
  }
  return chosen;
}

export function defaultAnswers() {
  return {
    sentence: '',
    mood: 'warm',
    form: 'human',
    voice: 'gentle',
    company: 'tea',
    flaw: 'daze',
  };
}

export function answersFromOptions(partial = {}) {
  const base = defaultAnswers();
  return {
    sentence: String(partial.sentence || base.sentence).slice(0, 180),
    mood: partial.mood || base.mood,
    form: partial.form || base.form,
    voice: partial.voice || base.voice,
    company: partial.company || base.company,
    flaw: partial.flaw || base.flaw,
  };
}

function localAssistant(answers) {
  const voices = {
    gentle: {
      duty: '守着你把答应自己的小事，慢慢做完。',
      offer: '不催你。你想开始的时候，我就在旁边。',
      checkIn: '我就问一句：今天那件小事，要不要一起？',
    },
    playful: {
      duty: '帮你记住那些容易忘、但值得做的小事。',
      offer: '我不唠叨，最多在你桌角转两圈。',
      checkIn: '时间到。要不要一起把它做掉，然后理直气壮地摸鱼？',
    },
    calm: {
      duty: '替你留一个不慌不忙的提醒。',
      offer: '先做一点点也算数。',
      checkIn: '到点了。做不做由你，我只是把这件事放回桌面上。',
    },
    poetic: {
      duty: '替你守住一些容易在忙乱里掉下去的小事。',
      offer: '像窗台上的光，提醒你它还在。',
      checkIn: '到点了。那件小事还在等你，不着急。',
    },
  };
  const voice = answers.voice || 'gentle';
  return {
    duty: voices[voice]?.duty || voices.gentle.duty,
    offer: voices[voice]?.offer || voices.gentle.offer,
    checkIn: voices[voice]?.checkIn || voices.gentle.checkIn,
  };
}

export function inferStyleLocally(answersInput, variant = 0) {
  const answers = answersFromOptions(answersInput);
  const palette = { ...(MOOD_PALETTES[answers.mood] || MOOD_PALETTES.warm) };
  const seed = hashText(`${answers.sentence}|${answers.mood}|${answers.form}|${answers.voice}|${variant}`);
  const names = NAME_POOLS[answers.mood] || NAME_POOLS.warm;
  const name = pick(names, seed + variant);
  const accessory =
    {
      human: answers.mood === 'paper' ? 'glasses' : 'leaf',
      cat: 'bell',
      deer: 'flower',
      spirit: 'star',
    }[answers.form] || 'leaf';
  const habitat =
    {
      warm: 'books',
      forest: 'moss',
      paper: 'desk',
      dusk: 'books',
      candy: 'cloud',
      neon: 'desk',
    }[answers.mood] || 'books';
  const greeting = pick(GREETINGS[answers.voice] || GREETINGS.gentle, seed + variant);
  const tagline = palette.tagline;
  const catchphrases = CATCHPHRASES[answers.voice] || CATCHPHRASES.gentle;
  return {
    version: 1,
    source: 'local',
    createdAt: new Date().toISOString(),
    name,
    species: answers.form,
    accessory,
    habitat,
    voice: answers.voice,
    mood: answers.mood,
    tagline,
    greeting,
    sampleLine: pick(catchphrases, seed + 1),
    catchphrases: catchphrases.slice(0, 3),
    palette,
    habit: localHabit(answers),
    intention: localIntention(answers),
    assistant: localAssistant(answers),
    quiz: answers,
  };
}

export const DEFAULT_STYLE = {
  version: 1,
  source: 'default',
  createdAt: null,
  name: '阿念',
  species: 'human',
  accessory: 'leaf',
  habitat: 'books',
  voice: 'gentle',
  mood: 'warm',
  tagline: '像一杯放温的茶，安静，但一直热着。',
  greeting: '你好呀。我叫阿念，一个住在桌面上的小人。',
  sampleLine: '不着急。你先忙，我在这儿。',
  catchphrases: ['不着急。', '你先忙，我在这儿。', '慢一点也没关系。'],
  palette: { ...MOOD_PALETTES.warm },
  habit: {
    title: '给豆子换水',
    timeHint: 'evening',
    ritual: '水不用太多，刚好没过它的一半就好。',
  },
  intention: {
    title: '种一颗豆子',
    motive: '想知道一件很小的事，慢慢长大是什么样子。',
    steps: [
      { text: '找一个能装水的杯子', line: '杯子有了，是那个缺了一小角的旧茶杯。' },
      { text: '挑一颗顺眼的豆子', line: '我挑了一颗有点皱的。皱皱的，好像比较有故事。' },
      { text: '每天给它换水', line: '今天换水的时候，水面上浮起一个很小的气泡。' },
      { text: '等它冒出一点白芽', line: '它冒芽了。就那么一点点白，像谁用铅笔轻轻点了一下。' },
    ],
  },
  assistant: {
    duty: '守着你把答应自己的小事，慢慢做完。',
    offer: '不催你。你想开始的时候，我就在旁边。',
    checkIn: '我就问一句：今天那件小事，要不要一起？',
  },
  quiz: defaultAnswers(),
};

const PALETTE_KEYS = ['outfit', 'hair', 'accent', 'glow', 'paper', 'books', 'leaf'];
const HEX = /^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/;

function normalizeHex(value, fallback) {
  if (typeof value !== 'string') return fallback;
  let hex = value.trim();
  if (!HEX.test(hex)) return fallback;
  if (!hex.startsWith('#')) hex = `#${hex}`;
  if (hex.length === 4) {
    hex = `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
  }
  return hex.toUpperCase();
}

function asEnum(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

function cleanHabit(raw, answers) {
  const fallback = localHabit(answers);
  if (!raw || typeof raw !== 'object') return fallback;
  const title = cleanText(raw.title, 26);
  if (title.length < 2) return fallback;
  const timeHint = asEnum(raw.timeHint, Object.keys(TIME_LABELS), fallback.timeHint);
  return {
    title,
    timeHint,
    ritual: cleanText(raw.ritual, 80) || fallback.ritual,
  };
}

function cleanIntention(raw, answers) {
  const fallback = localIntention(answers);
  if (!raw || typeof raw !== 'object') return fallback;
  const title = cleanText(raw.title, 30);
  const motive = cleanText(raw.motive, 80);
  const rawSteps = Array.isArray(raw.steps) ? raw.steps : [];
  const steps = rawSteps
    .map((step) => {
      if (typeof step === 'string') {
        return { text: cleanText(step, 30), line: `我把「${cleanText(step, 24)}」做完了。` };
      }
      if (!step || typeof step !== 'object') return null;
      const text = cleanText(step.text, 30);
      if (!text) return null;
      return { text, line: cleanText(step.line, 80) || `我把「${cleanText(text, 24)}」做完了。` };
    })
    .filter(Boolean)
    .slice(0, 4);
  if (!title || steps.length < 2) return fallback;
  return {
    title,
    motive: motive || fallback.motive,
    steps: steps.length >= 2 ? steps : fallback.steps,
  };
}

function cleanAssistant(raw, answers) {
  const fallback = localAssistant(answers);
  if (!raw || typeof raw !== 'object') return fallback;
  return {
    duty: cleanText(raw.duty, 48) || fallback.duty,
    offer: cleanText(raw.offer, 48) || fallback.offer,
    checkIn: cleanText(raw.checkIn, 56) || fallback.checkIn,
  };
}

export function normalizeStyle(raw, answersInput = defaultAnswers()) {
  const answers = answersFromOptions(answersInput);
  const fallback = inferStyleLocally(answers);
  if (!raw || typeof raw !== 'object') return fallback;
  const paletteSource = raw.palette && typeof raw.palette === 'object' ? raw.palette : {};
  const palette = {};
  for (const key of PALETTE_KEYS) {
    palette[key] = normalizeHex(paletteSource[key], fallback.palette[key]);
  }
  const catchphrases = (Array.isArray(raw.catchphrases) ? raw.catchphrases : [])
    .map((line) => cleanText(line, 40))
    .filter(Boolean)
    .slice(0, 4);
  return {
    version: 1,
    source: raw.source || 'ai',
    createdAt: new Date().toISOString(),
    name: cleanName(raw.name, fallback.name),
    species: answers.form,
    accessory: asEnum(raw.accessory, Object.keys(ACCESSORY_LABELS), fallback.accessory),
    habitat: asEnum(raw.habitat, Object.keys(HABITAT_LABELS), fallback.habitat),
    voice: answers.voice,
    mood: answers.mood,
    tagline: cleanText(raw.tagline, 70) || fallback.tagline,
    greeting: cleanText(raw.greeting, 120) || fallback.greeting,
    sampleLine: cleanText(raw.sampleLine, 70) || fallback.sampleLine,
    catchphrases: catchphrases.length ? catchphrases : fallback.catchphrases,
    palette,
    habit: cleanHabit(raw.habit, answers),
    intention: cleanIntention(raw.intention, answers),
    assistant: cleanAssistant(raw.assistant, answers),
    quiz: answers,
  };
}

export function buildStylePrompt(answersInput) {
  const answers = answersFromOptions(answersInput);
  const mood = STYLE_QUESTIONS[0].options.find((option) => option.id === answers.mood);
  const form = STYLE_QUESTIONS[1].options.find((option) => option.id === answers.form);
  const voice = STYLE_QUESTIONS[2].options.find((option) => option.id === answers.voice);
  const company = STYLE_QUESTIONS[3].options.find((option) => option.id === answers.company);
  const flaw = STYLE_QUESTIONS[4].options.find((option) => option.id === answers.flaw);
  const seed = MOOD_PALETTES[answers.mood] || MOOD_PALETTES.warm;
  return `你是一位角色设计师，为桌面陪伴小人生成一套**只属于这位用户**的视觉和性格设定。

用户用一句话描述想要的陪伴：
"""${answers.sentence || '想在桌角遇见一个安静的小伙伴。'}"""

用户的选择：
- 桌角氛围：${mood?.label || ''}（${mood?.hint || ''}）
- 外形：${form?.label || ''}
- 说话方式：${voice?.label || ''}
- 想一起做的事：${company?.label || ''}
- 允许的小毛病：${flaw?.label || ''}

请把这些偏好融合成一个有细节、有一点生活感的小人。不要写得像广告，也不要直接复述用户的话。

硬性约束：
1. 只能输出一个 JSON 对象，不要 Markdown、不要解释、不要代码围栏。
2. species 必须输出 "${answers.form}"。
3. voice 必须输出 "${answers.voice}"。
4. name 为 2-4 个汉字（可以带一个常见字），不要引号。
5. palette 的七个颜色都必须是 6 位十六进制字符串，整体和谐，适合偏暖的纸感界面；
   参考色板：${JSON.stringify(seed)}。
6. accessory 从 ${JSON.stringify(Object.keys(ACCESSORY_LABELS))} 中选一个，可以不符合用户的选择，但必须适合角色。
7. habitat 从 ${JSON.stringify(Object.keys(HABITAT_LABELS))} 中选一个。
8. greeting 1-2 句，总长不超过 70 个汉字；不要提“AI”“模型”“程序”或“用户”。
9. catchphrases 恰好 3 句，每句不超过 22 个汉字，要有自己的语气。
10. habit：一个每天都能做的小习惯，timeHint 从 ["morning","midday","afternoon","dusk","evening","night"] 中选。
11. intention：一个很小的、可以慢慢做的计划，steps 恰好 3 个，每个包含 text 和 line；不要宏大，不要鸡汤。
12. assistant：它作为陪伴助手的职责。duty 是它替你守着的事（不超过 30 个汉字）；offer 是它愿意怎么帮你（不超过 30 个汉字）；checkIn 是到点提醒你时的语气（不超过 40 个汉字）。不要像客服或待办软件。

JSON 结构：
{
  "name": "两到四个字",
  "species": "${answers.form}",
  "accessory": "leaf|star|flower|glasses|bell|none",
  "habitat": "books|cloud|moss|desk",
  "voice": "${answers.voice}",
  "tagline": "一句话气质描述",
  "greeting": "它第一次开口时说的话",
  "sampleLine": "它平时会说的一句短话",
  "catchphrases": ["短句一", "短句二", "短句三"],
  "palette": {
    "outfit": "#RRGGBB",
    "hair": "#RRGGBB",
    "accent": "#RRGGBB",
    "glow": "#RRGGBB",
    "paper": "#RRGGBB",
    "books": "#RRGGBB",
    "leaf": "#RRGGBB"
  },
  "habit": {
    "title": "小习惯",
    "timeHint": "afternoon",
    "ritual": "它做这件事时的细节"
  },
  "intention": {
    "title": "小打算",
    "motive": "为什么想做",
    "steps": [
      {"text": "第一步", "line": "做完第一步时它说的一句话"},
      {"text": "第二步", "line": "做完第二步时它说的一句话"},
      {"text": "第三步", "line": "做完第三步时它说的一句话"}
    ]
  },
  "assistant": {
    "duty": "它替你守着的是一件什么样的小事",
    "offer": "它愿意怎么帮你",
    "checkIn": "到点提醒你时，它自己的语气"
  }
}`;
}

export function extractJson(text) {
  if (!text) return null;
  let cleaned = String(text).trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  const candidate = cleaned.slice(start, end + 1);
  try {
    return JSON.parse(candidate);
  } catch {
    try {
      return JSON.parse(candidate.replace(/,\s*([}\]])/g, '$1'));
    } catch {
      return null;
    }
  }
}

export function normalizeUsage(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const prompt = Math.max(0, Number(raw.prompt_tokens ?? raw.input_tokens ?? 0) || 0);
  const completion = Math.max(0, Number(raw.completion_tokens ?? raw.output_tokens ?? 0) || 0);
  const total = Math.max(0, Number(raw.total_tokens ?? 0) || prompt + completion);
  if (!prompt && !completion && !total) return null;
  return { prompt, completion, total };
}

export async function generateStyle({ answers, callAI, variant = 0 }) {
  const normalizedAnswers = answersFromOptions(answers);
  if (typeof callAI === 'function') {
    let usage = null;
    try {
      const response = await callAI({
        messages: [
          {
            role: 'system',
            content:
              '你只负责设计桌面角色，并且只输出合法 JSON。不要输出任何解释或 Markdown。',
          },
          { role: 'user', content: buildStylePrompt(normalizedAnswers) },
        ],
        maxTokens: 1800,
        temperature: 0.92,
        timeoutMs: 70000,
      });
      usage = normalizeUsage(response?.usage);
      if (!response?.ok) {
        throw new Error(response?.error || '模型没有返回内容。');
      }
      const raw = extractJson(response.text);
      if (!raw) throw new Error('模型返回的内容不是有效 JSON，已换成本地风格。');
      return {
        style: normalizeStyle({ ...raw, source: 'ai' }, normalizedAnswers),
        source: 'ai',
        error: null,
        usage,
      };
    } catch (error) {
      return {
        style: inferStyleLocally(normalizedAnswers, variant),
        source: 'local',
        error: error?.message || 'AI 暂时没有接上。',
        usage,
      };
    }
  }
  return {
    style: inferStyleLocally(normalizedAnswers, variant),
    source: 'local',
    error: '没有可用的 AI 连接。',
    usage: null,
  };
}
