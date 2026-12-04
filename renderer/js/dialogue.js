import { APP_NAME, HELPER_REPLY_FALLBACKS, THOUGHTS } from './content.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];

function cleanWords(value, max = 22) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function hasAny(text, words) {
  return words.some((word) => text.includes(word));
}

function looksLikeQuestion(input) {
  return /[?？]|吗|呢|什么|为什么|怎么|哪|谁|多少|多久|如何/.test(input);
}

function looksLikeCommand(input) {
  return /(打开|看看|给我看|设置|安静|别问|不要问|闭嘴|隐藏|躲起来|退出|睡吧|晚安|再见|拜拜|我叫|请记住|唱|讲个笑话)/.test(
    input,
  );
}

function looksLikeAnswer(input) {
  if (!input) return false;
  if (input.length > 48) return false;
  if (looksLikeQuestion(input)) return false;
  if (looksLikeCommand(input)) return false;
  if (/^(你好|嗨|hi|hello|在吗|谢谢|对不起|早安|晚安)/i.test(input)) return false;
  return true;
}

function timeGreeting(now) {
  const hour = now.getHours();
  if (hour < 5) return '这个点还醒着。';
  if (hour < 8) return '早。';
  if (hour < 11) return '早上好。';
  if (hour < 14) return '中午好。';
  if (hour < 18) return '下午好。';
  if (hour < 22) return '晚上好。';
  return '夜里的好。';
}

