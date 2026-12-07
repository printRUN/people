import { mountCharacter, sproutStageForProgress } from './character.js';

const TONES = {
  moss: '#7e8d65',
  gold: '#c79b50',
  rust: '#bd6d50',
  blue: '#718d97',
  indigo: '#7d7d99',
  coffee: '#967a5d',
  ink: '#6f6a60',
};

const STATUS_LABELS = {
  done: '做过了',
  auto: '自己去做了',
  shared: '和你一起',
  missed: '今天忘了',
  pending: '还没到',
};

const MEMORY_KIND = {
  user: '你',
  self: '它',
  shared: '一起',
  pet: '它',
};

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function attr(value) {
  return escapeHtml(value);
}

function formatAgo(isoString) {
  if (!isoString) return '';
  const then = Date.parse(isoString);
  if (!Number.isFinite(then)) return '';
  const minutes = Math.max(0, Math.round((Date.now() - then) / 60000));
  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.round(hours / 24);
  if (days < 8) return `${days} 天前`;
  const date = new Date(then);
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
}

function formatDate(dateKey) {
  if (!dateKey) return '';
  const today = new Date();
  const todayKey = localDateKey(today);
  if (dateKey === todayKey) return '今天';
  const yesterday = new Date(today.getTime() - 86400000);
  if (dateKey === localDateKey(yesterday)) return '昨天';
  const date = new Date(`${dateKey}T12:00:00`);
  if (Number.isNaN(date.getTime())) return dateKey;
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
}

function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

function formatClock(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function relationshipNote(snapshot) {
  return snapshot.relationship?.note || '它还在偷偷观察你。';
}

function traitPills(traits) {
  const items = [];
  if (traits.curiosity > 0.7) items.push('容易好奇');
  else items.push('偶尔发呆');
  if (traits.warmth > 0.7) items.push('有点心软');
  if (traits.order > 0.6) items.push('东西要摆好');
  if (traits.melancholy > 0.5) items.push('容易想多');
  items.push('怕黑，但不说');
  return items.slice(0, 4);
}

function needCells(needs) {
  const cells = [
    { label: '精神', value: needs.energy, tone: '#c59a51' },
    { label: '想说话', value: needs.social, tone: '#bd6c50' },
    { label: '好奇', value: needs.curiosity, tone: '#718d97' },
    { label: '安心', value: needs.comfort, tone: '#7e8d65' },
  ];
  return `
    <div class="needs-strip">
      ${cells
        .map(
          (cell) => `
        <div class="need-cell">
          <div class="need-top">
            <span class="need-label">${cell.label}</span>
            <span class="need-value">${Math.round(cell.value)}</span>
          </div>
          <div class="need-track"><div class="need-fill" style="width:${Math.max(
            3,
            Math.min(100, cell.value),
          )}%;--tone:${cell.tone}"></div></div>
        </div>`,
        )
        .join('')}
    </div>
  `;
}

function intentionMarkup(intention) {
  const tone = TONES[intention.tone] || TONES.moss;
  const completed = intention.status === 'completed';
  const cooldown =
    intention.lastHelpedAt && Date.now() - Date.parse(intention.lastHelpedAt) < 20000;
  const doneStep = intention.steps?.filter((step) => step.done).length || 0;
  return `
    <article class="intention-card ${completed ? 'is-completed' : ''}" style="--tone:${tone}" data-intention-card="${attr(
      intention.id,
    )}">
      <div class="intention-top">
        <div>
          <h3 class="intention-title">${escapeHtml(intention.title)}</h3>
          <p class="intention-motive">${escapeHtml(intention.motive)}</p>
        </div>
        <span class="pill ${completed ? 'is-moss' : 'is-gold'}">${completed ? '已经完成' : '慢慢进行中'}</span>
      </div>
      <div class="intention-progress-row">
        <div class="progress-track"><div class="progress-fill" style="width:${intention.progress}%"></div></div>
        <span class="progress-num">${intention.progress}%</span>
      </div>
      ${
        completed
          ? `<p class="intention-done-line">${escapeHtml(intention.completionLine || '这件事有了结果。')}</p>
             <span class="completed-stamp">做完了</span>`
          : `<div class="intention-current">${
              intention.currentStep
                ? `现在在「${escapeHtml(intention.currentStep.text)}」`
                : '还差一点点'
            }${doneStep ? ` · 已完成 ${doneStep}/${intention.steps.length} 步` : ''}</div>
             <div class="intention-actions">
               <button class="intention-help" type="button" data-panel-action="help-intention" data-id="${attr(
                 intention.id,
               )}" ${cooldown ? 'disabled' : ''}>${cooldown ? '让它自己来一会儿' : '帮它一把'}</button>
               <span class="intention-note">${cooldown ? '它刚刚被你帮过' : '它不会催你'}</span>
             </div>`
      }
    </article>
  `;
}

function activeQuestionMarkup(question) {
  if (!question) return '';
  return `
    <div class="question-card">
      <div class="question-top">
        <span class="question-kind">它想问你</span>
        <span class="question-time">${formatAgo(question.askedAt)}</span>
      </div>
      <p class="question-text">${escapeHtml(question.text)}</p>
      <div class="question-actions">
        <button class="btn is-primary" type="button" data-panel-action="answer-question">回答它</button>
        <button class="btn is-ghost" type="button" data-panel-action="shelve-question" data-id="${attr(
          question.id,
        )}">先收着</button>
      </div>
      <form class="inline-answer" data-answer-form data-id="${attr(question.id)}" hidden>
        <input type="text" name="answer" maxlength="160" autocomplete="off" placeholder="写在这里，它会记住…" />
        <button type="submit">说给它</button>
      </form>
    </div>
  `;
}

function pendingQuestionsMarkup(pending) {
  if (!pending?.length) return '';
  return pending
    .map(
      (question) => `
      <div class="pending-question">
        <span class="pending-question-icon">?</span>
        <p class="pending-question-text">${escapeHtml(question.text)}</p>
        <button type="button" data-panel-action="ask-pending" data-id="${attr(question.id)}">现在就问</button>
      </div>`,
    )
    .join('');
}

function thoughtsMarkup(thoughts, skip = 1) {
  const items = (thoughts || []).slice(skip, skip + 6);
  if (!items.length) return '';
  return items
    .map(
      (thought) => `
      <div class="thought-item">
        <span class="thought-time">${formatClock(thought.at)} · ${formatAgo(thought.at)}</span>
        <p class="thought-text">${escapeHtml(thought.text)}</p>
      </div>`,
    )
    .join('');
}

