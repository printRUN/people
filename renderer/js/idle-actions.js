export const IDLE_ACTIONS = [
  {
    id: 'stretch',
    expression: 'soft',
    duration: 2100,
    windows: ['morning', 'day'],
    weight: 3,
    line: '坐久了，伸一下。',
    sayChance: 0.18,
  },
  {
    id: 'yawn',
    expression: 'sleepy',
    duration: 2400,
    windows: ['night', 'morning'],
    weight: 2,
    lowEnergy: true,
    line: '……只是打了个哈欠。',
    sayChance: 0.14,
  },
  {
    id: 'look-left',
    expression: 'curious',
    duration: 2000,
    gaze: { x: -2.4, y: 0.3 },
    weight: 2,
    line: '那边好像有什么。',
    sayChance: 0.08,
  },
  {
    id: 'look-right',
    expression: 'curious',
    duration: 2000,
    gaze: { x: 2.4, y: 0.2 },
    weight: 2,
    line: '窗边亮了一点。',
    sayChance: 0.08,
  },
  {
    id: 'look-up',
    expression: 'soft',
    duration: 2100,
    gaze: { x: 0.4, y: -2.2 },
    windows: ['day', 'evening'],
    weight: 2,
    line: '光落在上面。',
    sayChance: 0.1,
  },
  {
    id: 'tidy-hair',
    expression: 'shy',
    duration: 1800,
    weight: 2,
    line: '头发又乱了。',
    sayChance: 0.12,
  },
  {
    id: 'fix-scarf',
    expression: 'soft',
    duration: 1800,
    weight: 2,
    line: '围巾歪了。',
    sayChance: 0.1,
  },
  {
    id: 'swing-legs',
    expression: 'playful',
    duration: 2400,
    weight: 2,
  },
  {
    id: 'tap-foot',
    expression: 'thinking',
    duration: 2200,
    weight: 2,
  },
  {
    id: 'sip-tea',
    expression: 'soft',
    duration: 2200,
    windows: ['morning', 'evening'],
    weight: 2,
    steam: true,
    line: '茶还温着。',
    sayChance: 0.16,
  },
  {
    id: 'water-bean',
    expression: 'curious',
    duration: 2200,
    weight: 2,
    particles: 'motes',
    particleCount: 4,
    line: '豆子今天也喝了一点。',
    sayChance: 0.14,
  },
  {
    id: 'read-page',
    expression: 'thinking',
    duration: 2800,
    windows: ['evening', 'night'],
    weight: 2,
    line: '这一页看了很久。',
    sayChance: 0.12,
  },
  {
    id: 'daydream',
    expression: 'soft',
    duration: 2800,
    windows: ['day', 'evening'],
    weight: 2,
    particles: 'sparkles',
    particleCount: 3,
    line: '光又挪了一点。',
    sayChance: 0.15,
  },
  {
    id: 'hum',
    expression: 'happy',
    duration: 2400,
    weight: 2,
    particles: 'motes',
    particleCount: 3,
    line: '调子又跑掉了。',
    sayChance: 0.12,
  },
  {
    id: 'doze',
    expression: 'sleepy',
    duration: 3000,
    windows: ['evening', 'night'],
    weight: 2,
    lowEnergy: true,
    line: '……就眯一会儿。',
    sayChance: 0.1,
  },
  {
    id: 'ear-twitch',
    expression: 'curious',
    duration: 1400,
    forms: ['cat'],
    weight: 2,
  },
  {
    id: 'sniff',
    expression: 'curious',
    duration: 1700,
    weight: 2,
  },
  {
    id: 'sneeze',
    expression: 'shy',
    duration: 1200,
    weight: 1,
    nudge: true,
    particles: 'motes',
    particleCount: 3,
    line: '……阿嚏。',
    sayChance: 0.2,
  },
  {
    id: 'hug-knees',
    expression: 'soft',
    duration: 2600,
    weight: 2,
    lowEnergy: true,
    line: '今天想缩成小一点。',
    sayChance: 0.1,
  },
  {
    id: 'look-cup',
    expression: 'soft',
    duration: 1900,
    gaze: { x: -2.2, y: 1.9 },
    weight: 2,
    steam: true,
    line: '杯子里还有一点温。',
    sayChance: 0.08,
  },
  {
    id: 'look-sprout',
    expression: 'curious',
    duration: 1900,
    gaze: { x: 2.2, y: 1.4 },
    weight: 2,
    line: '豆芽又高了一点。',
    sayChance: 0.1,
  },
  {
    id: 'count-leaves',
    expression: 'thinking',
    duration: 2300,
    weight: 1,
    particles: 'motes',
    particleCount: 3,
    line: '一、二、三……又数乱了。',
    sayChance: 0.13,
  },
  {
    id: 'lean-back',
    expression: 'soft',
    duration: 2400,
    windows: ['evening'],
    weight: 2,
    line: '靠一会儿。',
    sayChance: 0.08,
  },
  {
    id: 'shiver',
    expression: 'sad',
    duration: 1500,
    weight: 1,
    line: '有点凉。',
    sayChance: 0.14,
  },
  {
    id: 'tilt-head',
    expression: 'curious',
    duration: 1900,
    weight: 2,
  },
  {
    id: 'small-wave',
    expression: 'happy',
    duration: 1600,
    weight: 2,
    particles: 'hearts',
    particleCount: 2,
    line: '嗯，我在这儿。',
    sayChance: 0.12,
  },
  {
    id: 'sigh',
    expression: 'sad',
    duration: 2200,
    weight: 1,
    lowEnergy: true,
    line: '今天过得有点快。',
    sayChance: 0.1,
  },
  {
    id: 'pat-cushion',
    expression: 'soft',
    duration: 1900,
    weight: 1,
    line: '这里的布有点软。',
    sayChance: 0.06,
  },
  {
    id: 'adjust-sleeve',
    expression: 'soft',
    duration: 1800,
    weight: 1,
  },
  {
    id: 'fidget',
    expression: 'thinking',
    duration: 2200,
    weight: 1,
  },
  {
    id: 'stretch-neck',
    expression: 'curious',
    duration: 2000,
    windows: ['day'],
    weight: 1,
    line: '外面是不是要下雨了。',
    sayChance: 0.1,
  },
  {
    id: 'chin-rest',
    expression: 'thinking',
    duration: 2500,
    weight: 1,
    line: '让我想一下。',
    sayChance: 0.08,
  },
  {
    id: 'drum-fingers',
    expression: 'thinking',
    duration: 2100,
    weight: 1,
    line: '等你想好。',
    sayChance: 0.06,
  },
];