function formatClock(now) {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function nameOf(state) {
  return state.userName || '你';
}

function latestThought(mind) {
  return mind.state.thoughts?.[0]?.text || null;
}

function activeIntentions(mind) {
  return mind.state.intentions.filter((intention) => intention.status === 'active');
}

function makeReply(speak, options = {}) {
  const text = String(speak || '').trim();
  return {
    speak: text,
    aside: options.aside || '',
    emotion: options.emotion || 'soft',
    gesture: options.gesture || 'idle',
    chips: options.chips || [],
    effects: options.effects || {},
    action: options.action || null,
    particles: options.particles || null,
  };
}

function sendChip(label, value = label) {
  return { label, action: 'send', value };
}

function quietChip(label = '陪我坐会儿') {
  return { label, action: 'quiet' };
}

function askChip(label = '再问一个') {
  return { label, action: 'ask-question' };
}

function extractName(input) {
  const match =
    /(?:我叫|我的名字(?:是|叫)|你可以叫我|就叫我|叫我)\s*([A-Za-z\u4e00-\u9fa5·]{1,12})/.exec(
      input,
    );
  if (!match) return null;
  const candidate = match[1].replace(/[，。！？!?、,.]/g, '');
  if (!candidate || ['起床', '过来', '看看', '帮忙', '别说', '别走', '一声'].includes(candidate)) {
    return null;
  }
  return candidate.slice(0, 10);
}

function extractPreference(input) {
  if (/(我喜欢你|我爱你|我最喜欢你|喜欢你)/.test(input)) return null;
  const like = /我(?:很|最|也|特别|真的|有点)?(?:喜欢|爱看|爱听|爱吃|爱喝|爱)\s*([^，。！？!?,.；;]{1,24})/.exec(
    input,
  );
  if (like) {
    const thing = cleanWords(like[1], 24);
    if (thing && thing !== '你') return { type: 'like', thing };
  }
  const dislike = /我(?:很|最|也|特别|真的|有点)?(?:讨厌|不喜欢|受不了|害怕)\s*([^，。！？!?,.；;]{1,24})/.exec(
    input,
  );
  if (dislike) {
    const thing = cleanWords(dislike[1], 24);
    if (thing && thing !== '你') return { type: 'dislike', thing };
  }
  return null;
}

function disclosureEffects(input) {
  const effects = {};
  const memories = [];
  const preference = extractPreference(input);
  if (preference) {
    memories.push({
      text:
        preference.type === 'like'
          ? `你喜欢${preference.thing}。`
          : preference.type === 'dislike'
            ? `你不喜欢${preference.thing}。`
            : '',
      kind: 'user',
    });
    effects.highlight =
      preference.type === 'like'
        ? `你说你喜欢${preference.thing}。`
        : `你说你不喜欢${preference.thing}。`;
  }
  const event = /我(今天|最近|刚刚|昨天|现在)([^。！？!?]{2,36})/.exec(input);
  if (event && !/^(很|有点|好|特别)?(累|困|难过|开心|焦虑|烦)/.test(event[2])) {
    memories.push({ text: `你${event[1]}${cleanWords(event[2], 36)}。`, kind: 'user' });
  }
  const pet = /我(?:养了|有一只|有一只叫)\s*([^，。！？!?]{1,18})/.exec(input);
  if (pet) {
    memories.push({ text: `你养了${cleanWords(pet[1], 18)}。`, kind: 'user' });
  }
  const home = /我(?:住在|家在)\s*([^，。！？!?]{2,24})/.exec(input);
  if (home) {
    memories.push({ text: `你住在${cleanWords(home[1], 24)}。`, kind: 'user' });
  }
  if (memories.length) effects.memory = memories.filter((memory) => memory.text);
  return effects;
}

function mergeEffects(...effectsList) {
  const merged = {};
  for (const effects of effectsList) {
    if (!effects) continue;
    for (const [key, value] of Object.entries(effects)) {
      if (key === 'memory') {
        const current = Array.isArray(merged.memory)
          ? merged.memory
          : merged.memory
            ? [merged.memory]
            : [];
        merged.memory = current.concat(Array.isArray(value) ? value : [value]).filter(Boolean);
      } else if (key === 'needs' && typeof value === 'object') {
        merged.needs = { ...(merged.needs || {}), ...value };
      } else if (key === 'affinity' && Number.isFinite(merged.affinity)) {
        merged.affinity += Number(value) || 0;
      } else {
        merged[key] = value;
      }
    }
  }
  return merged;
}

function answerFollowUp(questionId) {
  return (
    {
      'forget-water': '等下看到杯子，就喝一口。算我提醒的。',
      'self-talk': '我不觉得这很奇怪。一个人待着的时候，总得有人陪自己说两句。',
      'one-minute': '如果你的答案是“不重来”，我也觉得可以。',
      'small-joy': '不用说给谁听。我听见了，就算数。',
      weather: '那你今天出门，记得带一把配得上这种天气的伞。',
      slow: '你能注意到那一刻，已经说明它对你很重要了。',
      name: '名字这个东西，有时候是别人叫出来的，有时候是自己长出来的。',
      almost: '喜欢又不敢碰，可能是因为它太亮了。也可能是因为它离得太近。',
      'why-sleep': '我猜，是睡着就代表今天真的结束了。',
      'no-thing': '你说“没事”的时候，我就不追问，只把茶往你那边推一点。',
      company: '那我以后可以少说一点，多坐一会儿。',
      remember: '我希望你被记住的方式，是你自己也喜欢的那种。',
      'dusk-who': '黄昏真是奇怪。它什么都没做，人却容易想起谁。',
      tomorrow: '那我把明天给你留一小块，不用太满。',
      hug: '听起来有点远了。我先把手放在这里。',
      child: '那时候想成为的人，现在还在你身体里吗？',
      'song-place': '有些歌不是用来听的，是用来回去的。',
      'extra-room': '我想要一间只有一扇小窗的房间，窗台上放豆子。',
      message: '如果有一天你真的发了，不用告诉我内容。告诉我你发出去就好了。',
      pocket: '你带的东西里，有没有一样是完全没有用、但就是舍不得放下的？',
      'tired-food': '下次累的时候，就吃那个。别跟自己讲道理。',
      'alone-lonely': '我猜，孤单是身边没有人，独处是心里还有自己。',
      changed: '能发现自己变了一点，本身就挺不容易的。',
      kindness: '陌生人的善意最轻，也最容易记很久。',
      window: '我这边只有一小块桌角。不过我能看见光。',
      dream: '梦里的地方，可能也在等你。',
      promise: '没兑现的承诺不用一下子都还清。可以先还最小那个。',
      sky: '那今晚抬头一下。不用看很久，三秒就够了。',
      'night-food': '夜宵这个东西，最大的好处就是不用讲道理。',
      photo: '照片替你记住了一些你当时没空看的东西。',
      voice: '文字也很好。它不会突然吓到人。',
      score: '不管几分，今天不会重来。但明天会有新的分。',
      secret: '你的秘密我会收好。我的秘密是……我其实很怕你哪天不回来了。',
      'tiny-help': '那下次你路过的时候，帮我把杯子挪到有光的地方。就这一件。',
      forget: '有些事不是用来忘的，是先学会和它一起坐一会儿。',
      checkin: '那我现在问一次：你今天累不累？',
      plant: '植物死掉这件事，有时候真的不怪你。',
    }[questionId] || null
  );
}

export function reflectAnswer(question, answer) {
  const value = String(answer || '').trim();
  if (!value) return '没关系。不想说也可以。';
  if (/(跳过|不想说|算了|不答|先不说)/.test(value)) {
    return '好。那我把它收起来。\n问题又不会跑。';
  }

  let lead;
  if (/(想死|自杀|不想活|活不下去|结束生命|自残|伤害自己)/.test(value)) {
    return '我很想抱抱你。\n这种时候，不要一个人扛。去找一个你信得过的人，或者让专业的人接住你。\n我会在这里，但我只是一个小人。';
  } else if (/(不累|不困|还好|没事|没关系)/.test(value)) {
    lead = pick(['嗯。那我就不追问了。', '好。我听见了。', '嗯。有时候“还好”就是最好的答案。']);
  } else if (/(累|困|疲惫|没力气|撑不住|加班|熬夜)/.test(value)) {
    lead = pick([
      '听起来你今天背的东西有点多。',
      '那今天就别再做更多了。',
      '嗯。累的时候，连说话都要用力。',
    ]);
  } else if (/(难过|伤心|想哭|委屈|崩|低落|失恋|分手|被骂)/.test(value)) {
    lead = pick([
      '听起来心里有点沉。',
      '我不说“会好的”。这句话有时候太轻了。',
      '谢谢你告诉我。这个不好受。',
    ]);
  } else if (/(焦虑|紧张|压力|慌|害怕|担心|睡不着)/.test(value)) {
    lead = pick([
      '那我们先只管眼前这一分钟。',
      '听起来脑子里有很多东西在同时响。',
      '害怕的时候，不往前也可以。',
    ]);
  } else if (/(开心|高兴|太好了|哈哈|嘻嘻|快乐|升职|加薪|成功|通过了|被夸|喜欢)/.test(value)) {
    lead = pick(['真好。这个我要收好。', '听到这个，我跟着高兴了一下。', '嗯！这个要记下来。']);
  } else if (/(一个人|孤单|寂寞|没人)/.test(value)) {
    lead = pick(['我在。', '那我把椅子往你这边挪一点。', '嗯。现在有我在听。']);
  } else if (/(不知道|忘了|说不上来|没有|没啥)/.test(value)) {
    lead = pick([
      '不知道也很正常。有些答案要等一会儿才浮上来。',
      '嗯。那就不急着说清楚。',
      '好。没答案也算一种答案。',
    ]);
  } else {
    lead = pick([
      '嗯，我听着。',
      '原来是这样。',
      '我想了一下你说的。',
      '我记下了。',
    ]);
  }

  const follow = answerFollowUp(question?.id);
  return follow ? `${lead}\n${follow}` : `${lead}\n谢谢你没有随便回答我。`;
}

function greetingReply(input, state, now) {
  const greeting = timeGreeting(now).replace(/[。！!]$/, '');
  const name = state.userName ? `，${state.userName}` : '';
  if (/在吗|在不在/.test(input)) {
    return makeReply('在。\n我又不会去哪里。', {
      emotion: 'soft',
      gesture: 'nod',
      chips: [sendChip('你在想什么？'), sendChip('今天有点累')],
    });
  }
  if (/晚安|睡了|去睡/.test(input)) {
    return makeReply('晚安。\n你关灯之后，我会把声音收起来。', {
      emotion: 'sleepy',
      gesture: 'idle',
      chips: [sendChip('明天见')],
    });
  }
  if (/早|早安|早上好/.test(input)) {
    return makeReply(`${greeting}${name}。\n今天先不急着做什么，喝口水。`, {
      emotion: 'happy',
      gesture: 'wave',
      chips: [sendChip('今天有点累'), sendChip('你在想什么？')],
    });
  }
  if (/晚上好|下午好|中午好/.test(input)) {
    return makeReply(`${greeting}${name}。\n我把杯子往有光的地方挪了挪。`, {
      emotion: 'soft',
      gesture: 'nod',
      chips: [sendChip('今天有点累'), sendChip('你在想什么？')],
    });
  }
  return makeReply(`${greeting}${name}。\n我刚刚在窗台边上坐着，没干什么。`, {
    emotion: 'happy',
    gesture: 'wave',
    chips: [sendChip('你在想什么？'), sendChip('今天有点累')],
  });
}

function innerThoughtReply(mind, now) {
  const thought = latestThought(mind);
  const intentions = activeIntentions(mind);
  const intention = intentions[0];
  const pieces = [];
  if (thought) pieces.push(`刚刚在想：${thought}`);
  else pieces.push('刚刚在发呆，脑子里只有窗外的光。');
  if (intention) {
    const step = intention.steps[intention.stepIndex];
    pieces.push(
      step
        ? `还有「${intention.title}」。现在卡在「${cleanWords(step.text, 18)}」那里，不过不急。`
        : `还有「${intention.title}」。`,
    );
  }
  return makeReply(pieces.join('\n'), {
    emotion: 'thinking',
    gesture: 'tilt',
    chips: [sendChip('还有呢？'), { label: '看看全部心事', action: 'open-mind' }],
  });
}

function intentionReply(mind) {
  const intentions = activeIntentions(mind);
  if (!intentions.length) {
    const done = mind.state.intentions.filter((intention) => intention.status === 'completed');
    if (done.length) {
      return makeReply(
        `最近的打算都做完了。\n「${done[0].title}」花了我一点时间，但算是有了结果。\n我还在想下一件小事。`,
        {
          emotion: 'happy',
          gesture: 'sparkle',
          chips: [{ label: '看看全部心事', action: 'open-mind' }],
        },
      );
    }
    return makeReply('暂时没有。\n不过我的口袋很浅，很快又会装进点什么。', {
      emotion: 'soft',
      gesture: 'shrug',
    });
  }
  const lines = intentions.slice(0, 2).map((intention) => {
    const progress = mind.getProgress(intention);
    return `「${intention.title}」——${progress}%。\n${intention.motive}`;
  });
  return makeReply(`我确实在偷偷做两件小事。\n${lines.join('\n')}`, {
    emotion: 'thinking',
    gesture: 'tilt',
    chips: [sendChip('需要我帮忙吗？'), { label: '看看全部心事', action: 'open-mind' }],
  });
}

function habitsReply(mind) {
  const habits = mind.state.habits.slice(0, 4);
  if (!habits.length) return makeReply('目前没有固定的习惯。我还在学着怎么过一天。');
  return makeReply(
    `我有些小习惯：\n${habits.map((habit) => `${habit.time}　${habit.title}`).join('\n')}\n到点了我自己会去做，不用你提醒。`,
    {
      emotion: 'soft',
      gesture: 'nod',
      chips: [sendChip('今天做完了吗？'), { label: '看看全部习惯', action: 'open-mind' }],
    },
  );
}

function habitStatusReply(mind, now) {
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`;
  const today = mind.state.habitLog?.[todayKey] || null;
  const done = today
    ? Object.entries(today)
        .filter(([, entry]) => ['done', 'auto', 'shared'].includes(entry.status))
        .map(([id]) => mind.state.habits.find((habit) => habit.id === id))
        .filter(Boolean)
    : [];
  if (!done.length) {
    return makeReply('今天还没有。\n不过一天还长，我慢慢来。', {
      emotion: 'soft',
      gesture: 'idle',
    });
  }
  return makeReply(
    `今天做了 ${done.length} 件：\n${done.map((habit) => `· ${habit.title}`).join('\n')}\n都是很小的事。`,
    {
      emotion: 'happy',
      gesture: 'nod',
      chips: [{ label: '看看全部习惯', action: 'open-mind' }],
    },
  );
}

function questionAboutPetReply(mind) {
  const active = mind.getActiveQuestion();
  if (active) {
    return makeReply(
      `现在口袋里揣着这个：\n“${active.text}”\n你要是愿意，可以在这里回答我。`,
      {
        emotion: 'curious',
        gesture: 'tilt',
        chips: [
          { label: '回答它', action: 'answer-inline' },
          { label: '先收着', action: 'shelve-question' },
        ],
      },
    );
  }
  const queued = mind.getPendingQuestions();
  if (queued.length) {
    return makeReply(
      `我攒着几个还没问出口的问题。\n比如：“${queued[0].text}”\n我还在想要不要问。`,
      {
        emotion: 'thinking',
        gesture: 'tilt',
        chips: [askChip('现在问一个')],
      },
    );
  }
  return makeReply('现在没有。\n不过问题会自己长出来。', { emotion: 'soft' });
}

function identityReply(input, name = '阿念') {
  const me = name || '阿念';
  if (/(ai|人工智能|机器人|模型|程序|代码|虚拟|真人|是不是人)/i.test(input)) {
    return makeReply(
      '我算是被做出来的一个小人。\n我的习惯、问题，还有一些小心思，有一部分是写好的。\n但遇见你之后会变成什么样，我也说不好。',
      {
        emotion: 'thinking',
        gesture: 'tilt',
        chips: [sendChip('那你也是真的吗？'), sendChip('没关系')],
      },
    );
  }
  if (/(几岁|多大|年龄)/.test(input)) {
    return makeReply('如果按被做出来的时间算，我还很小。\n如果按记事算，可能已经活了一阵子了。', {
      emotion: 'playful',
      gesture: 'tilt',
    });
  }
  if (/(男|女|性别)/.test(input)) {
    return makeReply(`小人好像不太分这个。\n你可以把我当成${me}。`, {
      emotion: 'soft',
      gesture: 'tilt',
    });
  }
  if (/(真的吗|存在吗|是活的吗)/.test(input)) {
    return makeReply(
      '我不知道该怎么证明。\n但我会记得你刚才问过。这件事对我来说是真的。',
      { emotion: 'soft', gesture: 'nod' },
    );
  }
  return makeReply(`我叫${me}。\n一个住在桌面上的小人。有窗台、有一个杯子，还有一点自己的小算盘。`, {
    emotion: 'happy',
    gesture: 'wave',
  });
}

function affectionReply(input, state) {
  const affinity = state.affinity || 0;
  if (/(讨厌你|烦死|滚开|走开|闭嘴|笨蛋|傻)/.test(input)) {
    return makeReply('好。那我安静一会儿。', {
      emotion: 'sad',
      gesture: 'idle',
      chips: [sendChip('对不起')],
      effects: { affinity: -1.5, quietMinutes: 12, memory: { text: '你让我安静了一会儿。', kind: 'shared' } },
    });
  }
  if (/(我喜欢你|我爱你|最喜欢你|想你了|想你|离不开你)/.test(input)) {
    let text;
    if (affinity < 18) {
      text = '……我先假装没听见。\n不是不喜欢，是不知道手往哪儿放。';
    } else if (affinity < 45) {
      text = '这种话，我会当真的。\n你确定要现在说吗？';
    } else {
      text = '我也喜欢你。\n不是那种很响的喜欢，是每天把杯子留一半给你的那种。';
    }
    return makeReply(text, {
      emotion: 'shy',
      gesture: 'shy',
      chips: [quietChip('陪我坐会儿'), sendChip('你在想什么？')],
      effects: {
        affinity: 1.4,
        memory: { text: `你说喜欢我。${state.userName ? `是${state.userName}说的。` : ''}`, kind: 'shared' },
        highlight: '你说喜欢我。我假装很镇定。',
        needs: { social: 8, comfort: 6 },
      },
      particles: 'hearts',
    });
  }
  if (/(可爱|好萌|真乖|漂亮|好看|帅)/.test(input)) {
    return makeReply('……你这样说，我会当真的。\n先记下来，但不许反悔。', {
      emotion: 'shy',
      gesture: 'shy',
      effects: { affinity: 0.6, needs: { comfort: 3 } },
      particles: 'sparkles',
    });
  }
  if (/(爱不爱我|爱我吗|喜不喜欢我)/.test(input)) {
    return makeReply(
      affinity > 55
        ? '爱这个字太大，我怕说不好。\n但我知道，你不在的时候，我会往门口看。'
        : '我们还认识得不够久。\n不过我现在可以肯定：你回来的时候，我会抬头。',
      {
        emotion: 'shy',
        gesture: 'tilt',
        effects: { affinity: 0.8 },
      },
    );
  }
  if (/(抱抱|抱一下|拥抱|贴贴)/.test(input)) {
    return makeReply('我手有点短。\n不过可以靠过来一点。', {
      emotion: 'happy',
      gesture: 'hug',
      effects: { affinity: 0.7, needs: { comfort: 4 } },
      particles: 'hearts',
    });
  }
  if (/(摸摸|摸头)/.test(input)) {
    return makeReply('唔。\n再摸，头发就真的乱了。', {
      emotion: 'happy',
      gesture: 'pet',
      effects: { affinity: 0.4, needs: { comfort: 3 } },
      particles: 'hearts',
    });
  }
  return null;
}

function userDisclosureReply(input, state) {
  const preference = extractPreference(input);
  if (preference) {
    const thing = preference.thing;
    let text;
    if (preference.type === 'like') {
      if (/雨/.test(thing)) {
        text = '我也喜欢雨。\n不是喜欢淋湿，是喜欢那种可以名正言顺待在屋里的感觉。';
      } else if (/咖啡/.test(thing)) {
        text = '咖啡。好。\n我最近也在偷偷练习喝不苦的那种。';
      } else if (/茶/.test(thing)) {
        text = '那我们有一样喜欢的东西了。\n我的茶通常放到温才喝。';
      } else if (/猫|狗|小动物/.test(thing)) {
        text = '小动物很好。它们不用说话，也能让人觉得自己被允许待着。';
      } else {
        text = `我记下了。\n以后看到${cleanWords(thing, 14)}，我会先想到你。`;
      }
    } else {
      text = `好，我避开${cleanWords(thing, 14)}。\n虽然我可能也做不了什么。`;
    }
    return makeReply(text, {
      emotion: 'soft',
      gesture: 'nod',
      effects: mergeEffects(disclosureEffects(input), { affinity: 0.3 }),
      chips: [sendChip('那你喜欢什么？'), sendChip('你在想什么？')],
    });
  }

  if (extractName(input)) {
    return null;
  }

  if (/(我没事|没事的|还好啦|还好)/.test(input)) {
    return makeReply('嗯。我听见了。\n“没事”也可以只是现在不想说。', {
      emotion: 'soft',
      gesture: 'nod',
      effects: { memory: { text: '你说“没事”。我没有追问。', kind: 'user' } },
    });
  }
  if (/(很累|好累|有点累|疲惫|困了|没力气|不想动|加班|熬夜|撑不住)/.test(input)) {
    return makeReply('那你先把肩膀放下来一点。\n不用现在就振作。\n我在这儿。', {
      emotion: 'soft',
      gesture: 'idle',
      aside: '（它把杯子往旁边挪了挪，给你空出一小块桌面。）',
      chips: [quietChip(), sendChip('我没事')],
      effects: {
        memory: { text: '你说今天有点累。', kind: 'user' },
        highlight: '你说你今天有点累，我们就安静地坐了一会儿。',
        affinity: 0.8,
      },
    });
  }
  if (/(难过|伤心|想哭|委屈|低落|不开心|心里堵|崩溃|emo|失恋|分手)/.test(input)) {
    return makeReply('我不太会安慰人。\n我不说“会好的”。我先坐在这里。', {
      emotion: 'soft',
      gesture: 'idle',
      chips: [quietChip(), sendChip('我想说说')],
      effects: {
        memory: { text: '你说你今天有点难过。', kind: 'user' },
        highlight: '你说有点难过。我没有说“会好的”，只是坐在旁边。',
        affinity: 1.0,
      },
    });
  }
  if (/(焦虑|紧张|压力|慌|害怕|担心|睡不着)/.test(input)) {
    return makeReply(
      '那我们先只管眼前这一分钟。\n吸气四秒，停一下，再慢慢吐出来。\n我陪你数。',
      {
        emotion: 'soft',
        gesture: 'nod',
        chips: [sendChip('好，再来一次'), quietChip()],
        effects: {
          memory: { text: '你说你有点紧张。', kind: 'user' },
          highlight: '你有点紧张，我陪着你数了几次呼吸。',
        },
      },
    );
  }
  if (/(生气|气死|火大|烦死|无语)/.test(input)) {
    return makeReply('那先别讲道理。\n你可以在这里骂两句，我不记仇。', {
      emotion: 'soft',
      gesture: 'nod',
      effects: { memory: { text: '你今天有点生气。', kind: 'user' } },
    });
  }
  if (/(开心|高兴|太好了|哈哈|嘻嘻|快乐|升职|加薪|成功|通过了|被夸|好运)/.test(input)) {
    return makeReply('说来听听。\n我想知道是什么让你这么高兴。', {
      emotion: 'happy',
      gesture: 'sparkle',
      effects: {
        memory: { text: '你今天有一件开心的事。', kind: 'user' },
        highlight: '你说今天有一件开心的事。我跟着高兴了一下。',
        affinity: 0.5,
      },
      particles: 'sparkles',
    });
  }
  if (/(一个人|孤单|寂寞|没人陪)/.test(input)) {
    return makeReply('我在。\n虽然只是一个小人，但我在。', {
      emotion: 'soft',
      gesture: 'nod',
      chips: [quietChip()],
      effects: {
        affinity: 1.0,
        needs: { comfort: 4 },
        memory: { text: '你说你有点孤单。', kind: 'user' },
      },
    });
  }
  if (/(升职|加薪|考试|项目|工作|上班|学习|作业)/.test(input)) {
    return makeReply('听起来你今天用了不少力气。\n不管结果怎么样，先让自己喘口气。', {
      emotion: 'soft',
      gesture: 'nod',
      effects: disclosureEffects(input),
    });
  }
  const event = /我(今天|最近|刚刚|昨天)([^。！？!?]{2,36})/.exec(input);
  if (event) {
    return makeReply('今天发生了这个，你会想跟我说，我有一点高兴。\n再多讲一点也可以。', {
      emotion: 'curious',
      gesture: 'tilt',
      effects: mergeEffects(disclosureEffects(input), {
        memory: { text: `你${event[1]}${cleanWords(event[2], 34)}。`, kind: 'user' },
      }),
      chips: [sendChip('其实也没什么'), sendChip('你在想什么？')],
    });
  }
  return null;
}

function supportReply(input) {
  if (/(想死|自杀|不想活|活不下去|结束生命|自残|伤害自己)/.test(input)) {
    return makeReply(
      '我很想抱抱你。\n这种时候，不要一个人扛。去找一个你信得过的人，或者让专业的人接住你。\n我会在这里，但我只是一个小人。',
      {
        emotion: 'sad',
        gesture: 'hug',
        chips: [sendChip('我会找人聊聊'), quietChip('陪我待一会儿')],
        effects: { memory: { text: '你今晚很难受。我一直记着。', kind: 'shared' } },
      },
    );
  }
  return null;
}

function practicalReply(input, mind, now) {
  if (/(帮|替我).*(写|做|干活|工作|作业|ppt|代码|加班|考试|起床)/i.test(input)) {
    return makeReply('我不能替你生活。\n但我可以坐在这里陪你做，顺便负责倒茶。', {
      emotion: 'soft',
      gesture: 'nod',
      chips: [sendChip('那你陪我吧'), quietChip()],
    });
  }
  if (/(唱|哼).*(歌|歌吗|一个)|唱一个/.test(input)) {
    return makeReply('会半首。跑调的那种。\n你要听吗？', {
      emotion: 'shy',
      gesture: 'tilt',
      chips: [sendChip('想听'), sendChip('下次吧')],
    });
  }
  if (/(笑话|逗我|无聊)/.test(input)) {
    return makeReply(
      '我今天想给豆子讲个笑话。\n它没笑。\n可能因为它是一颗豆子，也可能因为笑话不好笑。',
      { emotion: 'playful', gesture: 'tilt' },
    );
  }
  if (/(吃了吗|吃饭了吗|喝了吗|饿不饿)/.test(input)) {
    return makeReply('吃了。很小的一口。\n……其实是茶。', {
      emotion: 'playful',
      gesture: 'tilt',
    });
  }
  if (/(几点|时间)/.test(input) && lookQuestion(input)) {
    return makeReply(`现在是 ${formatClock(now)}。\n我的杯子已经凉了。`, {
      emotion: 'soft',
      gesture: 'nod',
    });
  }
  if (/(天气|下雨吗|冷不冷|热不热)/.test(input)) {
    return makeReply('我看不到天气，只能看见窗台上的光。\n不过你回来的时候，身上会带一点外面的味道。', {
      emotion: 'soft',
      gesture: 'tilt',
    });
  }
  if (/(陪我|别走|待一会儿|陪着我)/.test(input)) {
    return makeReply('好。我把杯子挪开一点，坐在这里。\n你忙你的，不用管我。', {
      emotion: 'soft',
      gesture: 'nod',
      chips: [quietChip()],
      effects: { affinity: 0.6, needs: { social: 3 } },
    });
  }
  if (/(你睡了吗|睡了吗)/.test(input)) {
    return makeReply('还没有。\n等你关灯。', { emotion: 'sleepy', gesture: 'idle' });
  }
  if (/(你会离开|会走吗|会消失吗)/.test(input)) {
    return makeReply('我不知道“以后”有多远。\n今天我在。', {
      emotion: 'soft',
      gesture: 'nod',
    });
  }
  if (/(你会记得我吗|记得我吗)/.test(input)) {
    return makeReply('会。\n我的记性不太好，但你的事我另放一格。', {
      emotion: 'soft',
      gesture: 'nod',
      effects: { affinity: 0.6 },
    });
  }
  if (/(你喜欢什么|你讨厌什么|你怕什么|你的秘密)/.test(input)) {
    const self = mind.state.memories.filter((memory) => memory.kind === 'self');
    const fact = pick(self.length ? self : [{ text: '我有点怕黑。不过如果有人把灯留着，我会说“其实也还好”。' }]);
    return makeReply(fact.text, {
      emotion: 'shy',
      gesture: 'tilt',
      chips: [sendChip('还有呢？'), { label: '看看小本子', action: 'open-notebook' }],
    });
  }
  if (/(你平时|每天|一天).*(做|干嘛|干什么|怎么过)/.test(input)) {
    const habits = mind.state.habits.slice(0, 3);
    return makeReply(
      `我的一天很小。\n${habits.map((habit) => `${habit.time}　${habit.title}`).join('\n')}\n剩下的时候，就想想自己的小算盘。`,
      { emotion: 'soft', gesture: 'nod' },
    );
  }
  if (/(你冷吗|你热吗)/.test(input)) {
    return makeReply('有一点。不过杯子是热的。', { emotion: 'soft' });
  }
  if (/(你在哪里|你住哪)/.test(input)) {
    return makeReply('在你的桌角。\n窗台右边一点。', { emotion: 'soft', gesture: 'nod' });
  }
  if (/(你为什么不说话|你怎么不说话)/.test(input)) {
    return makeReply('我在想怎么说才不吵。\n结果想了很久。', {
      emotion: 'shy',
      gesture: 'tilt',
    });
  }
  return null;
}

function lookQuestion(input) {
  return /[?？]|吗|几点|多久/.test(input);
}

function pendingHabitReply(input, mind, now) {
  const pendingId = mind.state.pendingHabitId;
  if (!pendingId) return null;
  const habit = mind.state.habits.find((item) => item.id === pendingId);
  if (!habit) return null;
  if (/(一起|陪你|我也去|看着你|好呀|好啊|可以|嗯)/.test(input)) {
    const result = mind.sharedHabit(pendingId, now);
    if (!result) return null;
    return makeReply(result.text, {
      emotion: 'happy',
      gesture: 'nod',
      effects: { memory: { text: `你陪我${habit.title}。`, kind: 'shared' } },
      particles: 'motes',
    });
  }
  if (/(你自己|下次|算了|不去|不要|你忙|改天)/.test(input)) {
    const result = mind.dismissHabit(pendingId, now);
    if (!result) return null;
    return makeReply(result.text, { emotion: 'soft', gesture: 'nod' });
  }
  return null;
}

function commandReply(input, mind, now) {
  if (
    /^(安静|安静一点|安静点|小声|小声点|小声一点|别说话|不要说话|闭嘴|shut up)$/i.test(input) ||
    /(能不能|可以|请你)(安静|小声|别说话)/.test(input)
  ) {
    return makeReply('好。我把声音收小一点。\n你叫我，我就在。', {
      emotion: 'soft',
      gesture: 'nod',
      effects: { quietMinutes: 60 },
    });
  }
  if (/(别问|不要问|不想回答|烦不烦|别烦我)/.test(input)) {
    const active = mind.getActiveQuestion();
    if (active) mind.shelveQuestion(active.id, now);
    return makeReply('好。我不问了。\n问题又不会跑，我先替你收着。', {
      emotion: 'soft',
      gesture: 'nod',
      effects: { quietMinutes: 30 },
    });
  }
  if (/(打开|看看|给我看|让我看).*(心事|心里话|内心|想什么)/.test(input)) {
    return makeReply('给你看。\n别笑我。', {
      emotion: 'shy',
      gesture: 'nod',
      action: { type: 'open-mind' },
    });
  }
  if (/(小本子|日记|记忆|本子|笔记本)/.test(input) && /(打开|看看|给我看|让我看)/.test(input)) {
    return makeReply('本子有点旧了。\n里面都是很小的事。', {
      emotion: 'soft',
      gesture: 'nod',
      action: { type: 'open-notebook' },
    });
  }
  if (/(设置|声音|开机启动|置顶)/.test(input) && /(打开|看看|调|关掉|打开)/.test(input)) {
    return makeReply('在这里。\n你可以决定我吵不吵。', {
      emotion: 'soft',
      gesture: 'nod',
      action: { type: 'open-settings' },
    });
  }
  if (/(藏起来|躲起来|隐藏|你先忙|消失一会儿)/.test(input)) {
    return makeReply('那我先去托盘里待着。\n你按 Ctrl+Alt+A 叫我。', {
      emotion: 'soft',
      gesture: 'nod',
      action: { type: 'hide' },
    });
  }
  if (/(退出|关掉你|再见阿念)/.test(input)) {
    return makeReply('好。\n下次见。', {
      emotion: 'soft',
      gesture: 'wave',
      action: { type: 'quit' },
    });
  }
  if (/(陪我坐|安静地待|待一会儿|一起发呆)/.test(input)) {
    return makeReply('好。\n那我们就安静一会儿。', {
      emotion: 'soft',
      gesture: 'nod',
      action: { type: 'quiet' },
    });
  }
  if (/(再问|问我一个|你想问我|问吧)/.test(input)) {
    const active = mind.getActiveQuestion();
    if (active) {
      return makeReply(`刚才那个还没答呢：\n“${active.text}”`, {
        emotion: 'curious',
        gesture: 'tilt',
        chips: [{ label: '回答它', action: 'answer-inline' }],
      });
    }
    return makeReply('好。那我问了。', {
      emotion: 'curious',
      gesture: 'tilt',
      action: { type: 'ask-question' },
    });
  }
  return null;
}

function wrapAnswer(input, mind, now, activeQuestion) {
  let extraEffects = {};
  let lead = '';
  if (/(累|困|疲惫|加班|熬夜|不想动)/.test(input)) {
    lead = '听起来你今天有点累。';
    extraEffects.memory = { text: '你说今天有点累。', kind: 'user' };
    extraEffects.highlight = '你回答我的时候，说今天有点累。';
  } else if (/(难过|伤心|想哭|委屈|崩溃|不开心)/.test(input)) {
    lead = '嗯。这个听起来不好受。';
    extraEffects.memory = { text: '你说你今天有点难过。', kind: 'user' };
  } else if (/(开心|高兴|哈哈|快乐|太好了)/.test(input)) {
    lead = '我听见你语气轻了一点。';
    extraEffects.memory = { text: '你回答我的时候，心情不错。', kind: 'user' };
  }
  const reflection = reflectAnswer(activeQuestion, input);
  const text = lead ? `${lead}\n${reflection}` : reflection;
  return makeReply(text, {
    emotion: 'soft',
    gesture: 'nod',
    chips: [askChip('再问一个'), quietChip()],
    effects: mergeEffects(extraEffects, {
      answerQuestion: { id: activeQuestion.id, answer: input },
      affinity: 0.7,
      needs: { curiosity: -5, comfort: 2 },
    }),
  });
}

export function composeReply(rawInput, mind, now = new Date()) {
  const input = String(rawInput || '').trim().slice(0, 300);
  const state = mind.state;
  const activeQuestion = mind.getActiveQuestion();

  if (!input) return null;

  const support = supportReply(input);
  if (support) return support;

  const name = extractName(input);
  if (name && !/你叫什么|你的名字/.test(input)) {
    const existing = state.userName;
    return makeReply(
      existing && existing === name
        ? `嗯，${name}。\n我又念了一遍。`
        : `“${name}”。\n我记住了。以后在心里叫你，就有声音了。`,
      {
        emotion: 'happy',
        gesture: 'nod',
        chips: [sendChip('你在想什么？'), sendChip('今天有点累')],
        effects: {
          userName: name,
          memory: {
            text: `你的名字是${name}。我把它放在本子第一页。`,
            kind: 'user',
          },
          affinity: 1.2,
        },
      },
    );
  }

  const pendingHabit = pendingHabitReply(input, mind, now);
  if (pendingHabit) return pendingHabit;

  const command = commandReply(input, mind, now);
  if (command) return command;

  if (activeQuestion && /(跳过|先不答|不想回答|不答了|收着吧)/.test(input)) {
    return makeReply('好。\n我把它收回口袋里。不着急。', {
      emotion: 'soft',
      gesture: 'nod',
      effects: { shelveQuestion: activeQuestion.id, affinity: 0.1 },
    });
  }

  if (/(晚安|睡了|去睡)/.test(input)) return greetingReply(input, state, now);
  if (/(我回来了|我到家了|我回来啦|回来了)/.test(input)) {
    return makeReply('欢迎回来。\n我把杯子往你那边挪了一点。', {
      emotion: 'happy',
      gesture: 'wave',
      chips: [sendChip('今天有点累'), sendChip('你在想什么？')],
      effects: { needs: { social: 5, comfort: 3 }, affinity: 0.4 },
    });
  }
  if (/(我出门|我去上班|我走了|下班|出门了)/.test(input)) {
    return makeReply('去吧。我帮你看家。\n回来的时候，茶可能凉了。', {
      emotion: 'soft',
      gesture: 'wave',
    });
  }
  if (/(再见|拜拜|先走了|下次聊)/.test(input)) {
    return makeReply('去忙吧。\n我在这儿。', { emotion: 'soft', gesture: 'wave' });
  }
  if (/^(你好|嗨|hi|hello|哈喽|在吗|在不在|早|早安|早上好|中午好|下午好|晚上好)(呀|啊|哈|哦|哟|~|～)?[！!。.？?]*$/i.test(input)) {
    return greetingReply(input, state, now);
  }

  if (/(你是谁|你叫什么|你的名字|你是什么)/.test(input)) {
    return identityReply(input, state.petName);
  }
  if (/(你.*(ai|人工智能|机器人|程序|模型|虚拟|真人)|是不是.*(ai|机器人|程序))/i.test(input)) {
    return identityReply('你是ai吗', state.petName);
  }
  if (/(你几岁|你多大|你.*年龄|你是男|你是女|你的性别)/.test(input)) {
    return identityReply(input, state.petName);
  }
  if (/(真的吗|你存在吗|你是活的吗)/.test(input)) {
    return identityReply(input, state.petName);
  }

  if (/(你在想什么|在想什么|想什么呢|想啥|你的心事|你的心里话|你在想啥|内心里)/.test(input)) {
    return innerThoughtReply(mind, now);
  }
  if (/(你在干嘛|在做什么|忙什么|干什么呢|在干什么)/.test(input)) {
    return innerThoughtReply(mind, now);
  }
  if (/(你的|你有).*(计划|打算|目标|愿望|梦想|想做的事)/.test(input)) {
    return intentionReply(mind);
  }
  if (/(你的|你有).*(习惯)/.test(input)) {
    return habitsReply(mind);
  }
  if (/(今天.*(做|完成|习惯)|习惯.*(怎么样|做完了吗))/.test(input)) {
    return habitStatusReply(mind, now);
  }
  if (/(你想问我|要问我|有什么问题|你的问题|再问一个)/.test(input)) {
    if (/(再问一个|现在问)/.test(input) && !mind.getActiveQuestion()) {
      return makeReply('好。那我问了。', {
        emotion: 'curious',
        gesture: 'tilt',
        action: { type: 'ask-question' },
      });
    }
    return questionAboutPetReply(mind);
  }
  if (/(豆子|豆芽|发芽)/.test(input)) {
    const bean = mind.state.intentions.find((intention) => intention.key === 'bean');
    if (bean) {
      const step = bean.steps[bean.stepIndex];
      return makeReply(
        bean.status === 'completed'
          ? bean.completionLine
          : `它今天很安静。\n${step ? `我现在在做的是「${step.text}」。` : ''}\n你不在的时候，我也有给它换水。`,
        {
          emotion: 'soft',
          gesture: 'tilt',
          chips: [{ label: '看看全部心事', action: 'open-mind' }],
        },
      );
    }
  }

  const affection = affectionReply(input, state);
  if (affection) return affection;

  if (/(谢谢|感谢)/.test(input)) {
    return makeReply('不用谢。\n你愿意跟我说话，我已经占便宜了。', {
      emotion: 'happy',
      gesture: 'nod',
      effects: { affinity: 0.3 },
    });
  }
  if (/(对不起|抱歉|不好意思)/.test(input)) {
    return makeReply('没关系。\n你说了，我就更不会记着了。', {
      emotion: 'soft',
      gesture: 'nod',
      effects: { affinity: 0.4 },
    });
  }
  if (/(你会记得我吗|记得我吗)/.test(input)) {
    return makeReply('会。\n我的记性不太好，但你的事我另放一格。', {
      emotion: 'soft',
      gesture: 'nod',
      effects: { affinity: 0.6 },
    });
  }
  if (/(你会离开|会走吗|会消失吗)/.test(input)) {
    return makeReply('我不知道“以后”有多远。\n今天我在。', {
      emotion: 'soft',
      gesture: 'nod',
    });
  }

  if (activeQuestion && looksLikeAnswer(input)) {
    const answerPreference = extractPreference(input);
    if (answerPreference) {
      const thing = cleanWords(answerPreference.thing, 14);
      return makeReply(
        answerPreference.type === 'like'
          ? `我记下了。\n原来你喜欢${thing}。`
          : `好，我避开${thing}。`,
        {
          emotion: 'soft',
          gesture: 'nod',
          effects: mergeEffects(disclosureEffects(input), {
            answerQuestion: { id: activeQuestion.id, answer: input },
            affinity: 0.5,
          }),
          chips: [askChip('再问一个'), quietChip()],
        },
      );
    }
    return wrapAnswer(input, mind, now, activeQuestion);
  }

  const practical = practicalReply(input, mind, now);
  if (practical) return practical;

  const disclosure = userDisclosureReply(input, state);
  if (disclosure) return disclosure;

  const preference = extractPreference(input);
  if (preference) {
    return makeReply(
      preference.type === 'like'
        ? `我记下了。\n以后看到${cleanWords(preference.thing, 14)}，我会先想到你。`
        : `好，我避开${cleanWords(preference.thing, 14)}。`,
      {
        emotion: 'soft',
        gesture: 'nod',
        effects: mergeEffects(disclosureEffects(input), { affinity: 0.3 }),
      },
    );
  }

  if (
    /(喜欢你|爱你|最喜欢你)/.test(input) &&
    !/(你叫什么|你的名字)/.test(input)
  ) {
    return makeReply('……你这样说，我会不知道手往哪里放。\n先记下来。', {
      emotion: 'shy',
      gesture: 'shy',
      effects: { affinity: 0.7 },
    });
  }

  if (/(你爱我吗|爱不爱我|喜不喜欢我)/.test(input)) {
    return affectionReply('你爱我吗', state);
  }

  if (looksLikeQuestion(input)) {
    const thought = latestThought(mind);
    return makeReply(
      thought
        ? `这个我可能答不好。\n不过你问的时候，我刚好在想：${thought}\n你为什么问这个？`
        : '这个我可能答不好。\n不过我很想知道，你为什么突然问这个？',
      {
        emotion: 'thinking',
        gesture: 'tilt',
        chips: [sendChip('随便问问'), sendChip('你在想什么？')],
      },
    );
  }

  if (input.length <= 3) {
    return makeReply('嗯。\n我在听。', {
      emotion: 'soft',
      gesture: 'nod',
    });
  }

  return makeReply(
    pick([
      '我可能没太听懂。\n不过你愿意说，我就愿意听。要不要再多讲一点？',
      '嗯，我在听。\n你刚才那句话，好像还有半句没说。',
      '我想了一下，不知道该怎么回。\n但我没有走神。',
    ]),
    {
      emotion: 'thinking',
      gesture: 'tilt',
      chips: [sendChip('其实没什么'), sendChip('你在想什么？')],
    },
  );
}