function habitMarkup(habit) {
  const today = habit.today;
  const status = today?.status || 'pending';
  const statusLabel = STATUS_LABELS[status] || '还没到';
  const statusClass = ['done', 'auto', 'shared', 'missed'].includes(status) ? status : 'pending';
  return `
    <div class="habit-row" data-habit-id="${attr(habit.id)}">
      <div class="habit-time">${escapeHtml(habit.time)}</div>
      <div class="habit-main">
        <p class="habit-title">${escapeHtml(habit.title)}${
          habit.source === 'user'
            ? '<span class="habit-source">你教的</span>'
            : habit.source === 'style'
              ? '<span class="habit-source is-style">和它的样子一起长出来</span>'
              : habit.source === 'assist'
                ? '<span class="habit-source is-assist">搭把手</span>'
                : ''
        }${
          habit.source === 'user'
            ? `<button class="habit-remove" type="button" data-panel-action="remove-habit" data-id="${attr(
                habit.id,
              )}" title="把这个习惯拿走">×</button>`
            : ''
        }</p>
        <p class="habit-ritual">${escapeHtml(habit.ritual || '')}</p>
      </div>
      <div>
        <span class="habit-status ${statusClass}">${statusLabel}</span>
        <div class="habit-streak"><strong>${habit.streak || 0}</strong> 天</div>
      </div>
    </div>
  `;
}

function memoryMarkup(memories) {
  if (!memories?.length) {
    return '<div class="empty-note">这里还空着。<br />跟它说一件关于你的事，它就会写进来。</div>';
  }
  return `<div class="memory-list">${memories
    .map(
      (memory) => `
      <div class="memory-item" data-kind="${attr(memory.kind)}">
        <span class="memory-kind kind-${attr(memory.kind)}">${MEMORY_KIND[memory.kind] || '记'}</span>
        <p class="memory-text">${escapeHtml(memory.text)}</p>
        <span class="memory-date">${formatAgo(memory.at)}</span>
      </div>`,
    )
    .join('')}</div>`;
}

function diaryMarkup(diary) {
  if (!diary?.length) {
    return '<div class="empty-note">本子还没有写满。<br />也许今晚会有一页。</div>';
  }
  return `<div class="diary-list">${diary
    .map(
      (entry) => `
      <article class="diary-entry">
        <div class="diary-top">
          <span class="diary-title">${escapeHtml(entry.title || '窗台记')}</span>
          <span class="diary-date">${formatDate(entry.date)}</span>
        </div>
        <p class="diary-text">${escapeHtml(entry.text)}</p>
      </article>`,
    )
    .join('')}</div>`;
}

function answeredQuestionsMarkup(questions) {
  const answered = (questions || []).filter((question) => question.answer).slice(0, 4);
  if (!answered.length) {
    return '<div class="empty-note">它还没有问过你什么。<br />等它想好了，会开口的。</div>';
  }
  return answered
    .map(
      (question) => `
      <article class="question-card" style="margin-top:8px">
        <div class="question-top">
          <span class="question-kind">它问过</span>
          <span class="question-time">${formatAgo(question.askedAt)}</span>
        </div>
        <p class="question-text">${escapeHtml(question.text)}</p>
        <div class="question-answer"><strong>你说：</strong>${escapeHtml(question.answer)}</div>
      </article>`,
    )
    .join('');
}

function settingsMarkup(
  settings,
  loginAvailable,
  aiInfo = null,
  style = null,
  petName = '阿念',
  flags = {},
  aiUsage = null,
) {
  const providerNames = {
    deepseek: 'DeepSeek',
    openai: 'OpenAI',
    moonshot: 'Moonshot',
    siliconflow: '硅基流动',
    custom: '自定义',
  };
  const simpleMode = Boolean(flags?.simpleMode);
  const aiConfigured = Boolean(aiInfo?.configured);
  const aiLabel = simpleMode
    ? '简易版 · 本地初始人格'
    : aiConfigured
      ? `${providerNames[aiInfo.providerId] || '自定义'} · ${aiInfo.model || ''}`
      : '尚未连接';
  const keyLabel = simpleMode
    ? '不需要 AI · 用的是写好的初始阿念'
    : aiConfigured
      ? aiInfo.source === 'env'
        ? `${aiInfo.envVar || '环境变量'} · ${aiInfo.keyHint || '已读取'}`
        : `${aiInfo.keyHint || 'Key 已保存'} · ${aiInfo.encryption === 'os' ? '系统加密' : '本地编码'}`
      : '配置你自己的模型';
  const aiActions = simpleMode
    ? '<button class="btn is-primary" type="button" data-panel-action="redefine">配置 AI 并重新定义</button>'
    : aiConfigured
      ? `<button class="btn is-ghost" type="button" data-panel-action="edit-ai">修改</button>
         <button class="btn is-ghost" type="button" data-panel-action="redefine">重新定义</button>`
      : '<button class="btn is-primary" type="button" data-panel-action="redefine">配置 AI 并重新定义</button>';
  const usage = aiUsage || {};
  const todayTokens = Math.max(0, Number(usage.todayTokens) || 0);
  const todayCalls = Math.max(0, Number(usage.todayCalls) || 0);
  const totalTokens = Math.max(0, Number(usage.totalTokens) || 0);
  const totalCalls = Math.max(0, Number(usage.totalCalls) || 0);
  const petScale = Math.min(1.5, Math.max(0.8, Number(settings.petScale) || 1));
  const scaleOptions = [
    { value: 0.8, label: '小' },
    { value: 1, label: '标准' },
    { value: 1.2, label: '大' },
    { value: 1.4, label: '特大' },
  ];
  const usageMarkup = todayTokens
    ? `<div class="ai-usage">
        <span>今天吃了 <strong>${formatTokenCount(todayTokens)}</strong> 粒米 · ${todayCalls} 顿</span>
        <span>${formatTokenCount(todayTokens)} tokens</span>
      </div>
      <div class="ai-usage-total">累计 ${formatTokenCount(totalTokens)} tokens · ${totalCalls} 顿</div>`
    : `<div class="ai-usage is-empty">今天还没吃模型。${
        totalTokens ? `累计 ${formatTokenCount(totalTokens)} tokens · ${totalCalls} 顿。` : '等它生成风格或做连接测试时，会在这里记一顿。'
      }</div>`;
  const rows = [
    {
      key: 'sound',
      name: '一点点声音',
      desc: '它被摸、被回应时的小小响动。',
      checked: Boolean(settings.sound),
    },
    {
      key: 'thoughtsAloud',
      name: '让它偶尔说心里话',
      desc: '关掉后，只有你找它时才说话。',
      checked: Boolean(settings.thoughtsAloud),
    },
    {
      key: 'alwaysOnTop',
      name: '始终在桌面最上面',
      desc: '不让别的窗口盖住它。',
      checked: Boolean(settings.alwaysOnTop),
    },
    {
      key: 'launchAtLogin',
      name: '开机时自己回来',
      desc: loginAvailable ? '登录电脑后，阿念会出现在桌角。' : '打包成应用后可用。',
      checked: Boolean(settings.launchAtLogin),
      disabled: !loginAvailable,
    },
  ];
  return `
    <div class="ai-settings-card ${simpleMode ? 'is-simple' : ''}">
      <div class="ai-settings-head">
        <div>
          <span class="ai-settings-label">AI 连接</span>
          <strong>${escapeHtml(aiLabel)}</strong>
          <span class="ai-settings-meta">${escapeHtml(keyLabel)}</span>
        </div>
      </div>
      <div class="ai-settings-actions">${aiActions}</div>
      ${usageMarkup}
      <p class="ai-settings-note">${
        simpleMode
          ? '简易版不需要 AI。想让它长成你的样子，随时从这里回到配置页。'
          : '用来生成它的风格和几件小事。配置只保存在这台电脑上。'
      }</p>
    </div>

    ${
      style
        ? `<div class="style-settings-card">
            <div>
              <span class="ai-settings-label">它的样子</span>
              <strong>${escapeHtml(style.name || '')} · ${escapeHtml(style.tagline || '')}</strong>
              <span class="ai-settings-meta">${escapeHtml(
                style.source === 'ai' ? '由你的模型生成' : style.source === 'local' ? '本地风格' : '初始风格',
              )}</span>
            </div>
            <button class="btn is-ghost" type="button" data-panel-action="restyle">重新捏一个</button>
          </div>`
        : ''
    }

    <div class="settings-card" id="settings-card">
      ${rows
        .map(
          (row) => `
        <label class="setting-row ${row.disabled ? 'is-disabled' : ''}">
          <span class="setting-copy">
            <span class="setting-name">${row.name}</span>
            <span class="setting-desc">${row.desc}</span>
          </span>
          <input class="switch" type="checkbox" data-setting="${row.key}" ${
            row.checked ? 'checked' : ''
          } ${row.disabled ? 'disabled' : ''} />
        </label>`,
        )
        .join('')}
      <div class="pet-scale-row">
        <span class="setting-copy">
          <span class="setting-name">它的大小</span>
          <span class="setting-desc">窗口会跟着一起缩放，抓它还是原来的位置。</span>
        </span>
        <span class="pet-scale-options">
          ${scaleOptions
            .map(
              (option) => `
            <button class="pet-scale-option ${Math.abs(option.value - petScale) < 0.01 ? 'is-active' : ''}"
              type="button" data-pet-scale="${option.value}">${option.label}</button>`,
            )
            .join('')}
        </span>
      </div>
      <div class="settings-footer">
        <span class="settings-version">${escapeHtml(petName)} · v1.5.1 · 住在桌角</span>
        <span class="settings-footer-actions">
          <button class="reset-button" type="button" data-panel-action="reset">让它重新开始</button>
          <button class="quit-button" type="button" data-panel-action="quit">退出阿念</button>
        </span>
      </div>
      <p class="settings-note">这些开关只影响它怎么陪你，不会改变它记得你。</p>
    </div>
  `;
}

function nowPanel(snapshot) {
  const thought = snapshot.thoughts?.[0];
  const activeIntentions = snapshot.intentions.filter((intention) => intention.status === 'active');
  const doneIntentions = snapshot.intentions.filter((intention) => intention.status === 'completed');
  const pending = snapshot.pendingQuestions || [];
  return `
    <div class="tab-panel ${snapshot._tab === 'now' ? 'is-active' : ''}" data-panel-tab="now">
      <div class="live-thought-card">
        <div class="live-thought-top">
          <span class="live-thought-label"><span class="live-dot"></span>此刻正在想</span>
          <span class="section-meta">${thought ? formatAgo(thought.at) : '安静着'}</span>
        </div>
        <p class="live-thought-text">${
          thought ? escapeHtml(thought.text) : '现在脑子里没什么声音。只有窗外的光。'
        }</p>
        <div class="live-thought-time">${snapshot.mood > 72 ? '心情还算亮' : snapshot.mood > 45 ? '心情像一块温热的布' : '心情有点潮'}</div>
      </div>
      ${needCells(snapshot.needs)}

      <div class="section">
        <div class="section-head">
          <h3 class="section-title">它想问你</h3>
          <span class="section-meta">${snapshot.activeQuestion ? '正在等你' : '先攒着'}</span>
        </div>
        ${activeQuestionMarkup(snapshot.activeQuestion) || '<div class="empty-note">现在没有问题。<br />不过它总会再想到一个。</div>'}
        ${
          pending.length
            ? `<div class="section-head" style="margin-top:14px"><h3 class="section-title">没问出口的</h3><span class="section-meta">它偷偷翻给你看</span></div>
               ${pendingQuestionsMarkup(pending.slice(0, 2))}`
            : ''
        }
      </div>

      <div class="section">
        <div class="section-head">
          <h3 class="section-title">它的小打算</h3>
          <span class="section-meta">${activeIntentions.length} 件正在做 · 它自己的</span>
        </div>
        <div class="intention-list">
          ${activeIntentions.map(intentionMarkup).join('') || '<div class="empty-note">暂时没有新的小打算。它在等一个念头长出来。</div>'}
          ${doneIntentions.slice(0, 2).map(intentionMarkup).join('')}
        </div>
      </div>

      <div class="section">
        <div class="section-head">
          <h3 class="section-title">最近飘过的念头</h3>
          <span class="section-meta">不用回应也没关系</span>
        </div>
        ${thoughtsMarkup(snapshot.thoughts, 1) || '<div class="empty-note">它今天想得很少。大部分时间在发呆。</div>'}
      </div>
    </div>
  `;
}

function habitsPanel(snapshot) {
  const total = snapshot.habits.length;
  const done = snapshot.habits.filter((habit) =>
    ['done', 'auto', 'shared'].includes(habit.today?.status),
  ).length;
  const shared = snapshot.habits.filter((habit) => habit.today?.status === 'shared').length;
  return `
    <div class="tab-panel ${snapshot._tab === 'habits' ? 'is-active' : ''}" data-panel-tab="habits">
      <div class="habit-summary">
        <div class="habit-summary-count"><strong>${done}</strong><span>/ ${total} 件</span></div>
        <div class="habit-summary-copy">
          ${
            done === 0
              ? '今天还没开始做自己的小事。不急，它有自己的节奏。'
              : done === total
                ? '今天的小事都做完了。它现在可以心安理得地发呆。'
                : `已经完成 ${done} 件。${shared ? '其中有你陪着的。' : '剩下的它自己记着。'}`
          }
          <div class="habit-note">这些是它的习惯，不是你的待办。带「搭把手」的，是它为了陪你而养的。</div>
        </div>
      </div>

      <div class="section">
        <div class="section-head">
          <h3 class="section-title">今天的</h3>
          <span class="section-meta">${localDateKey(new Date())}</span>
        </div>
        <div class="habit-list">${snapshot.habits.map(habitMarkup).join('')}</div>
      </div>

      <div class="habit-add-wrap">
        <button class="habit-add-trigger" type="button" data-panel-action="toggle-habit-form">＋ 教它一个小习惯</button>
        <form class="habit-form" data-habit-form>
          <div class="habit-form-row">
            <input type="text" name="title" maxlength="18" placeholder="比如：下午给自己倒杯水" autocomplete="off" />
            <input type="time" name="time" value="20:30" />
          </div>
          <div class="habit-form-actions">
            <span class="habit-form-hint">它会把这件事写进自己的本子。忘不忘，看它。</span>
            <button class="btn is-primary" type="submit">写进去</button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function formatTokenCount(value) {
  return Math.max(0, Math.round(Number(value) || 0)).toLocaleString('en-US');
}

function conversationTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  if (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  ) {
    return formatClock(value);
  }
  return `${date.getMonth() + 1}月${date.getDate()}日 ${formatClock(value)}`;
}

function conversationMarkup(messages, petName) {
  const list = Array.isArray(messages) ? messages.slice(-80) : [];
  if (!list.length) {
    return '<p class="conversation-empty">还没有说过什么。也许可以从一句“在吗”开始。</p>';
  }
  return list
    .map((message) => {
      const isUser = message.role === 'user';
      return `
        <div class="conversation-row ${isUser ? 'is-user' : 'is-pet'}">
          <div class="conversation-meta">
            <span>${isUser ? '你' : escapeHtml(petName || '阿念')}</span>
            <span>${escapeHtml(conversationTime(message.at))}</span>
          </div>
          <p>${escapeHtml(message.text || '')}</p>
        </div>`;
    })
    .join('');
}

function routineMarkup(routine) {
  const done = Boolean(routine.doneToday);
  return `
    <div class="routine-row ${done ? 'is-done' : ''}" data-routine-id="${attr(routine.id)}">
      <span class="routine-time">${escapeHtml(routine.time || '')}</span>
      <div class="routine-main">
        <strong>${escapeHtml(routine.title || '')}</strong>
        <span>${done ? '今天已经一起做过了' : '到点它会在桌面气泡里问你'}</span>
      </div>
      <button class="routine-done" type="button" data-panel-action="routine-done" data-id="${attr(
        routine.id,
      )}" ${done ? 'disabled' : ''}>${done ? '做过了' : '我做到了'}</button>
      <button class="routine-remove" type="button" data-panel-action="routine-remove" data-id="${attr(
        routine.id,
      )}" title="不再让它记得">×</button>
    </div>
  `;
}