const TIME_WINDOWS = [
  { id: 'morning', from: 5, to: 11 },
  { id: 'day', from: 11, to: 17 },
  { id: 'evening', from: 17, to: 22 },
  { id: 'night', from: 22, to: 5 },
];

export function idleWindowForHour(hour) {
  const safeHour = ((Number(hour) || 0) % 24 + 24) % 24;
  return TIME_WINDOWS.find(({ from, to }) =>
    from < to ? safeHour >= from && safeHour < to : safeHour >= from || safeHour < to,
  )?.id || 'day';
}

export function selectIdleAction({
  hour = 12,
  energy = 70,
  species = 'human',
  recent = [],
} = {}) {
  const window = idleWindowForHour(hour);
  const lowEnergy = Number(energy) < 35;
  let candidates = IDLE_ACTIONS.filter((action) => {
    if (action.forms && !action.forms.includes(species)) return false;
    if (action.windows && !action.windows.includes(window)) return false;
    return true;
  });
  if (!candidates.length) {
    candidates = IDLE_ACTIONS.filter(
      (action) => !action.forms || action.forms.includes(species),
    );
  }
  if (!candidates.length) candidates = IDLE_ACTIONS;
  const recentIds = new Set((recent || []).slice(-6));
  let pool = candidates.filter((action) => !recentIds.has(action.id));
  if (!pool.length) pool = candidates;
  const weighted = pool.map((action) => {
    let weight = Math.max(0.1, Number(action.weight) || 1);
    if (lowEnergy) weight *= action.lowEnergy ? 2.4 : 0.65;
    return { action, weight };
  });
  const total = weighted.reduce((sum, item) => sum + item.weight, 0);
  let roll = Math.random() * total;
  for (const item of weighted) {
    roll -= item.weight;
    if (roll <= 0) return item.action;
  }
  return weighted[weighted.length - 1].action;
}
