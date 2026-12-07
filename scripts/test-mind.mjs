import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Mind, createInitialState, dateKey } from '../renderer/js/mind.js';
import {
  buildStylePrompt,
  generateStyle,
  inferStyleLocally,
  normalizeStyle,
  normalizeUsage,
} from '../renderer/js/style-lab.js';
import {
  describeSpeechStyle,
  learnSpeechStyle,
  shapeReplyForStyle,
} from '../renderer/js/speech-style.js';
import {
  IDLE_ACTIONS,
  idleWindowForHour,
  selectIdleAction,
} from '../renderer/js/idle-actions.js';

const t0 = new Date('2026-12-04T10:00:00+08:00');
const state = createInitialState(t0);
state.flags.onboarded = true;
state.lastSeenAt = t0.toISOString();
state.userName = '小林';

const mind = new Mind(state, t0);
assert.equal(mind.getStateForTest().flags.onboarded, true);
assert.equal(mind.getStateForTest().habits.length, 8);
assert.equal(mind.getStateForTest().intentions.filter((item) => item.status === 'active').length, 2);
assert.ok(mind.getSnapshot(t0).pendingQuestions.length >= 1);

// Name and memory
const named = mind.handleUserInput('我叫阿林', t0);
assert.match(named.speak, /阿林/);
assert.equal(mind.getStateForTest().userName, '阿林');

// Preference is remembered without treating it as a pet command.
mind.handleUserInput('我喜欢下雨天，但不喜欢淋湿鞋。', t0);
assert.ok(mind.getStateForTest().memories.some((memory) => memory.text.includes('下雨天')));

// Questions: ask, answer, and keep the answer.
const question = mind.askQuestionById('company', t0);
assert.ok(question, 'a queued question can be asked');
const answer = mind.answerActiveQuestion('不一定，有时候各做各的也算陪着。', t0);
assert.match(answer.text, /少说|多坐|听见|记下/);
assert.equal(mind.getActiveQuestion(), null);
assert.ok(
  mind.getStateForTest().questionHistory.some(
    (item) => item.id === 'company' && item.answer && item.answeredAt,
  ),
);

// Intentions can be helped, and progress moves forward.
const bean = mind.getStateForTest().intentions.find((item) => item.key === 'bean');
const before = mind.getProgress(bean);
const help = mind.helpIntention(bean.id, new Date(t0.getTime() + 30000));
assert.equal(help.ok, true);
assert.ok(mind.getProgress(bean) >= before);

// Habits can be taught to it, and only user habits can be removed.
const added = mind.addHabit({ title: '每晚抹一点手霜', time: '22:10' }, t0);
assert.equal(added.ok, true);
assert.equal(mind.getStateForTest().habits.filter((habit) => habit.source === 'user').length, 1);
const userHabit = mind.getStateForTest().habits.find((habit) => habit.source === 'user');
assert.equal(mind.removeHabit(userHabit.id), true);
assert.equal(mind.removeHabit('tea'), false);

// A five-hour absence produces a catch-up note and offline progress.
const clone = JSON.parse(JSON.stringify(mind.serialize(t0)));
clone.lastSeenAt = t0.toISOString();
const later = new Date(t0.getTime() + 5 * 60 * 60 * 1000);
const afterAbsence = new Mind(clone, later);
const catchup = afterAbsence.consumeCatchup();
assert.ok(catchup?.text.includes('你回来啦'), 'catch-up line exists');
assert.ok(
  afterAbsence.getStateForTest().needs.social < 100,
  'needs advanced while away',
);

// Diary and habit log use local date keys.
assert.equal(dateKey(t0), '2026-12-04');
assert.ok(mind.getStateForTest().dayStats.date);

