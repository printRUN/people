const clamp01 = (value) => Math.min(1, Math.max(0, Number(value) || 0));

const DEFAULT_SPEECH_STYLE = {
  samples: 0,
  avgLength: 0,
  shortRatio: 0,
  longRatio: 0,
  questionRatio: 0,
  exclaimRatio: 0,
  ellipsisRatio: 0,
  emojiRatio: 0,
  particleRatio: 0,
  warmth: 0,
  directness: 0,
  playfulness: 0,
  formality: 0,
  confidence: 0,
  lastAt: null,
};

const EMOJI_PATTERN = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;
const PARTICLES = ['呀', '啦', '呢'];

export function createSpeechStyle() {
  return { ...DEFAULT_SPEECH_STYLE };
}

export function normalizeSpeechStyle(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const samples = Math.max(0, Math.round(Number(source.samples) || 0));
  return {
    samples,
    avgLength: Math.max(0, Math.min(300, Number(source.avgLength) || 0)),
    shortRatio: clamp01(source.shortRatio),
    longRatio: clamp01(source.longRatio),
    questionRatio: clamp01(source.questionRatio),
    exclaimRatio: clamp01(source.exclaimRatio),
    ellipsisRatio: clamp01(source.ellipsisRatio),
    emojiRatio: clamp01(source.emojiRatio),
    particleRatio: clamp01(source.particleRatio),
    warmth: clamp01(source.warmth),
    directness: clamp01(source.directness),
    playfulness: clamp01(source.playfulness),
    formality: clamp01(source.formality),
    confidence: clamp01(source.confidence || Math.min(1, samples / 14)),
    lastAt: typeof source.lastAt === 'string' ? source.lastAt : null,
  };
}

function mix(previous, next, alpha) {
  return previous + ((next ? 1 : 0) - previous) * alpha;
}

export function learnSpeechStyle(profile, text, now = new Date()) {
  const base = normalizeSpeechStyle(profile);
  const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!clean) return base;

  const length = [...clean].length;
  const alpha = base.samples === 0 ? 1 : 0.16;
  const samples = base.samples + 1;
  const question = /[?？]|吗|呢|什么|为什么|怎么|哪|谁|多少|多久|如何/.test(clean);
  const exclaim = /[!！]/.test(clean);
  const ellipsis = /…|\.{3,}/.test(clean);
  const emoji = EMOJI_PATTERN.test(clean);
  const particle = /(呀|啦|呢|嘛|哦|喔|咯|诶|欸|呗)[。！？!?…]*$/.test(clean);
  const warmth = /谢谢|感谢|辛苦|喜欢你|爱你|抱抱|摸摸|开心|温暖|陪你|晚安|早安/.test(clean);
  const directness = /^(你|快|去|别|不要|给我|帮我|打开|关|睡|停)|赶紧|马上|必须/.test(clean);
  const playfulness = /哈哈|嘿嘿|嘻嘻|笑死|233|😂|🤣|😊|😄|🐶|🐱/.test(clean);
  const formality = /您|请|麻烦|感谢|抱歉|不好意思/.test(clean);

  return {
    samples,
    avgLength: Number((base.avgLength + (length - base.avgLength) * alpha).toFixed(1)),
    shortRatio: mix(base.shortRatio, length <= 12, alpha),
    longRatio: mix(base.longRatio, length >= 32, alpha),
    questionRatio: mix(base.questionRatio, question, alpha),
    exclaimRatio: mix(base.exclaimRatio, exclaim, alpha),
    ellipsisRatio: mix(base.ellipsisRatio, ellipsis, alpha),
    emojiRatio: mix(base.emojiRatio, emoji, alpha),
    particleRatio: mix(base.particleRatio, particle, alpha),
    warmth: mix(base.warmth, warmth, alpha),
    directness: mix(base.directness, directness, alpha),
    playfulness: mix(base.playfulness, playfulness, alpha),
    formality: mix(base.formality, formality, alpha),
    confidence: clamp01(Math.max(base.confidence, Math.min(1, samples / 14))),
    lastAt: now instanceof Date ? now.toISOString() : new Date().toISOString(),
  };
}

export function shapeReplyForStyle(speak, profile) {
  const style = normalizeSpeechStyle(profile);
  const original = String(speak || '').trim();
  if (style.samples < 3 || !original) return original;

  const lines = original.split('\n');
  const informative =
    lines.length > 2 || /(^|\n)\s*[·\-]/.test(original) || /[：:]/.test(original);
  const terse = style.avgLength <= 16 || style.shortRatio > 0.55;

  if (terse && !informative) {
    if (
      lines.length === 2 &&
      lines[0].length >= 3 &&
      lines[0].length <= 34 &&
      /[。！？!?…]$/.test(lines[0])
    ) {
      lines.length = 1;
    } else if (lines.length === 1 && lines[0].length > 46) {
      const first = /^(.{8,46}?[。！？!?…])(.*)$/.exec(lines[0]);
      if (first) lines[0] = first[1];
    }
  }

  let shaped = lines.join('\n').trim();
  if (!shaped) return original;

  const ending = /([。！？!?…]+)$/.exec(shaped);
  if (style.ellipsisRatio > 0.22 && ending?.[1] === '。') {
    shaped = `${shaped.slice(0, -1)}……`;
  } else if (style.particleRatio > 0.28 && ending?.[1] === '。' && shaped.length < 42) {
    const particle = PARTICLES[style.samples % PARTICLES.length];
    shaped = `${shaped.slice(0, -1)}${particle}。`;
  }
  return shaped;
}

export function describeSpeechStyle(profile) {
  const style = normalizeSpeechStyle(profile);
  if (style.samples < 3) {
    return '它还在听你说话，暂时没总结出什么。';
  }
  const bits = [];
  if (style.avgLength <= 14 || style.shortRatio > 0.55) bits.push('你说话偏短');
  else if (style.avgLength >= 34 || style.longRatio > 0.4) bits.push('你愿意多说一点');
  else bits.push('你的句子长短比较自然');

  if (style.ellipsisRatio > 0.22) bits.push('常把话停在省略号里');
  if (style.exclaimRatio > 0.28) bits.push('语气有精神');
  if (style.particleRatio > 0.26) bits.push('句尾常带一点软音');
  if (style.emojiRatio > 0.16) bits.push('偶尔用表情');
  if (style.warmth > 0.26) bits.push('说话有温度');
  if (style.directness > 0.26) bits.push('喜欢直接说');
  if (style.formality > 0.26) bits.push('有时很客气');

  return `${bits.slice(0, 4).join('，')}。它还在慢慢习惯。`;
}