function notebookPanel(snapshot, aiInfo = null) {
  const relation = snapshot.relationship || {};
  const stats = snapshot.stats || {};
  const simpleMode = Boolean(snapshot.flags?.simpleMode);
  const assistant = snapshot.assistant || snapshot.style?.assistant || {};
  const routines = Array.isArray(snapshot.userRoutines) ? snapshot.userRoutines : [];
  const conversation = Array.isArray(snapshot.conversation) ? snapshot.conversation : [];
  const conversationTotal = Math.max(conversation.length, Number(snapshot.conversationTotal) || 0);
  const speechStyle = snapshot.chatStyle || {};
  const speechStyleSummary =
    snapshot.speechStyleSummary || '它还在听你说话，暂时没总结出什么。';
  return `
    <div class="tab-panel ${snapshot._tab === 'notebook' ? 'is-active' : ''}" data-panel-tab="notebook">
      ${
        simpleMode
          ? `<div class="simple-upgrade-banner">
              <div>
                <span class="simple-badge">简易版</span>
                <strong>写好的初始阿念</strong>
                <p>不需要 AI。想换成只属于你的样子，随时从这里回到配置页。</p>
              </div>
              <button class="btn is-primary" type="button" data-panel-action="redefine">配置 AI</button>
            </div>`
          : `<div class="notebook-ai-quick">
              <span>AI 与风格</span>
              <button type="button" data-panel-action="redefine">重新定义 · 回到 AI 配置</button>
            </div>`
      }
      <div class="relationship-card">
        <div class="relationship-top">
          <div class="relationship-seal">${escapeHtml([...(snapshot.petName || '念')][0] || '念')}</div>
          <div>
            <h3 class="relationship-name">${escapeHtml(snapshot.userName || '还没有名字的你')}</h3>
            <div class="relationship-label">${escapeHtml(relation.name || '刚认识的邻居')} · 认识第 ${snapshot.daysKnown} 天</div>
          </div>
        </div>
        <p class="relationship-note">${escapeHtml(relationshipNote(snapshot))}</p>
        <div class="affinity-row">
          <div class="affinity-track"><div class="affinity-fill" style="width:${Math.max(3, snapshot.affinity)}%"></div></div>
          <span class="affinity-value">${snapshot.affinity} / 100</span>
        </div>
        <div class="relationship-stats">
          <div class="relationship-stat"><strong>${stats.chats || 0}</strong><span>说过的话</span></div>
          <div class="relationship-stat"><strong>${stats.answers || 0}</strong><span>答过的问题</span></div>
          <div class="relationship-stat"><strong>${stats.helps || 0}</strong><span>帮过它</span></div>
          <div class="relationship-stat"><strong>${stats.sharedHabits || 0}</strong><span>一起做过</span></div>
        </div>
        <div class="trait-line">${traitPills(snapshot.traits)
          .map((trait) => `<span class="pill">${trait}</span>`)
          .join('')}</div>
      </div>

      <div class="section assistant-section">
        <div class="section-head">
          <h3 class="section-title">让它搭把手</h3>
          <span class="section-meta">桌面气泡提醒，不发系统通知</span>
        </div>
        <div class="assistant-duty-card">
          <span class="assistant-duty-label">它的助手职责</span>
          <p>${escapeHtml(assistant.duty || '守着你把答应自己的小事慢慢做完。')}</p>
          <span class="assistant-duty-offer">${escapeHtml(assistant.offer || '不催你，我就在旁边。')}</span>
        </div>
        <div class="routine-list">
          ${routines.length ? routines.map(routineMarkup).join('') : '<p class="routine-empty">你还没有让它搭把手。写下一件想坚持的小事，它会给自己也养一个陪你做的小习惯。</p>'}
        </div>
        <div class="routine-add-wrap">
          <button class="routine-add-trigger" type="button" data-panel-action="toggle-routine-form">＋ 让它帮你记得一件事</button>
          <form class="routine-form" data-routine-form hidden>
            <div class="routine-form-row">
              <input class="routine-input" name="title" type="text" maxlength="20" placeholder="比如：起来走两步" aria-label="想坚持的小事" required />
              <input class="routine-time-input" name="time" type="time" value="15:00" aria-label="提醒时间" required />
            </div>
            <div class="routine-form-actions">
              <span class="routine-form-hint">它会把这件事写进自己的陪伴习惯。到点只在你桌面上问一句。</span>
              <button class="btn is-primary" type="submit">记下来</button>
            </div>
          </form>
        </div>
      </div>

      <div class="section">
        <div class="section-head">
          <h3 class="section-title">关于你，它记得</h3>
          <span class="section-meta">只放在这台电脑里</span>
        </div>
        ${memoryMarkup(snapshot.memories)}
      </div>

      <div class="section conversation-section">
        <div class="section-head">
          <h3 class="section-title">你们说过的话</h3>
          <span class="section-meta">${conversationTotal} 条 · 只在本机</span>
        </div>
        <div class="speech-learning-card">
          <div class="speech-learning-copy">
            <span class="speech-learning-label">它学到的说话方式</span>
            <p>${escapeHtml(speechStyleSummary)}</p>
          </div>
          <span class="speech-learning-count">${Math.max(
            0,
            Number(speechStyle.samples) || 0,
          )} 次对话</span>
        </div>
        <details class="conversation-details">
          <summary>
            <span>翻开对话</span>
            <span>${conversationTotal > 80 ? `最近 80 条 · 共 ${conversationTotal} 条` : `${conversationTotal} 条`}</span>
          </summary>
          <div class="conversation-log">${conversationMarkup(conversation, snapshot.petName)}</div>
        </details>
      </div>

      <div class="section">
        <div class="section-head">
          <h3 class="section-title">它问过，你答过</h3>
          <span class="section-meta">问题被收好了</span>
        </div>
        ${answeredQuestionsMarkup(snapshot.questions)}
      </div>

      <div class="section">
        <div class="section-head">
          <h3 class="section-title">它的小本子</h3>
          <span class="section-meta">一天一页</span>
        </div>
        ${diaryMarkup(snapshot.diary)}
      </div>

      <div class="section">
        <div class="section-head">
          <h3 class="section-title">它的开关</h3>
          <span class="section-meta">你说了算</span>
        </div>
        ${settingsMarkup(
          snapshot.settings,
          snapshot._loginAvailable,
          aiInfo,
          snapshot.style,
          snapshot.petName,
          snapshot.flags,
          snapshot.aiUsage,
        )}
      </div>
    </div>
  `;
}

function chatAvatarSvg() {
  return `
    <svg viewBox="0 0 42 42" aria-hidden="true">
      <rect width="42" height="42" fill="#EFE0C7"/>
      <circle cx="21" cy="25" r="16" fill="#7D8C6B"/>
      <circle cx="21" cy="19" r="11" fill="#F1C9A5"/>
      <path d="M9 18C9 9 15 5 21 5s12 4 12 13c0 4-1 7-2 9-1-4-2-6-3-8-3 2-6 2-8 1-2 1-5 1-7-1-1 2-2 4-3 8-1-2-2-5-2-9Z" fill="#4A352C"/>
      <path d="M15 20c2-2 5-2 7 0M24 20c2-2 5-2 7 0" fill="none" stroke="#3E2C25" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M18 25c2 2 4 2 6 0" fill="none" stroke="#78463D" stroke-width="1.2" stroke-linecap="round"/>
      <circle cx="14" cy="24" r="1.8" fill="#E99780" opacity="0.55"/>
      <circle cx="28" cy="24" r="1.8" fill="#E99780" opacity="0.55"/>
    </svg>
  `;
}

function messageMarkup(message, index) {
  const role = message.role === 'user' ? 'user' : 'pet';
  return `
    <div class="msg-row ${role}" data-msg-index="${index}">
      <div class="msg-bubble">${escapeHtml(message.text)}${
        message.aside ? `<div class="msg-aside">${escapeHtml(message.aside)}</div>` : ''
      }</div>
    </div>
  `;
}

export class UI {
  constructor({ onEvent, staticMode = false, loginAvailable = false }) {
    this.onEvent = onEvent;
    this.staticMode = staticMode;
    this.loginAvailable = loginAvailable;
    this.app = document.getElementById('app');
    this.host = document.getElementById('character-host');
    this.bubble = document.getElementById('bubble');
    this.bubbleText = document.getElementById('bubble-text');
    this.bubbleAside = document.getElementById('bubble-aside');
    this.bubbleActions = document.getElementById('bubble-actions');
    this.bubbleForm = document.getElementById('bubble-form');
    this.bubbleInput = document.getElementById('bubble-input');
    this.bubbleFormLabel = document.getElementById('bubble-form-label');
    this.bubbleClose = document.getElementById('bubble-close');
    this.overlayRoot = document.getElementById('overlay-root');
    this.toastRoot = document.getElementById('toast-root');
    this.srLive = document.getElementById('sr-live');
    this.dock = document.getElementById('dock');
    this.mindPetal = document.getElementById('mind-petal');
    this.hint = document.getElementById('desktop-hint');
    this.quietPill = document.getElementById('quiet-pill');
    this.quietLabel = document.getElementById('quiet-label');
    this.quickChat = document.getElementById('quick-chat');
    this.quickChatInput = document.getElementById('quick-chat-input');
    this.quickChatStatus = document.querySelector('[data-quick-chat-status]');
    this.quickChatClose = document.querySelector('[data-quick-chat-close]');
    this.quickChatOpen = false;
    this.quickChatBusy = false;

    this.character = mountCharacter(this.host, this.app);
    this.overlayType = null;
    this.currentTab = 'now';
    this.snapshot = null;
    this.petName = '阿念';
    this.aiInfo = null;
    this.currentChips = [];
    this.currentForm = null;
    this.bubbleToken = 0;
    this.bubbleVisible = false;
    this.bubbleTyping = false;
    this.autoHideTimer = null;
    this.typingTimer = null;
    this.pendingFullText = '';
    this.chatBusy = false;

    this._createBubbleTag();
    this._bindStaticEvents();
    this._bindBubbleEvents();
    this._bindQuickChatEvents();
    this._bindOverlayEvents();
    this.setTimeOfDay(new Date());
  }

  _createBubbleTag() {
    this.bubbleTag = document.createElement('div');
    this.bubbleTag.className = 'bubble-tag';
    this.bubbleTag.hidden = true;
    this.bubble.insertBefore(this.bubbleTag, this.bubbleText);
    this.bubble.setAttribute('aria-live', 'off');
  }

  emit(event) {
    this.onEvent?.(event);
  }

  setPetName(name) {
    const clean = String(name || '').trim().slice(0, 12) || '阿念';
    this.petName = clean;
    document.title = `${clean} · 桌上小人`;
    this.mindPetal?.setAttribute('aria-label', `看看${clean}的心事`);
    const scene = document.getElementById('scene');
    if (scene) scene.setAttribute('aria-label', `桌面小人${clean}`);
    const speech = document.getElementById('speech-layer');
    if (speech) speech.setAttribute('aria-label', `${clean}在说话`);
    const dock = document.getElementById('dock');
    if (dock) dock.setAttribute('aria-label', `和${clean}互动`);
    if (this.quickChatInput) {
      this.quickChatInput.placeholder = `和${clean}说句话…`;
      this.quickChatInput.setAttribute('aria-label', `和${clean}说一句话`);
    }
    if (this.quickChat) this.quickChat.setAttribute('aria-label', `和${clean}说一句话`);
  }