// Style lab: one sentence + choices becomes a complete visual/persona spec,
// and a model response cannot override the user's chosen species or voice.
const answers = {
  sentence: '像雨后窗台上的一只小猫，安静地陪我把今天过完。',
  mood: 'forest',
  form: 'cat',
  voice: 'gentle',
  company: 'rain',
  flaw: 'daze',
};
const prompt = buildStylePrompt(answers);
assert.ok(prompt.includes(answers.sentence));
assert.ok(prompt.includes('species 必须输出 "cat"'));
assert.ok(prompt.includes('voice 必须输出 "gentle"'));
const localStyle = inferStyleLocally(answers, 0);
assert.equal(localStyle.species, 'cat');
assert.equal(localStyle.voice, 'gentle');
assert.match(localStyle.name, /[\u4e00-\u9fa5A-Za-z]/);
assert.ok(localStyle.palette.accent.startsWith('#'));
assert.ok(localStyle.habit.title.length > 2);
assert.ok(localStyle.intention.steps.length >= 2);
assert.ok(localStyle.assistant.duty.length > 2);
assert.match(prompt, /assistant/);
const corrected = normalizeStyle({ ...localStyle, species: 'deer', voice: 'playful' }, answers);
assert.equal(corrected.species, 'cat');
assert.equal(corrected.voice, 'gentle');
const fallback = await generateStyle({
  answers,
  variant: 1,
  callAI: async () => ({ ok: false, error: 'mock unavailable' }),
});
assert.equal(fallback.source, 'local');
assert.equal(fallback.style.species, 'cat');
assert.equal(normalizeUsage({ prompt_tokens: 12, completion_tokens: 8 }).total, 20);

const success = await generateStyle({
  answers,
  callAI: async () => ({
    ok: true,
    text: JSON.stringify(localStyle),
    usage: { prompt_tokens: 120, completion_tokens: 80, total_tokens: 200 },
  }),
});
assert.equal(success.source, 'ai');
assert.equal(success.usage.total, 200);
assert.ok(success.style.assistant.duty);

// Applying a style seeds its little habit and its own small intention.
const styleState = createInitialState(t0);
styleState.flags.onboarded = true;
styleState.lastSeenAt = t0.toISOString();
const styledMind = new Mind(styleState, t0);
styledMind.applyStyle(fallback.style, { fresh: true, now: t0 });
const styled = styledMind.getStateForTest();
assert.equal(styled.petName, fallback.style.name);
assert.ok(styled.habits.some((habit) => habit.source === 'style'));
assert.ok(styled.intentions.some((intention) => intention.key === 'style-intent'));
assert.ok(styled.style.catchphrases.length > 0);
const identity = styledMind.handleUserInput('你是谁？', t0);
assert.ok(identity.speak.includes(fallback.style.name));

// User routines become a linked companion habit; either side completing marks
// both, and it stays a local bubble reminder rather than an OS notification.
const routine = styledMind.addUserRoutine({ title: '起来走两步', time: '15:00' }, t0);
assert.equal(routine.ok, true);
assert.equal(routine.habit.source, 'assist');
assert.equal(routine.habit.linkedRoutineId, routine.routine.id);
assert.ok(routine.habit.invite);
assert.match(routine.habit.inviteLine, /起来走两步/);
const completedRoutine = styledMind.completeUserRoutine(routine.routine.id, t0);
assert.equal(completedRoutine.ok, true);
const routineSnapshot = styledMind.getSnapshot(t0);
assert.equal(routineSnapshot.userRoutines[0].doneToday, true);
const linkedLog = styled.habitLog[dateKey(t0)][routine.habit.id];
assert.equal(linkedLog.status, 'shared');

// Token accounting is visible to the user and keeps a daily + lifetime ledger.
const usage = styledMind.recordAIUsage(
  { prompt_tokens: 120, completion_tokens: 80, total_tokens: 200 },
  'style',
  t0,
);
assert.equal(usage.todayTokens, 200);
assert.equal(usage.todayCalls, 1);
assert.equal(styledMind.getSnapshot(t0).aiUsage.totalTokens, 200);