  getNameInitial() {
    return [...this.petName][0] || '念';
  }

  setAIInfo(info) {
    this.aiInfo = info || null;
  }

  /* ── static interactions ───────────────────────────────── */

  _bindStaticEvents() {
    this.dock.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action]');
      if (!button || !this.dock.contains(button)) return;
      this.emit({ type: 'dock-action', action: button.dataset.action });
    });

    this.mindPetal.addEventListener('click', () => {
      this.emit({ type: 'mind-petal' });
    });

    this.bubbleClose.addEventListener('click', (event) => {
      event.stopPropagation();
      const payload = this.currentBubble || null;
      this.hideBubble();
      this.emit({ type: 'bubble-closed', payload });
    });

    document.getElementById('quiet-stop').addEventListener('click', () => {
      this.emit({ type: 'quiet-stop' });
    });

    this.bubbleActions.addEventListener('click', (event) => {
      const chipButton = event.target.closest('[data-chip-index]');
      if (!chipButton) return;
      const chip = this.currentChips[Number(chipButton.dataset.chipIndex)];
      if (!chip) return;
      this.emit({ type: 'bubble-chip', chip });
    });

    this.bubbleForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (this._bubbleComposing) return;
      const value = this.bubbleInput.value.trim();
      if (!value) {
        this.bubbleInput.focus();
        return;
      }
      const form = this.currentForm ? { ...this.currentForm } : null;
      this.bubbleInput.value = '';
      this.clearAutoHide();
      this.emit({ type: 'bubble-form-submit', value, form });
    });

    this.bubbleInput.addEventListener('compositionstart', () => {
      this._bubbleComposing = true;
    });
    this.bubbleInput.addEventListener('compositionend', () => {
      this._bubbleComposing = false;
    });

    this.bubble.addEventListener('mouseenter', () => {
      this.clearAutoHide();
    });

    this.bubble.addEventListener('mouseleave', () => {
      if (this.staticMode || !this.bubbleVisible) return;
      if (this.currentForm || this._isQuestionSticky()) return;
      this._scheduleAutoHide(4200);
    });
  }

  _bindBubbleEvents() {
    this.bubble.addEventListener('click', (event) => {
      if (!this.bubbleTyping) return;
      if (event.target.closest('button, input, form')) return;
      this._finishBubbleTyping();
    });

    document.getElementById('desktop-hint').addEventListener('click', () => {
      this.hideHint();
    });
  }

  _bindQuickChatEvents() {
    const form = document.getElementById('quick-chat');
    if (!form) return;
    this.quickChatForm = form;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (this.quickChatBusy) return;
      const value = this.quickChatInput.value.trim();
      if (!value) {
        this.quickChatInput.focus();
        return;
      }
      this.quickChatInput.value = '';
      this.clearAutoHide();
      this.emit({ type: 'quick-chat-send', value });
    });
    this.quickChatInput.addEventListener('compositionstart', () => {
      this._quickChatComposing = true;
    });
    this.quickChatInput.addEventListener('compositionend', () => {
      this._quickChatComposing = false;
    });
    this.quickChatInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && (event.isComposing || this._quickChatComposing)) {
        event.preventDefault();
      }
    });
    this.quickChatClose?.addEventListener('click', () => {
      this.emit({ type: 'quick-chat-close' });
    });
  }

  openQuickChat() {
    if (!this.quickChat) return;
    this.quickChat.hidden = false;
    this.quickChatOpen = true;
    this.app.classList.add('has-quick-chat');
    this.setQuickChatBusy(false);
    window.setTimeout(() => {
      this.quickChatInput?.focus();
      this.quickChatInput?.select();
    }, 80);
  }

  closeQuickChat() {
    if (!this.quickChat) return;
    this.quickChat.hidden = true;
    this.quickChatOpen = false;
    this.quickChatBusy = false;
    this.app.classList.remove('has-quick-chat');
    if (this.quickChatStatus) this.quickChatStatus.hidden = true;
    if (this.quickChatInput) this.quickChatInput.value = '';
    const send = this.quickChat.querySelector('.quick-chat-send');
    if (send) send.disabled = false;
  }

  focusQuickChat() {
    this.quickChatInput?.focus();
  }

  setQuickChatBusy(busy) {
    this.quickChatBusy = Boolean(busy);
    if (!this.quickChat) return;
    this.quickChatInput.disabled = this.quickChatBusy;
    const send = this.quickChat.querySelector('.quick-chat-send');
    if (send) send.disabled = this.quickChatBusy;
    if (this.quickChatStatus) this.quickChatStatus.hidden = !this.quickChatBusy;
  }

  _bindOverlayEvents() {
    this.overlayRoot.addEventListener('click', (event) => {
      if (event.target === this.overlayRoot) {
        this.emit({ type: 'overlay-backdrop' });
        return;
      }
      const tabButton = event.target.closest('[data-tab]');
      if (tabButton && this.overlayRoot.contains(tabButton)) {
        this.switchTab(tabButton.dataset.tab);
        return;
      }
      const close = event.target.closest('[data-panel-action="close"]');
      if (close) {
        this.emit({ type: 'overlay-close' });
        return;
      }
      const scaleButton = event.target.closest('[data-pet-scale]');
      if (scaleButton) {
        this.emit({ type: 'pet-scale-change', value: Number(scaleButton.dataset.petScale) });
        return;
      }
      const toggleAnswer = event.target.closest('[data-panel-action="answer-question"]');
      if (toggleAnswer) {
        const card = toggleAnswer.closest('.question-card');
        const form = card?.querySelector('[data-answer-form]');
        if (form) {
          form.hidden = !form.hidden;
          if (!form.hidden) {
            this.clearAutoHide();
            window.setTimeout(() => form.querySelector('input')?.focus(), 40);
          }
        }
        return;
      }
      const toggleHabitForm = event.target.closest('[data-panel-action="toggle-habit-form"]');
      if (toggleHabitForm) {
        const form = this.overlayRoot.querySelector('[data-habit-form]');
        if (form) {
          form.classList.toggle('is-open');
          if (form.classList.contains('is-open')) {
            window.setTimeout(() => form.querySelector('input[name="title"]')?.focus(), 60);
          }
        }
        return;
      }
      const toggleRoutineForm = event.target.closest('[data-panel-action="toggle-routine-form"]');
      if (toggleRoutineForm) {
        const form = this.overlayRoot.querySelector('[data-routine-form]');
        if (form) {
          form.hidden = !form.hidden;
          if (!form.hidden) {
            window.setTimeout(() => form.querySelector('input[name="title"]')?.focus(), 60);
          }
        }
        return;
      }
      const actionButton = event.target.closest('[data-panel-action]');
      if (!actionButton) return;
      const action = actionButton.dataset.panelAction;
      if (action === 'help-intention') {
        this.emit({ type: 'panel-help-intention', id: actionButton.dataset.id });
      } else if (action === 'shelve-question') {
        this.emit({ type: 'panel-shelve-question', id: actionButton.dataset.id });
      } else if (action === 'ask-pending') {
        this.emit({ type: 'panel-ask-pending', id: actionButton.dataset.id });
      } else if (action === 'remove-habit') {
        this.emit({ type: 'panel-remove-habit', id: actionButton.dataset.id });
      } else if (action === 'reset') {
        this.emit({ type: 'panel-reset' });
      } else {
        this.emit({ type: 'panel-action', action, id: actionButton.dataset.id });
      }
    });

    this.overlayRoot.addEventListener('change', (event) => {
      const setting = event.target.closest('[data-setting]');
      if (!setting) return;
      this.emit({
        type: 'setting-change',
        key: setting.dataset.setting,
        value: setting.checked,
      });
    });

    this.overlayRoot.addEventListener('submit', (event) => {
      const answerForm = event.target.closest('[data-answer-form]');
      if (answerForm) {
        event.preventDefault();
        const value = answerForm.querySelector('input')?.value.trim();
        if (!value) return;
        this.emit({
          type: 'panel-answer',
          id: answerForm.dataset.id,
          value,
        });
        return;
      }
      const habitForm = event.target.closest('[data-habit-form]');
      if (habitForm) {
        event.preventDefault();
        const title = habitForm.querySelector('input[name="title"]')?.value.trim();
        const time = habitForm.querySelector('input[name="time"]')?.value;
        if (!title) {
          this.showPanelToast('总得给这个习惯起个名字。');
          return;
        }
        this.emit({ type: 'panel-add-habit', title, time });
        return;
      }
      const routineForm = event.target.closest('[data-routine-form]');
      if (routineForm) {
        event.preventDefault();
        const title = routineForm.querySelector('input[name="title"]')?.value.trim();
        const time = routineForm.querySelector('input[name="time"]')?.value;
        if (!title) {
          this.showPanelToast('写一件你最近想坚持的小事。');
          return;
        }
        this.emit({ type: 'panel-add-routine', title, time });
      }
    });

    this.overlayRoot.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        this.emit({ type: 'overlay-close' });
      }
    });

    this.overlayRoot.addEventListener('input', (event) => {
      if (event.target.matches('.chat-composer textarea')) {
        event.target.style.height = 'auto';
        event.target.style.height = `${Math.min(78, event.target.scrollHeight)}px`;
        this._updateChatSendState();
      }
    });

    this.overlayRoot.addEventListener('keydown', (event) => {
      if (!event.target.matches('.chat-composer textarea')) return;
      if (event.key === 'Enter' && !event.shiftKey) {
        if (event.isComposing || event.keyCode === 229) return;
        event.preventDefault();
        this._sendChatFromComposer();
      }
    });

    this.overlayRoot.addEventListener('click', (event) => {
      const send = event.target.closest('[data-chat-send]');
      if (send) {
        this.emit({ type: 'chat-send', value: send.dataset.chatSend });
        return;
      }
      const quick = event.target.closest('[data-chat-action]');
      if (quick) {
        this.emit({ type: 'chat-quick-action', action: quick.dataset.chatAction });
        return;
      }
      if (event.target.closest('[data-chat-send-button]')) {
        this._sendChatFromComposer();
      }
    });
  }

  /* ── mouse and interactive regions ─────────────────────── */

  isPointInteractive(x, y) {
    if (this.overlayType) return true;
    const elements = document.elementsFromPoint(x, y);
    return elements.some((element) => {
      if (!(element instanceof Element)) return false;
      if (
        element.closest(
          '.bubble, .dock, .mind-petal, .quiet-pill, .desktop-hint, .overlay-root .sheet',
        )
      ) {
        return true;
      }
      return Boolean(element.closest('[data-hit]'));
    });
  }

  isPointNearPet(x, y) {
    if (this.overlayType) return false;
    const elements = document.elementsFromPoint(x, y);
    return elements.some((element) => {
      if (!(element instanceof Element)) return false;
      if (element.closest('.dock')) return true;
      const hit = element.closest('[data-hit]');
      return hit && this.host.contains(hit);
    });
  }

  isPointInDockZone(x, y) {
    if (this.overlayType || !this.dock) return false;
    const rect = this.dock.getBoundingClientRect();
    if (!rect.width) return false;
    const padding = 10;
    return (
      x >= rect.left - padding &&
      x <= rect.right + padding &&
      y >= rect.top - padding &&
      y <= rect.bottom + padding
    );
  }

  isPointOnBubble(x, y) {
    const elements = document.elementsFromPoint(x, y);
    return elements.some(
      (element) => element instanceof Element && element.closest('#bubble') !== null,
    );
  }

  /* ── speech bubble ─────────────────────────────────────── */

  async showBubble(payload = {}) {
    const token = ++this.bubbleToken;
    this.clearAutoHide();
    this.clearTypingTimer();
    const {
      text = '',
      aside = '',
      kind = 'speech',
      tag = '',
      chips = [],
      form = null,
      autoHideMs = 0,
      focusForm = false,
      stayOpen = false,
    } = payload;

    this.currentBubble = payload;
    this.currentChips = chips;
    this.currentForm = form;
    this.bubbleVisible = true;
    this.bubbleTyping = true;
    this.bubbleText.textContent = '';
    this.bubbleAside.hidden = true;
    this.bubbleAside.textContent = '';
    this.bubbleActions.innerHTML = '';
    this.bubbleForm.hidden = true;
    this.bubbleInput.value = '';
    this.bubble.classList.toggle('kind-thought', kind === 'thought');
    this.bubble.classList.add('is-visible');
    this.bubble.dataset.source = payload.source || '';
    this.bubble.dataset.kind = kind;
    this.bubbleTag.hidden = !tag;
    this.bubbleTag.textContent = tag;
    this.bubble.setAttribute('aria-busy', 'true');
    this._pendingFullText = text;
    this._pendingAside = aside;
    this._pendingChips = chips;
    this._pendingForm = form;
    this._pendingFormFocus = focusForm;
    this._pendingAutoHide = autoHideMs;
    this._pendingStayOpen = stayOpen;

    if (this.staticMode) {
      this._finishBubbleTyping();
      return;
    }

    const characters = [...String(text)];
    if (!characters.length) {
      this._finishBubbleTyping();
      return;
    }

    // A short breath before the first character, so bubbles don't pop instantly.
    await this._delay(140);
    if (token !== this.bubbleToken) return;
    const perChar = Math.max(9, Math.min(19, 900 / characters.length));
    let index = 0;
    const step = () => {
      if (token !== this.bubbleToken) return;
      index += 1;
      this.bubbleText.textContent = characters.slice(0, index).join('');
      if (index >= characters.length) {
        this._finishBubbleTyping();
        return;
      }
      this.typingTimer = window.setTimeout(step, perChar);
    };
    this.typingTimer = window.setTimeout(step, perChar);
  }

  _delay(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  _finishBubbleTyping() {
    this.clearTypingTimer();
    this.bubbleTyping = false;
    this.bubbleText.textContent = this._pendingFullText || '';
    this.bubbleAside.hidden = !this._pendingAside;
    this.bubbleAside.textContent = this._pendingAside || '';
    this.bubbleActions.innerHTML = (this._pendingChips || [])
      .map(
        (chip, index) =>
          `<button class="chip ${chip.primary ? 'is-primary' : ''}" type="button" data-chip-index="${index}">${escapeHtml(
            chip.label,
          )}</button>`,
      )
      .join('');
    if (this._pendingForm) {
      this.bubbleForm.hidden = false;
      this.bubbleFormLabel.textContent = this._pendingForm.label || '说点什么';
      this.bubbleInput.placeholder = this._pendingForm.placeholder || '写在这里…';
      this.bubbleInput.maxLength = this._pendingForm.maxLength || 160;
      if (this._pendingFormFocus) {
        window.setTimeout(() => this.bubbleInput.focus(), 60);
      }
      this.clearAutoHide();
    }
    this.bubble.setAttribute('aria-busy', 'false');
    if (this._pendingFullText) {
      this.srLive.textContent = this._pendingFullText;
    }
    if (!this._pendingStayOpen && this._pendingAutoHide > 0 && !this._pendingForm) {
      this._scheduleAutoHide(this._pendingAutoHide);
    }
  }

  _isQuestionSticky() {
    return Boolean(
      (this.currentChips || []).some((chip) =>
        ['answer-inline', 'shelve-question', 'habit-join', 'habit-solo'].includes(chip.action),
      ),
    );
  }

  hideBubble() {
    this.bubbleToken += 1;
    this.clearAutoHide();
    this.clearTypingTimer();
    this.bubbleTyping = false;
    this.bubbleVisible = false;
    this.bubble.classList.remove('is-visible');
    this.bubbleForm.hidden = true;
    this.currentBubble = null;
    this.currentForm = null;
    this.currentChips = [];
    window.setTimeout(() => {
      if (!this.bubbleVisible) {
        this.bubbleText.textContent = '';
        this.bubbleActions.innerHTML = '';
        this.bubbleAside.hidden = true;
        this.bubbleTag.hidden = true;
      }
    }, 320);
  }

  showBubbleForm(form) {
    if (!this.currentBubble) return;
    this.currentForm = form;
    this._pendingForm = form;
    this._pendingFormFocus = true;
    this.bubbleForm.hidden = false;
    this.bubbleFormLabel.textContent = form.label || '说点什么';
    this.bubbleInput.placeholder = form.placeholder || '写在这里…';
    this.bubbleInput.maxLength = form.maxLength || 160;
    this.clearAutoHide();
    window.setTimeout(() => this.bubbleInput.focus(), 50);
  }

  isBubbleVisible() {
    return this.bubbleVisible;
  }

  isBubbleBusy() {
    return this.bubbleVisible || this.bubbleTyping;
  }

  setBubbleAutoHide(ms = 12000) {
    if (!this.bubbleVisible) return;
    this._scheduleAutoHide(ms);
  }

  clearAutoHide() {
    if (this.autoHideTimer) {
      window.clearTimeout(this.autoHideTimer);
      this.autoHideTimer = null;
    }
  }

  _scheduleAutoHide(ms) {
    this.clearAutoHide();
    if (this.staticMode) return;
    this.autoHideTimer = window.setTimeout(() => {
      if (this.bubbleVisible && !this.currentForm) {
        this.hideBubble();
        this.emit({ type: 'bubble-auto-hidden' });
      }
    }, ms);
  }

  clearTypingTimer() {
    if (this.typingTimer) {
      window.clearTimeout(this.typingTimer);
      this.typingTimer = null;
    }
  }

  /* ── dock, hints, quiet ────────────────────────────────── */

  setNear(near) {
    this.app.classList.toggle('near', Boolean(near));
  }

  showDockTemporarily(ms = 7000) {
    this.app.classList.add('force-ui');
    if (this.staticMode) return;
    window.setTimeout(() => this.app.classList.remove('force-ui'), ms);
  }

  showHint(text, ms = 9000) {
    if (!this.hint) return;
    this.hint.hidden = false;
    this.hint.innerHTML = `<span class="hint-hand" aria-hidden="true">☞</span>${escapeHtml(text)}`;
    window.setTimeout(() => this.hint.classList.add('is-visible'), 30);
    if (!this.staticMode) window.setTimeout(() => this.hideHint(), ms);
  }

  hideHint() {
    if (!this.hint) return;
    this.hint.classList.remove('is-visible');
    window.setTimeout(() => {
      this.hint.hidden = true;
    }, 380);
  }

  setQuiet(on, label = '一起安静一会儿') {
    this.app.classList.toggle('is-quiet', Boolean(on));
    this.quietPill.hidden = !on;
    this.quietLabel.textContent = label;
    if (on) this.setNear(false);
  }

  setQuietLabel(label) {
    this.quietLabel.textContent = label;
  }

  setTimeOfDay(now = new Date()) {
    const hour = now.getHours();
    let time = 'afternoon';
    if (hour >= 5 && hour < 11) time = 'morning';
    else if (hour >= 11 && hour < 17) time = 'afternoon';
    else if (hour >= 17 && hour < 20) time = 'dusk';
    else time = 'night';
    this.app.dataset.time = time;
  }

  setExpression(expression) {
    this.character.setExpression(expression);
  }

  setGesture(gesture, duration) {
    this.character.playGesture(gesture, duration);
  }

  spawnParticles(type, count) {
    this.character.spawnParticles(type, count);
  }

  setDragging(on) {
    this.character.setDragging(on);
  }

  lookAt(x, y) {
    this.character.lookAt(x, y);
  }

  lookCenter() {
    this.character.lookCenter();
  }

  updateCharacterFromSnapshot(snapshot) {
    if (!snapshot) return;
    this.snapshot = snapshot;
    const bean = snapshot.intentions.find((intention) => intention.key === 'bean');
    if (bean) this.character.setSprout(sproutStageForProgress(bean.progress));
    const crane = snapshot.intentions.find(
      (intention) => intention.key === 'crane' && intention.status === 'completed',
    );
    this.character.setCrane(Boolean(crane));
  }

  updateSprout(intention) {
    if (intention?.key === 'bean') {
      this.character.setSprout(sproutStageForProgress(intention.progress || 0));
    }
  }

  setSteam(on) {
    this.character.setSteam(on);
  }

  setCrane(on) {
    this.character.setCrane(on);
  }

  /* ── toasts ────────────────────────────────────────────── */

  showToast(text, options = {}) {
    if (!this.toastRoot) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = options.html ? text : escapeHtml(text);
    this.toastRoot.appendChild(toast);
    while (this.toastRoot.children.length > 2) {
      this.toastRoot.firstElementChild?.remove();
    }
    const duration = options.duration ?? 3200;
    window.setTimeout(() => {
      toast.classList.add('is-leaving');
      window.setTimeout(() => toast.remove(), 300);
    }, duration);
  }

  showPanelToast(text) {
    if (!this.overlayRoot || !this.overlayType) return;
    let toast = this.overlayRoot.querySelector('.panel-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'panel-toast';
      this.overlayRoot.querySelector('.sheet')?.appendChild(toast);
    }
    toast.innerHTML = text instanceof Node ? '' : escapeHtml(text);
    toast.classList.add('is-visible');
    window.clearTimeout(this._panelToastTimer);
    this._panelToastTimer = window.setTimeout(() => {
      toast.classList.remove('is-visible');
    }, 3000);
  }

  /* ── overlay: mind & chat ──────────────────────────────── */

  get isOverlayOpen() {
    return Boolean(this.overlayType);
  }

  _enterOverlay(type) {
    this.overlayType = type;
    this.app.classList.add('has-overlay');
    this.hideBubble();
    this.setNear(false);
    this.emit({ type: 'overlay-change', open: true, overlay: type });
  }

  openMind(snapshot, tab = this.currentTab) {
    this.snapshot = { ...snapshot, _tab: tab, _loginAvailable: this.loginAvailable };
    this.currentTab = ['now', 'habits', 'notebook'].includes(tab) ? tab : 'now';
    this.snapshot._tab = this.currentTab;
    const title = this.currentTab === 'habits' ? '它的一天' : this.currentTab === 'notebook' ? '它的小本子' : '它的心事';
    const subtitle =
      this.currentTab === 'habits'
        ? '这些是它自己的习惯，不是你的待办。'
        : this.currentTab === 'notebook'
          ? '关于你、关于它，还有一些没写完的页。'
          : '一些在长的打算，和一些还没说出口的话。';
    this.overlayRoot.innerHTML = `
      <section class="sheet mind-sheet" role="dialog" aria-modal="true" aria-label="${escapeHtml(
        this.petName,
      )}的心事">
        <header class="sheet-header">
          <div class="sheet-topline">
            <div>
              <div class="sheet-kicker">INNER WEATHER · 桌角小人</div>
              <h2 class="sheet-title" data-sheet-title>${title}</h2>
              <p class="sheet-subtitle" data-sheet-subtitle>${subtitle}</p>
            </div>
            <div class="sheet-header-actions">
              <button class="sheet-exit" type="button" data-panel-action="quit" aria-label="退出阿念" title="退出阿念">
                <svg viewBox="0 0 18 18" aria-hidden="true">
                  <path d="M9 2.8v6.2M5.1 4.6a6 6 0 1 0 7.8 0" />
                </svg>
              </button>
              <button class="sheet-close" type="button" data-panel-action="close" aria-label="关掉本子">
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7m0-7l-7 7" /></svg>
              </button>
            </div>
          </div>
        </header>
        <div class="sheet-tabs" role="tablist" aria-label="${escapeHtml(this.petName)}的内心">
          <button class="tab-button ${this.currentTab === 'now' ? 'is-active' : ''}" type="button" role="tab" data-tab="now" aria-selected="${
            this.currentTab === 'now'
          }">此刻</button>
          <button class="tab-button ${this.currentTab === 'habits' ? 'is-active' : ''}" type="button" role="tab" data-tab="habits" aria-selected="${
            this.currentTab === 'habits'
          }">习惯</button>
          <button class="tab-button ${this.currentTab === 'notebook' ? 'is-active' : ''}" type="button" role="tab" data-tab="notebook" aria-selected="${
            this.currentTab === 'notebook'
          }">小本子</button>
        </div>
        <div class="sheet-body" data-sheet-body>
          ${nowPanel(this.snapshot)}
          ${habitsPanel(this.snapshot)}
          ${notebookPanel(this.snapshot, this.aiInfo)}
        </div>
      </section>
    `;
    this._enterOverlay('mind');
    window.setTimeout(() => {
      this.overlayRoot.querySelector('.sheet-close')?.focus();
    }, 50);
  }

  refreshMind(snapshot) {
    if (this.overlayType !== 'mind' || !snapshot) return;
    const body = this.overlayRoot.querySelector('[data-sheet-body]');
    if (!body) return;
    if (document.activeElement && this.overlayRoot.contains(document.activeElement)) {
      // Don't yank an input out from under the user's hands.
      if (document.activeElement.matches('input, textarea')) return;
    }
    const scroll = body.scrollTop;
    this.snapshot = { ...snapshot, _tab: this.currentTab, _loginAvailable: this.loginAvailable };
    body.innerHTML = `
      ${nowPanel(this.snapshot)}
      ${habitsPanel(this.snapshot)}
      ${notebookPanel(this.snapshot, this.aiInfo)}
    `;
    body.scrollTop = scroll;
    const titleEl = this.overlayRoot.querySelector('[data-sheet-title]');
    const subtitleEl = this.overlayRoot.querySelector('[data-sheet-subtitle]');
    if (titleEl) {
      titleEl.textContent =
        this.currentTab === 'habits' ? '它的一天' : this.currentTab === 'notebook' ? '它的小本子' : '它的心事';
    }
    if (subtitleEl) {
      subtitleEl.textContent =
        this.currentTab === 'habits'
          ? '这些是它自己的习惯，不是你的待办。'
          : this.currentTab === 'notebook'
            ? '关于你、关于它，还有一些没写完的页。'
            : '一些在长的打算，和一些还没说出口的话。';
    }
  }

  switchTab(tab) {
    if (!['now', 'habits', 'notebook'].includes(tab)) return;
    this.currentTab = tab;
    this.overlayRoot.querySelectorAll('.tab-button').forEach((button) => {
      const active = button.dataset.tab === tab;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
    });
    this.overlayRoot.querySelectorAll('[data-panel-tab]').forEach((panel) => {
      panel.classList.toggle('is-active', panel.dataset.panelTab === tab);
    });
    const body = this.overlayRoot.querySelector('[data-sheet-body]');
    if (body) body.scrollTop = 0;
    const titleEl = this.overlayRoot.querySelector('[data-sheet-title]');
    const subtitleEl = this.overlayRoot.querySelector('[data-sheet-subtitle]');
    if (titleEl) {
      titleEl.textContent = tab === 'habits' ? '它的一天' : tab === 'notebook' ? '它的小本子' : '它的心事';
    }
    if (subtitleEl) {
      subtitleEl.textContent =
        tab === 'habits'
          ? '这些是它自己的习惯，不是你的待办。'
          : tab === 'notebook'
            ? '关于你、关于它，还有一些没写完的页。'
            : '一些在长的打算，和一些还没说出口的话。';
    }
  }

  flashSettings() {
    if (this.overlayType !== 'mind' || this.currentTab !== 'notebook') return;
    const card = this.overlayRoot.querySelector('#settings-card');
    if (!card) return;
    card.scrollIntoView({ block: 'center', behavior: 'smooth' });
    card.classList.add('is-flashed');
    window.setTimeout(() => card.classList.remove('is-flashed'), 1600);
  }

  closeOverlay() {
    if (!this.overlayType) return;
    const previous = this.overlayType;
    this.overlayType = null;
    const sheet = this.overlayRoot.querySelector('.sheet');
    this.app.classList.remove('has-overlay');
    if (sheet) sheet.classList.add('is-closing');
    window.setTimeout(() => {
      this.overlayRoot.innerHTML = '';
      this.emit({ type: 'overlay-change', open: false, overlay: previous });
      this.mindPetal.focus({ preventScroll: true });
    }, 210);
  }

  openChat(snapshot, suggestions = []) {
    this.snapshot = snapshot;
    const conversation = snapshot.conversation || [];
    const intro =
      conversation.length === 0
        ? `<div class="msg-row pet"><div class="msg-bubble">我在。\n你想说什么都可以，我不急着给答案。</div></div>`
        : '';
    this.overlayRoot.innerHTML = `
      <section class="sheet chat-sheet" role="dialog" aria-modal="true" aria-label="和${escapeHtml(
        this.petName,
      )}说说话">
        <header class="chat-header">
          <div class="chat-avatar">${chatAvatarSvg()}</div>
          <div class="chat-heading">
            <h2 class="chat-title">和${escapeHtml(this.petName)}说说话<span class="chat-live"></span></h2>
            <div class="chat-status">住在桌角 · 有时走神 · 会记得</div>
          </div>
          <button class="sheet-close" type="button" data-panel-action="close" aria-label="关掉对话">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7m0-7l-7 7" /></svg>
          </button>
        </header>
        <div class="chat-log" data-chat-log>
          <div class="chat-day-divider">第 ${snapshot.daysKnown || 1} 天 · 今天</div>
          ${conversation.map((message, index) => messageMarkup(message, index)).join('')}
          ${intro}
        </div>
        <div class="chat-suggestions" data-chat-suggestions>
          ${this._suggestionMarkup(suggestions)}
        </div>
        <div class="chat-composer">
          <textarea rows="1" maxlength="300" placeholder="和${escapeHtml(
            this.petName,
          )}说点什么…" aria-label="和${escapeHtml(this.petName)}说点什么"></textarea>
          <button class="chat-send" type="button" data-chat-send-button aria-label="发送">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.6 10h11.8M11 5.6l4.4 4.4-4.4 4.4" /></svg>
          </button>
        </div>
        <div class="chat-hint">Enter 发送 · Shift + Enter 换行 · 它会记得你随口说过的话</div>
      </section>
    `;
    this._enterOverlay('chat');
    this.chatBusy = false;
    this._updateChatSendState();
    this._scrollChatToBottom();
    if (!this.staticMode) {
      window.setTimeout(() => this.overlayRoot.querySelector('.chat-composer textarea')?.focus(), 160);
    }
  }

  _suggestionMarkup(suggestions = []) {
    return suggestions
      .map((suggestion) => {
        if (suggestion.action) {
          return `<button class="chip" type="button" data-chat-action="${attr(suggestion.action)}">${escapeHtml(
            suggestion.label,
          )}</button>`;
        }
        return `<button class="chip" type="button" data-chat-send="${attr(
          suggestion.value || suggestion.label,
        )}">${escapeHtml(suggestion.label)}</button>`;
      })
      .join('');
  }

  setChatSuggestions(suggestions = []) {
    const container = this.overlayRoot.querySelector('[data-chat-suggestions]');
    if (!container) return;
    container.innerHTML = this._suggestionMarkup(suggestions);
  }

  appendChatMessage(message) {
    const log = this.overlayRoot.querySelector('[data-chat-log]');
    if (!log) return;
    this.hideChatTyping();
    const wrapper = document.createElement('div');
    const index = log.querySelectorAll('.msg-row').length;
    wrapper.innerHTML = messageMarkup(message, index);
    const row = wrapper.firstElementChild;
    log.appendChild(row);
    this._scrollChatToBottom();
  }

  showChatTyping() {
    if (this.overlayType !== 'chat') return;
    const log = this.overlayRoot.querySelector('[data-chat-log]');
    if (!log || log.querySelector('[data-chat-typing]')) return;
    const row = document.createElement('div');
    row.className = 'msg-row pet';
    row.dataset.chatTyping = 'true';
    row.innerHTML = `<div class="msg-bubble"><span class="chat-typing" aria-label="${escapeHtml(
      this.petName,
    )}正在打字"><i></i><i></i><i></i></span></div>`;
    log.appendChild(row);
    this._scrollChatToBottom();
  }

  hideChatTyping() {
    this.overlayRoot
      .querySelectorAll('[data-chat-typing]')
      .forEach((element) => element.remove());
  }

  setChatBusy(busy) {
    this.chatBusy = Boolean(busy);
    this._updateChatSendState();
  }

  _updateChatSendState() {
    const button = this.overlayRoot.querySelector('[data-chat-send-button]');
    const textarea = this.overlayRoot.querySelector('.chat-composer textarea');
    if (button && textarea) {
      button.disabled = this.chatBusy || !textarea.value.trim();
    }
  }

  _sendChatFromComposer() {
    if (this.chatBusy) return;
    const textarea = this.overlayRoot.querySelector('.chat-composer textarea');
    if (!textarea) return;
    const value = textarea.value.trim();
    if (!value) return;
    textarea.value = '';
    textarea.style.height = 'auto';
    this._updateChatSendState();
    this.emit({ type: 'chat-send', value });
  }

  clearChatInput() {
    const textarea = this.overlayRoot.querySelector('.chat-composer textarea');
    if (textarea) {
      textarea.value = '';
      textarea.style.height = 'auto';
      this._updateChatSendState();
    }
  }

  _scrollChatToBottom() {
    const log = this.overlayRoot.querySelector('[data-chat-log]');
    if (log) log.scrollTop = log.scrollHeight;
  }

  getChatInputValue() {
    return this.overlayRoot.querySelector('.chat-composer textarea')?.value.trim() || '';
  }

  setLoginAvailable(available) {
    this.loginAvailable = Boolean(available);
  }

  /* ── static demo helpers ───────────────────────────────── */

  prepareStaticScene({ text, kind = 'speech', chips = [], expression = 'soft', gesture = 'idle' }) {
    this.staticMode = true;
    this.setNear(false);
    this.showDockTemporarily(0);
    this.app.classList.add('force-ui');
    this.setExpression(expression);
    this.setGesture(gesture, 400);
    if (text) {
      this.showBubble({
        text,
        kind,
        chips,
        tag: kind === 'thought' ? '心里的声音' : '',
        autoHideMs: 0,
      });
    }
  }
}