// At the linked time, the pet emits a bubble reminder through the normal habit
// event path. No OS notification or model call is involved.
const reminderState = createInitialState(t0);
reminderState.flags.onboarded = true;
reminderState.lastSeenAt = t0.toISOString();
const reminderMind = new Mind(reminderState, t0);
reminderMind.applyStyle(fallback.style, { fresh: true, now: t0 });
const reminder = reminderMind.addUserRoutine({ title: '喝一杯水', time: '10:00' }, t0);
const reminderEvents = [];
reminderMind.onEvent((event) => reminderEvents.push(event));
const reminderDay = dateKey(t0);
for (const habit of reminderMind.getStateForTest().habits) {
  if (habit.id === reminder.habit.id) continue;
  reminderMind.getStateForTest().habitLog[reminderDay] =
    reminderMind.getStateForTest().habitLog[reminderDay] || {};
  reminderMind.getStateForTest().habitLog[reminderDay][habit.id] = { status: 'done' };
}
await reminderMind._maybeHabit(new Date(t0.getTime() + 60 * 1000), { allowSpeech: true });
assert.ok(
  reminderEvents.some(
    (event) => event.type === 'habit' && event.habit?.id === reminder.habit.id,
  ),
);

// Speech style is learned from actual messages, then used to shape replies
// without replacing the pet's own voice.
let speechStyle = learnSpeechStyle(null, '嗯。', t0);
for (let i = 0; i < 6; i += 1) {
  speechStyle = learnSpeechStyle(speechStyle, '好。', t0);
}
assert.ok(speechStyle.samples >= 7);
assert.ok(speechStyle.shortRatio > 0.8);
assert.equal(shapeReplyForStyle('第一句。\n第二句。', speechStyle), '第一句。');
assert.ok(describeSpeechStyle(speechStyle).includes('短'));

let ellipsisStyle = learnSpeechStyle(null, '我想想……', t0);
for (let i = 0; i < 4; i += 1) {
  ellipsisStyle = learnSpeechStyle(ellipsisStyle, '再说吧……', t0);
}
assert.match(shapeReplyForStyle('我在。', ellipsisStyle), /……$/);

const chatMind = new Mind(createInitialState(t0), t0);
chatMind.state.flags.onboarded = true;
const firstReply = chatMind.handleUserInput('嗯。', t0);
assert.ok(firstReply.speak);
assert.ok(chatMind.getSnapshot(t0).conversation.length >= 2);
assert.equal(chatMind.getSnapshot(t0).chatStyle.samples, 1);
assert.ok(chatMind.getSnapshot(t0).speechStyleSummary);
assert.ok(chatMind.getStateForTest().conversation.some((message) => message.role === 'user'));

const oldChatState = createInitialState(t0);
oldChatState.flags.onboarded = true;
oldChatState.conversation = [
  { role: 'user', text: '嗯。', at: t0.toISOString() },
  { role: 'pet', text: '我在。', at: t0.toISOString() },
  { role: 'user', text: '好。', at: t0.toISOString() },
];
const oldChatMind = new Mind(oldChatState, t0);
assert.equal(oldChatMind.getSnapshot(t0).chatStyle.samples, 2);

// There is a broad library of local self-idle actions, weighted by time of day,
// energy and the pet's own form. None of them call a model.
assert.ok(IDLE_ACTIONS.length >= 30);
assert.equal(new Set(IDLE_ACTIONS.map((action) => action.id)).size, IDLE_ACTIONS.length);
const sceneCss = readFileSync(new URL('../renderer/styles/scene.css', import.meta.url), 'utf8');
for (const action of IDLE_ACTIONS) {
  assert.ok(sceneCss.includes(`data-gesture="${action.id}"`), `${action.id} needs CSS`);
}
assert.equal(idleWindowForHour(8), 'morning');
assert.equal(idleWindowForHour(13), 'day');
assert.equal(idleWindowForHour(19), 'evening');
assert.equal(idleWindowForHour(2), 'night');
for (let i = 0; i < 40; i += 1) {
  const action = selectIdleAction({
    hour: 2,
    energy: 18,
    species: 'human',
    recent: IDLE_ACTIONS.slice(0, 5).map((item) => item.id),
  });
  assert.ok(action && action.id);
  assert.ok(!action.forms || action.forms.includes('human'));
  assert.ok(!action.windows || action.windows.includes('night'));
}
for (let i = 0; i < 40; i += 1) {
  const action = selectIdleAction({
    hour: 12,
    energy: 80,
    species: 'cat',
    recent: [],
  });
  assert.ok(action && action.id);
  assert.ok(!action.forms || action.forms.includes('cat'));
}
assert.ok(IDLE_ACTIONS.find((action) => action.id === 'ear-twitch')?.forms.includes('cat'));

console.log('mind tests passed');
