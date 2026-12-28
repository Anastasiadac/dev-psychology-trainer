// Главный контроллер тренажёра по психологии развития и возрастной психологии

import { ALL_QUESTIONS, MODULES } from './data/index.js';
import {
  loadState,
  saveState,
  getMasterySummary,
  getModuleProgress,
  getWeakConcepts,
  getModuleMeta,
  buildSession,
  recordAnswer,
  finishSessionHistory,
  toggleBookmark
} from './engine.js';
import { renderStudyView, renderCardsView } from './ui-study.js';
import { renderProgressView } from './ui-progress.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatClock(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

const ANGLE_LABELS = {
  direct: 'Теория',
  reverse: 'Узнай по описанию',
  case: 'Кейс / пример',
  trap: 'Ловушка / проверка',
  compare: 'Сравнение',
  order: 'Последовательность',
  match: 'Сопоставление'
};

const TYPE_LABELS = {
  single: 'Один верный ответ',
  multi: 'Несколько ответов',
  tf: 'Верно или неверно',
  order: 'Расставьте порядок',
  match: 'Сопоставьте 4 пары'
};

const PAIR_LETTERS = ['A', 'B', 'C', 'D'];

let state = loadState();
let activeTab = 'trainer'; // 'trainer' | 'study' | 'cards' | 'progress'
let activeSession = null;  // { ..., currentIndex, answers: [], elapsedSec, finished }
let timerInterval = null;

const uiState = {
  builderScope: 'all',     // 'all' | 'lecture' | 'extra'
  builderMode: 'study',    // 'study' | 'exam'
  builderCount: 20,
  builderIncludeMatch: true,
  builderModules: MODULES.map(m => m.id),
  summaryFilter: 'all',    // 'all' | 'wrong' | 'bookmarked'
  studySubtab: 'traps',
  studyQuery: '',
  cardFilter: 'all',
  cardOnlyUnknown: false,
  cardIndex: 0,
  cardFlipped: false
};

// Текущее состояние незафиксированного ответа на экране вопроса
let draftAnswer = null;

const root = document.getElementById('app-root');
const headerMasteryText = document.getElementById('header-mastery-text');
const toastContainer = document.getElementById('toast-container');

function showToast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  toastContainer.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function applyTheme(theme) {
  const effective = theme || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', effective);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', effective === 'dark' ? '#131715' : '#1F6B54');
}

function updateHeaderStats() {
  const summary = getMasterySummary(state);
  headerMasteryText.textContent = `${summary.masteredConcepts} / ${summary.totalConcepts} тем`;
  document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.classList.toggle('is-active', btn.dataset.tab === activeTab);
  });
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function startTimer() {
  stopTimer();
  timerInterval = setInterval(() => {
    if (!activeSession || activeSession.finished) {
      stopTimer();
      return;
    }
    activeSession.elapsedSec = Math.floor((Date.now() - activeSession.startedAt) / 1000);
    const el = document.getElementById('quiz-timer-val');
    if (el) el.textContent = formatClock(activeSession.elapsedSec);
  }, 1000);
}

function initDraftForQuestion(q) {
  if (q.type === 'single') return { selected: null };
  if (q.type === 'multi') return { selected: new Set() };
  if (q.type === 'tf') return { selected: null };
  if (q.type === 'order') return { chosen: [] };
  if (q.type === 'match') return { activeLeft: null, links: {} }; // leftId -> rightId
  return {};
}

function startSession(config) {
  activeTab = 'trainer';
  const sess = buildSession(state, config);
  activeSession = {
    ...sess,
    currentIndex: 0,
    answers: new Array(sess.questions.length).fill(null),
    elapsedSec: 0,
    finished: false
  };
  draftAnswer = initDraftForQuestion(activeSession.questions[0]);
  uiState.summaryFilter = 'all';
  startTimer();
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function evaluateDraft(q, draft) {
  if (q.type === 'single') {
    const idx = draft.selected;
    const isCorrect = idx !== null && Boolean(q.shuffledOptions[idx]?.isCorrect);
    return { isCorrect, selected: idx };
  }
  if (q.type === 'multi') {
    const chosen = [...draft.selected];
    const correctIndices = q.shuffledOptions
      .map((opt, idx) => (opt.isCorrect ? idx : -1))
      .filter(i => i >= 0);
    const isCorrect =
      chosen.length === correctIndices.length &&
      correctIndices.every(i => draft.selected.has(i));
    return { isCorrect, selected: chosen };
  }
  if (q.type === 'tf') {
    const isCorrect = draft.selected === q.answerBool;
    return { isCorrect, selected: draft.selected };
  }
  if (q.type === 'order') {
    const chosen = [...draft.chosen];
    const isCorrect =
      chosen.length === q.shuffledItems.length &&
      chosen.every((itemIdx, pos) => q.shuffledItems[itemIdx].correctIndex === pos);
    return { isCorrect, chosen };
  }
  if (q.type === 'match') {
    const links = { ...draft.links };
    const correctPairs = q.pairs.filter(p => links[p.id] === p.id).length;
    const isCorrect = correctPairs === q.pairs.length;
    return { isCorrect, links, correctPairs };
  }
  return { isCorrect: false };
}

function submitCurrentAnswer() {
  const idx = activeSession.currentIndex;
  const q = activeSession.questions[idx];
  const result = evaluateDraft(q, draftAnswer);
  activeSession.answers[idx] = result;

  if (activeSession.mode === 'study') {
    recordAnswer(state, q, result.isCorrect);
    updateHeaderStats();
  }
  render();
}

function goToNextQuestion() {
  const next = activeSession.currentIndex + 1;
  if (next < activeSession.questions.length) {
    activeSession.currentIndex = next;
    const existing = activeSession.answers[next];
    if (existing) {
      draftAnswer = existing;
    } else {
      draftAnswer = initDraftForQuestion(activeSession.questions[next]);
    }
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    finalizeSession();
  }
}

function finalizeSession() {
  stopTimer();
  activeSession.finished = true;
  activeSession.elapsedSec = Math.floor((Date.now() - activeSession.startedAt) / 1000);

  // В режиме экзамена записываем статистику всех ответов в момент завершения
  if (activeSession.mode === 'exam') {
    activeSession.questions.forEach((q, i) => {
      const ans = activeSession.answers[i];
      recordAnswer(state, q, Boolean(ans?.isCorrect));
    });
  }

  const total = activeSession.questions.length;
  const correct = activeSession.answers.filter(a => a?.isCorrect).length;
  const percent = total ? Math.round((correct / total) * 100) : 0;

  finishSessionHistory(state, {
    title: activeSession.title,
    total,
    correct,
    percent,
    durationSec: activeSession.elapsedSec,
    mode: activeSession.mode
  });

  updateHeaderStats();
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ============================================================================
   РЕНДЕР ЭКРАНА ЗАПУСКА ТРЕНАЖЁРА
============================================================================ */
function renderHomeView() {
  const summary = getMasterySummary(state);
  const lectureSummary = getMasterySummary(state, ALL_QUESTIONS.filter(q => q.source === 'lecture'));
  const weakList = getWeakConcepts(state);
  const accentCount = ALL_QUESTIONS.filter(q => q.accent).length;

  // Подсчёт подходящих вопросов под конструктор
  const builderPool = ALL_QUESTIONS.filter(q => {
    if (uiState.builderScope === 'lecture' && q.source !== 'lecture') return false;
    if (uiState.builderScope === 'extra' && q.source !== 'extra') return false;
    if (!uiState.builderModules.includes(q.moduleId)) return false;
    return true;
  });
  const builderUnseen = builderPool.filter(q => !state.questionStats[q.id] || state.questionStats[q.id].seenCount === 0).length;

  root.innerHTML = `
    <section class="hero-card">
      <div>
        <span class="hero-eyebrow">Умный анти-повтор · ${ALL_QUESTIONS.length} вопросов + генератор сопоставлений</span>
        <h1 class="hero-title">Тренажёр по психологии развития и возрастной психологии</h1>
        <p class="hero-desc">
          Составлен по конспекту лекций О. В. Гавриченко и списку литературы. Каждую ключевую тему можно проходить много раз подряд — тренажёр подбирает <strong>новые формулировки, кейсы, сравнения и ловушки</strong>, а не заученный порядок кнопок.
        </p>
      </div>
      <div class="hero-stats">
        <div class="stat-tile">
          <div class="stat-value">${summary.unseenQuestions}</div>
          <div class="stat-label">Новых вопросов ещё не пройдено</div>
        </div>
        <div class="stat-tile">
          <div class="stat-value">${summary.masteredConcepts} / ${summary.totalConcepts}</div>
          <div class="stat-label">Освоено тем (концептов)</div>
        </div>
        <div class="stat-tile">
          <div class="stat-value">${lectureSummary.masteredConcepts} / ${lectureSummary.totalConcepts}</div>
          <div class="stat-label">Темы строго по конспекту</div>
        </div>
        <div class="stat-tile">
          <div class="stat-value">${state.sessionCount}</div>
          <div class="stat-label">Пройдено сессий</div>
        </div>
      </div>
    </section>

    <div class="section-header">
      <h2 class="section-title">Быстрый старт</h2>
      <span class="section-hint">Каждый новый запуск автоматически даёт свежий набор формулировок</span>
    </div>

    <section class="presets-grid">
      <button class="preset-card is-featured" id="preset-standard" type="button">
        <div class="preset-top">
          <span class="preset-icon">🎯</span>
          <span class="preset-badge">15–20 мин · Рекомендуем</span>
        </div>
        <div class="preset-title">Основная тренировка (20 вопросов)</div>
        <div class="preset-desc">Конспект + отечественные и зарубежные классики, умный анти-повтор, 2 раунда сопоставления и объяснения сразу.</div>
      </button>

      <button class="preset-card" id="preset-lecture-only" type="button">
        <div class="preset-top">
          <span class="preset-icon">📘</span>
          <span class="preset-badge">15 мин · Конспект</span>
        </div>
        <div class="preset-title">Только по конспекту лекций (20)</div>
        <div class="preset-desc">Прицельно все 27 страниц конспекта О. В. Гавриченко — от 1879 года и методов до 6 школ и гуманистической психологии.</div>
      </button>

      <button class="preset-card is-amber" id="preset-accents" type="button">
        <div class="preset-top">
          <span class="preset-icon">⭐</span>
          <span class="preset-badge">${accentCount} вопросов</span>
        </div>
        <div class="preset-title">Ловушки и акценты преподавателя</div>
        <div class="preset-desc">Блиц-вопросы с лекций, ударение «безóбразность», интроспекция, отчуждение, разграничение школ и дат.</div>
      </button>

      <button class="preset-card" id="preset-blitz" type="button">
        <div class="preset-top">
          <span class="preset-icon">⚡</span>
          <span class="preset-badge">5–7 мин</span>
        </div>
        <div class="preset-title">Быстрый блиц (10 вопросов)</div>
        <div class="preset-desc">Короткая разминка в дороге или перед парой: свежие вопросы и моментальный разбор.</div>
      </button>

      <button class="preset-card" id="preset-exam" type="button">
        <div class="preset-top">
          <span class="preset-icon">🎓</span>
          <span class="preset-badge">~25 мин · Экзамен</span>
        </div>
        <div class="preset-title">Пробный зачёт (35 вопросов)</div>
        <div class="preset-desc">Режим без немедленных подсказок с таймером и подробным разбором всех ответов и ошибок в финале.</div>
      </button>

      <button class="preset-card ${weakList.length > 0 ? 'is-danger' : ''}" id="preset-weak-or-match" type="button">
        <div class="preset-top">
          <span class="preset-icon">${weakList.length > 0 ? '🔁' : '🧩'}</span>
          <span class="preset-badge">${weakList.length > 0 ? `Сложных тем: ${weakList.length}` : 'Бесконечные пары'}</span>
        </div>
        <div class="preset-title">${weakList.length > 0 ? 'Работа над ошибками (по-новому)' : '«Кто автор?» — сопоставление'}</div>
        <div class="preset-desc">
          ${weakList.length > 0
            ? 'Возвращает темы, где были ошибки, но подбирает к ним ДРУГИЕ формулировки вопросов из базы.'
            : '5 динамических раундов (по 4 пары из базы 63 фактов): учёные, труды, эксперименты и ключевые понятия.'}
        </div>
      </button>
    </section>

    <div class="section-header">
      <h2 class="section-title">Настроить свою тренировку</h2>
      <span class="section-hint">Выберите охват, модули, длину и режим</span>
    </div>

    <section class="builder-card">
      <div class="builder-controls">
        <div class="control-group">
          <label class="group-label">Охват материала</label>
          <div class="segmented" id="scope-seg">
            <button type="button" data-scope="all" class="${uiState.builderScope === 'all' ? 'is-active' : ''}">Всё (${ALL_QUESTIONS.length})</button>
            <button type="button" data-scope="lecture" class="${uiState.builderScope === 'lecture' ? 'is-active' : ''}">Конспект</button>
            <button type="button" data-scope="extra" class="${uiState.builderScope === 'extra' ? 'is-active' : ''}">Доп. блок</button>
          </div>
        </div>

        <div class="control-group">
          <label class="group-label">Длина сессии</label>
          <div class="segmented" id="count-seg">
            ${[10, 15, 20, 30, 45].map(n => `
              <button type="button" data-count="${n}" class="${uiState.builderCount === n ? 'is-active' : ''}">${n}</button>
            `).join('')}
          </div>
        </div>

        <div class="control-group">
          <label class="group-label">Режим проверки</label>
          <div class="segmented" id="mode-seg">
            <button type="button" data-mode="study" class="${uiState.builderMode === 'study' ? 'is-active' : ''}">Обучение</button>
            <button type="button" data-mode="exam" class="${uiState.builderMode === 'exam' ? 'is-active' : ''}">Экзамен</button>
          </div>
        </div>
      </div>

      <div class="modules-toolbar">
        <label class="group-label" style="margin:0;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--text-muted);">
          Темы (модули): выбрано ${uiState.builderModules.length} из ${MODULES.length}
        </label>
        <div class="mini-actions">
          <button class="link-btn" id="mod-select-all" type="button">Выбрать все</button>
          <button class="link-btn" id="mod-select-lecture" type="button">Только конспект (1–7)</button>
          <button class="link-btn" id="mod-select-extra" type="button">Только доп. (8–9)</button>
          <button class="link-btn" id="mod-run-match" type="button">🧩 Только «Кто автор?»</button>
        </div>
      </div>

      <div class="modules-grid">
        ${MODULES.map(m => {
          const selected = uiState.builderModules.includes(m.id);
          const mp = getModuleProgress(state, m.id);
          return `
            <button class="module-chip ${selected ? 'is-selected' : ''}" data-mod-toggle="${m.id}" type="button">
              <div class="module-chip-top">
                <span class="mod-tag ${m.section === 'extra' ? 'is-extra' : ''}">${esc(m.short)}</span>
                <span class="mod-check">✓</span>
              </div>
              <div class="mod-title">${esc(m.title)}</div>
              <div class="mod-meta">
                <span>${mp.totalQuestions} вопр.</span>
                <span>Освоено ${mp.percent}%</span>
              </div>
              <div class="mini-bar"><div class="mini-bar-fill" style="width:${mp.percent}%"></div></div>
            </button>
          `;
        }).join('')}
      </div>

      <div class="builder-footer">
        <label class="toggle-check">
          <input type="checkbox" id="builder-include-match" ${uiState.builderIncludeMatch ? 'checked' : ''}>
          <span>Добавлять раунды сопоставления «Учёный ↔ вклад»</span>
        </label>
        <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
          <span class="section-hint">В подборке: ${builderPool.length} вопр. (новых: ${builderUnseen})</span>
          <button class="btn btn-primary" id="builder-start" type="button" ${builderPool.length === 0 ? 'disabled' : ''}>
            Начать сессию (${Math.min(uiState.builderCount, builderPool.length + (uiState.builderIncludeMatch ? 3 : 0))}) →
          </button>
        </div>
      </div>
    </section>
  `;

  // Пресеты
  root.querySelector('#preset-standard').addEventListener('click', () => {
    startSession({ scope: 'all', count: 20, mode: 'study', includeMatch: true, title: 'Основная тренировка (20)' });
  });
  root.querySelector('#preset-lecture-only').addEventListener('click', () => {
    startSession({ scope: 'lecture', count: 20, mode: 'study', includeMatch: true, title: 'Только конспект лекций (20)' });
  });
  root.querySelector('#preset-accents').addEventListener('click', () => {
    startSession({ scope: 'all', count: 20, mode: 'study', includeMatch: false, onlyAccent: true, title: 'Ловушки и акценты О. В. Гавриченко' });
  });
  root.querySelector('#preset-blitz').addEventListener('click', () => {
    startSession({ scope: 'all', count: 10, mode: 'study', includeMatch: false, title: 'Быстрый блиц (10)' });
  });
  root.querySelector('#preset-exam').addEventListener('click', () => {
    startSession({ scope: 'all', count: 35, mode: 'exam', includeMatch: true, title: 'Пробный зачёт (35)' });
  });
  root.querySelector('#preset-weak-or-match').addEventListener('click', () => {
    if (weakList.length > 0) {
      startSession({
        scope: 'all',
        count: Math.min(20, Math.max(8, weakList.length)),
        mode: 'study',
        includeMatch: false,
        onlyWeak: true,
        title: 'Работа над ошибками (новые формулировки)'
      });
    } else {
      startSession({ scope: 'all', count: 5, mode: 'study', onlyMatch: true, title: '«Кто автор?» — сопоставление' });
    }
  });

  // Конструктор
  root.querySelectorAll('#scope-seg button').forEach(btn => {
    btn.addEventListener('click', () => {
      uiState.builderScope = btn.dataset.scope;
      if (uiState.builderScope === 'lecture') {
        uiState.builderModules = MODULES.filter(m => m.section === 'lecture').map(m => m.id);
      } else if (uiState.builderScope === 'extra') {
        uiState.builderModules = MODULES.filter(m => m.section === 'extra').map(m => m.id);
      } else {
        uiState.builderModules = MODULES.map(m => m.id);
      }
      render();
    });
  });

  root.querySelectorAll('#count-seg button').forEach(btn => {
    btn.addEventListener('click', () => {
      uiState.builderCount = Number(btn.dataset.count);
      render();
    });
  });

  root.querySelectorAll('#mode-seg button').forEach(btn => {
    btn.addEventListener('click', () => {
      uiState.builderMode = btn.dataset.mode;
      render();
    });
  });

  root.querySelectorAll('[data-mod-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.modToggle;
      if (uiState.builderModules.includes(id)) {
        uiState.builderModules = uiState.builderModules.filter(x => x !== id);
      } else {
        uiState.builderModules.push(id);
      }
      render();
    });
  });

  root.querySelector('#mod-select-all').addEventListener('click', () => {
    uiState.builderScope = 'all';
    uiState.builderModules = MODULES.map(m => m.id);
    render();
  });
  root.querySelector('#mod-select-lecture').addEventListener('click', () => {
    uiState.builderScope = 'lecture';
    uiState.builderModules = MODULES.filter(m => m.section === 'lecture').map(m => m.id);
    render();
  });
  root.querySelector('#mod-select-extra').addEventListener('click', () => {
    uiState.builderScope = 'extra';
    uiState.builderModules = MODULES.filter(m => m.section === 'extra').map(m => m.id);
    render();
  });
  root.querySelector('#mod-run-match').addEventListener('click', () => {
    startSession({
      scope: uiState.builderScope,
      moduleIds: uiState.builderModules,
      count: 5,
      mode: 'study',
      onlyMatch: true,
      title: '«Кто автор?» — сопоставление'
    });
  });

  root.querySelector('#builder-include-match').addEventListener('change', (e) => {
    uiState.builderIncludeMatch = e.target.checked;
    render();
  });

  root.querySelector('#builder-start').addEventListener('click', () => {
    startSession({
      scope: uiState.builderScope,
      moduleIds: [...uiState.builderModules],
      count: uiState.builderCount,
      mode: uiState.builderMode,
      includeMatch: uiState.builderIncludeMatch,
      title: `Своя тренировка (${uiState.builderCount})`
    });
  });
}

/* ============================================================================
   РЕНДЕР АКТИВНОГО ВОПРОСА
============================================================================ */
function renderQuizSession() {
  const idx = activeSession.currentIndex;
  const total = activeSession.questions.length;
  const q = activeSession.questions[idx];
  const answered = activeSession.answers[idx];
  const isExam = activeSession.mode === 'exam';
  const showFeedback = Boolean(answered && !isExam);
  const mod = getModuleMeta(q.moduleId);
  const isBookmarked = state.bookmarks.includes(q.id);
  const pct = Math.round(((idx + (answered ? 1 : 0)) / total) * 100);

  let bodyHtml = '';
  let canSubmit = false;

  if (q.type === 'single') {
    canSubmit = draftAnswer.selected !== null;
    bodyHtml = `
      <div class="options-list">
        ${q.shuffledOptions.map((opt, i) => {
          let cls = 'option-btn';
          if (showFeedback) {
            if (opt.isCorrect) cls += ' is-correct';
            else if (answered.selected === i) cls += ' is-wrong';
          } else if (draftAnswer.selected === i) {
            cls += ' is-selected';
          }
          return `
            <button class="${cls}" data-single-opt="${i}" type="button" ${showFeedback ? 'disabled' : ''}>
              <span class="option-key">${i + 1}</span>
              <span>${esc(opt.text)}</span>
            </button>
          `;
        }).join('')}
      </div>
    `;
  } else if (q.type === 'multi') {
    canSubmit = draftAnswer.selected.size > 0;
    bodyHtml = `
      <p class="question-subhint">Выберите все верные варианты (обычно 2–4), затем нажмите «Проверить».</p>
      <div class="options-list">
        ${q.shuffledOptions.map((opt, i) => {
          let cls = 'option-btn';
          const picked = showFeedback ? answered.selected.includes(i) : draftAnswer.selected.has(i);
          if (showFeedback) {
            if (opt.isCorrect && picked) cls += ' is-correct';
            else if (!opt.isCorrect && picked) cls += ' is-wrong';
            else if (opt.isCorrect && !picked) cls += ' is-missed';
          } else if (picked) {
            cls += ' is-selected';
          }
          return `
            <button class="${cls}" data-multi-opt="${i}" type="button" ${showFeedback ? 'disabled' : ''}>
              <span class="option-key">${picked ? '✓' : i + 1}</span>
              <span>${esc(opt.text)}</span>
            </button>
          `;
        }).join('')}
      </div>
    `;
  } else if (q.type === 'tf') {
    canSubmit = draftAnswer.selected !== null;
    const renderTfBtn = (val, label) => {
      let cls = 'option-btn tf-btn';
      if (showFeedback) {
        if (q.answerBool === val) cls += ' is-correct';
        else if (answered.selected === val) cls += ' is-wrong';
      } else if (draftAnswer.selected === val) {
        cls += ' is-selected';
      }
      return `<button class="${cls}" data-tf-val="${val}" type="button" ${showFeedback ? 'disabled' : ''}>${label}</button>`;
    };
    bodyHtml = `
      <div class="tf-grid">
        ${renderTfBtn(true, '✓ Верно')}
        ${renderTfBtn(false, '✕ Неверно')}
      </div>
    `;
  } else if (q.type === 'order') {
    const chosen = showFeedback ? answered.chosen : draftAnswer.chosen;
    const remaining = q.shuffledItems
      .map((item, i) => ({ item, i }))
      .filter(x => !chosen.includes(x.i));
    canSubmit = chosen.length === q.shuffledItems.length;

    bodyHtml = `
      <p class="question-subhint">Нажимайте на пункты ниже по порядку (от 1-го к последнему). Клик по выбранному пункту вернёт его назад.</p>
      <div class="order-section">
        <div>
          <div class="order-zone-label">Ваш порядок (${chosen.length} / ${q.shuffledItems.length})</div>
          <div class="order-slots">
            ${chosen.length === 0 ? `<div style="font-size:13px;color:var(--text-muted);padding:8px 6px;">Нажмите на первый этап из списка ниже…</div>` : ''}
            ${chosen.map((itemIdx, pos) => {
              const item = q.shuffledItems[itemIdx];
              let cls = 'order-item';
              if (showFeedback) {
                cls += ' is-locked ' + (item.correctIndex === pos ? 'is-correct' : 'is-wrong');
              }
              return `
                <div class="${cls}" data-order-remove="${pos}">
                  <span class="order-num">${pos + 1}</span>
                  <span style="flex:1;">${esc(item.text)}</span>
                  ${!showFeedback ? `
                    <span class="order-arrows">
                      ${pos > 0 ? `<button class="order-arrow-btn" data-order-move="${pos}:-1" type="button" title="Выше">↑</button>` : ''}
                      ${pos < chosen.length - 1 ? `<button class="order-arrow-btn" data-order-move="${pos}:1" type="button" title="Ниже">↓</button>` : ''}
                    </span>
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>
        </div>

        ${remaining.length > 0 ? `
          <div>
            <div class="order-zone-label">Доступные этапы</div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${remaining.map(({ item, i }) => `
                <button class="order-item order-pool-item" data-order-add="${i}" type="button" style="width:100%;text-align:left;" ${showFeedback ? 'disabled' : ''}>
                  <span class="order-num">+</span>
                  <span>${esc(item.text)}</span>
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `;
  } else if (q.type === 'match') {
    const links = showFeedback ? answered.links : draftAnswer.links;
    const leftIds = q.leftItems.map(x => x.id);
    const linkedLeftOrder = leftIds.filter(id => links[id]);
    const colorIdxByLeft = {};
    linkedLeftOrder.forEach((lid, ci) => { colorIdxByLeft[lid] = ci; });

    const rightToLeft = {};
    Object.entries(links).forEach(([lid, rid]) => { rightToLeft[rid] = lid; });

    canSubmit = Object.keys(links).length === q.pairs.length;

    bodyHtml = `
      <p class="question-subhint">Выберите элемент слева, затем подходящую пару справа. Повторный клик по связанной паре снимает связь.</p>
      <div class="match-grid">
        <div class="match-col">
          ${q.leftItems.map(item => {
            const linkedRight = links[item.id];
            const ci = colorIdxByLeft[item.id];
            let cls = 'match-card';
            if (showFeedback) {
              cls += linkedRight === item.id ? ' is-correct' : ' is-wrong';
            } else {
              if (draftAnswer.activeLeft === item.id) cls += ' is-active';
              if (ci !== undefined) cls += ` match-pair-${ci}`;
            }
            const tag = ci !== undefined ? PAIR_LETTERS[ci] : '·';
            return `
              <button class="${cls}" data-match-left="${esc(item.id)}" type="button" ${showFeedback ? 'disabled' : ''}>
                <span class="match-tag">${tag}</span>
                <span>${esc(item.text)}</span>
              </button>
            `;
          }).join('')}
        </div>

        <div class="match-col">
          ${q.rightItems.map(item => {
            const linkedLeft = rightToLeft[item.id];
            const ci = linkedLeft !== undefined ? colorIdxByLeft[linkedLeft] : undefined;
            let cls = 'match-card';
            if (showFeedback) {
              cls += linkedLeft === item.id ? ' is-correct' : ' is-wrong';
            } else if (ci !== undefined) {
              cls += ` match-pair-${ci}`;
            }
            const tag = ci !== undefined ? PAIR_LETTERS[ci] : '·';
            return `
              <button class="${cls}" data-match-right="${esc(item.id)}" type="button" ${showFeedback ? 'disabled' : ''}>
                <span class="match-tag">${tag}</span>
                <span>${esc(item.text)}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  let explanationHtml = '';
  if (showFeedback) {
    let extraCorrectList = '';
    if (q.type === 'order' && !answered.isCorrect) {
      extraCorrectList = `
        <div style="margin-top:10px;font-size:13px;font-weight:700;">Правильный порядок:</div>
        <ol class="correct-order-list">
          ${q.items.map(it => `<li>${esc(it)}</li>`).join('')}
        </ol>
      `;
    }
    if (q.type === 'match' && !answered.isCorrect) {
      extraCorrectList = `
        <div style="margin-top:10px;font-size:13px;font-weight:700;">Правильные пары (${answered.correctPairs} из ${q.pairs.length}):</div>
        <ul class="correct-order-list">
          ${q.pairs.map(p => `<li><strong>${esc(p.left)}</strong> — ${esc(p.right)}</li>`).join('')}
        </ul>
      `;
    }

    explanationHtml = `
      <div class="explanation-box ${answered.isCorrect ? 'is-correct' : 'is-wrong'}">
        <div class="explanation-title">
          <span>${answered.isCorrect ? '✓ Верно!' : '✕ Есть ошибка — разберём суть'}</span>
          <span class="explanation-source">${esc(q.sourceRef)}</span>
        </div>
        <p class="explanation-text">${esc(q.explanation)}</p>
        ${extraCorrectList}
      </div>
    `;
  }

  const nextLabel = idx + 1 < total ? 'Следующий вопрос →' : 'Посмотреть итоги →';

  root.innerHTML = `
    <div class="quiz-wrap">
      <div class="quiz-header">
        <button class="link-btn" id="quiz-exit" type="button">← Завершить и выйти</button>
        <div class="quiz-progress-meta">
          <span>${esc(activeSession.title)}</span>
          <span>·</span>
          <span>${idx + 1} / ${total}</span>
          <span class="quiz-timer" id="quiz-timer-val">${formatClock(activeSession.elapsedSec)}</span>
        </div>
      </div>

      <div class="progress-track">
        <div class="progress-fill" style="width:${pct}%"></div>
      </div>

      <article class="question-card">
        <div class="question-meta">
          <div class="badges-row">
            <span class="badge ${q.source === 'extra' ? 'badge-extra' : ''}">${esc(mod.short)}</span>
            <span class="badge">${esc(TYPE_LABELS[q.type])}</span>
            ${q.angle && ANGLE_LABELS[q.angle] ? `<span class="badge">${esc(ANGLE_LABELS[q.angle])}</span>` : ''}
            ${q.accent ? '<span class="badge badge-accent">⭐ Акцент О. В. Гавриченко</span>' : ''}
            ${q.freshnessTag ? `<span class="badge badge-fresh">${esc(q.freshnessTag)}</span>` : ''}
          </div>
          ${q.type !== 'match' ? `
            <button class="bookmark-btn ${isBookmarked ? 'is-saved' : ''}" id="quiz-bookmark" type="button">
              ${isBookmarked ? '★ В закладках' : '☆ В закладки'}
            </button>
          ` : ''}
        </div>

        <h2 class="question-prompt">${esc(q.prompt)}</h2>
        ${bodyHtml}
        ${explanationHtml}

        <div class="quiz-footer">
          <span class="kbd-hint">
            ${q.type === 'single' ? 'Клавиши <kbd>1–4</kbd> — выбор · ' : ''}<kbd>Enter</kbd> — ${showFeedback ? 'далее' : 'подтвердить'}
          </span>
          <div style="display:flex;gap:10px;margin-left:auto;">
            ${isExam && idx > 0 ? '<button class="btn btn-secondary" id="quiz-prev-exam" type="button">← Назад</button>' : ''}
            ${!showFeedback ? `
              <button class="btn btn-primary" id="quiz-submit" type="button" ${canSubmit ? '' : 'disabled'}>
                ${isExam ? nextLabel : 'Проверить ответ'}
              </button>
            ` : `
              <button class="btn btn-primary" id="quiz-next" type="button">${nextLabel}</button>
            `}
          </div>
        </div>
      </article>
    </div>
  `;

  // События
  root.querySelector('#quiz-exit').addEventListener('click', () => {
    const answeredCount = activeSession.answers.filter(Boolean).length;
    if (answeredCount === 0 || confirm('Выйти из текущей сессии? Уже данные ответы в обучающем режиме сохранены.')) {
      stopTimer();
      activeSession = null;
      render();
    }
  });

  root.querySelector('#quiz-bookmark')?.addEventListener('click', () => {
    const saved = toggleBookmark(state, q.id);
    showToast(saved ? 'Добавлено в закладки' : 'Убрано из закладок');
    render();
  });

  if (!showFeedback) {
    // Single
    root.querySelectorAll('[data-single-opt]').forEach(btn => {
      btn.addEventListener('click', () => {
        draftAnswer.selected = Number(btn.dataset.singleOpt);
        if (!isExam) {
          submitCurrentAnswer();
        } else {
          render();
        }
      });
    });

    // Multi
    root.querySelectorAll('[data-multi-opt]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.multiOpt);
        if (draftAnswer.selected.has(i)) draftAnswer.selected.delete(i);
        else draftAnswer.selected.add(i);
        render();
      });
    });

    // True / False
    root.querySelectorAll('[data-tf-val]').forEach(btn => {
      btn.addEventListener('click', () => {
        draftAnswer.selected = btn.dataset.tfVal === 'true';
        if (!isExam) {
          submitCurrentAnswer();
        } else {
          render();
        }
      });
    });

    // Order
    root.querySelectorAll('[data-order-add]').forEach(btn => {
      btn.addEventListener('click', () => {
        draftAnswer.chosen.push(Number(btn.dataset.orderAdd));
        render();
      });
    });
    root.querySelectorAll('[data-order-remove]').forEach(el => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('.order-arrow-btn')) return;
        const pos = Number(el.dataset.orderRemove);
        draftAnswer.chosen.splice(pos, 1);
        render();
      });
    });
    root.querySelectorAll('[data-order-move]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const [posStr, deltaStr] = btn.dataset.orderMove.split(':');
        const pos = Number(posStr);
        const nextPos = pos + Number(deltaStr);
        if (nextPos >= 0 && nextPos < draftAnswer.chosen.length) {
          [draftAnswer.chosen[pos], draftAnswer.chosen[nextPos]] = [draftAnswer.chosen[nextPos], draftAnswer.chosen[pos]];
          render();
        }
      });
    });

    // Match
    root.querySelectorAll('[data-match-left]').forEach(btn => {
      btn.addEventListener('click', () => {
        const lid = btn.dataset.matchLeft;
        if (draftAnswer.links[lid] && draftAnswer.activeLeft !== lid) {
          delete draftAnswer.links[lid];
          draftAnswer.activeLeft = lid;
        } else if (draftAnswer.activeLeft === lid) {
          draftAnswer.activeLeft = null;
        } else {
          draftAnswer.activeLeft = lid;
        }
        render();
      });
    });

    root.querySelectorAll('[data-match-right]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rid = btn.dataset.matchRight;
        if (draftAnswer.activeLeft) {
          // Убираем старую связь с этим правым элементом, если была
          for (const [k, v] of Object.entries(draftAnswer.links)) {
            if (v === rid) delete draftAnswer.links[k];
          }
          draftAnswer.links[draftAnswer.activeLeft] = rid;
          draftAnswer.activeLeft = null;
          render();
        } else {
          // Если активного слева нет, снимаем связь с этого правого элемента
          for (const [k, v] of Object.entries(draftAnswer.links)) {
            if (v === rid) delete draftAnswer.links[k];
          }
          render();
        }
      });
    });
  }

  root.querySelector('#quiz-submit')?.addEventListener('click', () => {
    if (isExam) {
      activeSession.answers[idx] = evaluateDraft(q, draftAnswer);
      goToNextQuestion();
    } else {
      submitCurrentAnswer();
    }
  });

  root.querySelector('#quiz-prev-exam')?.addEventListener('click', () => {
    if (idx > 0) {
      activeSession.currentIndex = idx - 1;
      const prevAns = activeSession.answers[idx - 1];
      const prevQ = activeSession.questions[idx - 1];
      draftAnswer = initDraftForQuestion(prevQ);
      if (prevAns) {
        if (prevQ.type === 'single' || prevQ.type === 'tf') draftAnswer.selected = prevAns.selected;
        if (prevQ.type === 'multi') draftAnswer.selected = new Set(prevAns.selected);
        if (prevQ.type === 'order') draftAnswer.chosen = [...prevAns.chosen];
        if (prevQ.type === 'match') draftAnswer.links = { ...prevAns.links };
      }
      render();
    }
  });

  root.querySelector('#quiz-next')?.addEventListener('click', goToNextQuestion);
}

/* ============================================================================
   РЕНДЕР ИТОГОВ СЕССИИ
============================================================================ */
function renderSummaryView() {
  const qs = activeSession.questions;
  const ans = activeSession.answers;
  const total = qs.length;
  const correct = ans.filter(a => a?.isCorrect).length;
  const wrongCount = total - correct;
  const percent = total ? Math.round((correct / total) * 100) : 0;

  const wrongConcepts = [
    ...new Set(
      qs
        .filter((q, i) => !ans[i]?.isCorrect && q.type !== 'match')
        .map(q => q.conceptId)
    )
  ];

  const radius = 48;
  const circ = 2 * Math.PI * radius;
  const offset = circ * (1 - percent / 100);

  let verdict = 'Отличная работа!';
  if (percent >= 90) verdict = 'Блестящий результат — зачёт почти в кармане!';
  else if (percent >= 75) verdict = 'Уверенный уровень — осталось дошлифовать тонкости.';
  else if (percent >= 55) verdict = 'Хорошая тренировка! Пройдите ошибки в новых формулировках.';
  else verdict = 'Отличная разведка — теперь вы точно знаете, на что опереться.';

  const filteredItems = qs
    .map((q, i) => ({ q, a: ans[i], i }))
    .filter(({ q, a }) => {
      if (uiState.summaryFilter === 'wrong') return !a?.isCorrect;
      if (uiState.summaryFilter === 'bookmarked') return state.bookmarks.includes(q.id);
      return true;
    });

  const formatCorrectSummary = (q) => {
    if (q.type === 'single') return q.shuffledOptions.find(o => o.isCorrect)?.text || '';
    if (q.type === 'multi') return q.shuffledOptions.filter(o => o.isCorrect).map(o => o.text).join(' · ');
    if (q.type === 'tf') return q.answerBool ? 'Верно' : 'Неверно';
    if (q.type === 'order') return q.items.map((it, n) => `${n + 1}) ${it}`).join(' → ');
    if (q.type === 'match') return q.pairs.map(p => `${p.left} — ${p.right}`).join('; ');
    return '';
  };

  root.innerHTML = `
    <div class="quiz-wrap" style="max-width:860px;">
      <section class="summary-hero">
        <div class="score-ring">
          <svg width="116" height="116" viewBox="0 0 116 116">
            <circle cx="58" cy="58" r="${radius}" fill="none" stroke="var(--border)" stroke-width="10"/>
            <circle cx="58" cy="58" r="${radius}" fill="none" stroke="${percent >= 70 ? 'var(--accent)' : 'var(--amber)'}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"/>
          </svg>
          <div class="score-ring-value">
            ${percent}%
            <span>${correct} / ${total}</span>
          </div>
        </div>

        <div class="summary-info">
          <h2>${verdict}</h2>
          <div class="summary-meta-row">
            <span>Сессия: <strong>${esc(activeSession.title)}</strong></span>
            <span>Время: <strong>${formatClock(activeSession.elapsedSec)}</strong></span>
            <span>Ошибок: <strong>${wrongCount}</strong></span>
          </div>
          <div class="summary-actions">
            <button class="btn btn-primary" id="sum-again-fresh" type="button">🔄 Пройти ещё раз (новые формулировки)</button>
            ${wrongConcepts.length > 0 ? `
              <button class="btn btn-soft" id="sum-retry-wrong" type="button">🔁 Отработать ${wrongConcepts.length} ошибки по-новому</button>
            ` : ''}
            <button class="btn btn-secondary" id="sum-home" type="button">На главную</button>
          </div>
        </div>
      </section>

      <div class="section-header">
        <h3 class="section-title">Разбор всех вопросов</h3>
        <div class="mini-actions">
          <button class="link-btn ${uiState.summaryFilter === 'all' ? 'is-active' : ''}" data-sf="all" type="button">Все (${total})</button>
          <button class="link-btn ${uiState.summaryFilter === 'wrong' ? 'is-active' : ''}" data-sf="wrong" type="button">Только ошибки (${wrongCount})</button>
        </div>
      </div>

      <div class="review-list">
        ${filteredItems.map(({ q, a, i }) => `
          <article class="review-item ${a?.isCorrect ? '' : 'is-wrong'}">
            <div style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;">
              <div class="badges-row">
                <span class="badge">${i + 1}. ${a?.isCorrect ? '✓ Верно' : '✕ Ошибка'}</span>
                <span class="badge">${esc(q.sourceRef)}</span>
                ${q.accent ? '<span class="badge badge-accent">⭐ Акцент преподавателя</span>' : ''}
              </div>
              ${q.type !== 'match' ? `
                <button class="link-btn" data-sum-bm="${esc(q.id)}" type="button">
                  ${state.bookmarks.includes(q.id) ? '★ В закладках' : '☆ В закладки'}
                </button>
              ` : ''}
            </div>
            <div class="review-q">${esc(q.prompt)}</div>
            <div class="review-answers">
              <div style="color:var(--accent);"><strong>Правильный ответ:</strong> ${esc(formatCorrectSummary(q))}</div>
            </div>
            <p class="explanation-text">${esc(q.explanation)}</p>
          </article>
        `).join('')}
        ${filteredItems.length === 0 ? '<p class="section-hint">В этом фильтре вопросов нет — все ответы верные! 🎉</p>' : ''}
      </div>
    </div>
  `;

  root.querySelector('#sum-again-fresh').addEventListener('click', () => {
    startSession({ ...activeSession.config });
  });

  root.querySelector('#sum-retry-wrong')?.addEventListener('click', () => {
    startSession({
      scope: 'all',
      count: Math.max(wrongConcepts.length, 6),
      mode: 'study',
      includeMatch: false,
      focusConceptIds: wrongConcepts,
      title: 'Разбор ошибок в новых формулировках'
    });
  });

  root.querySelector('#sum-home').addEventListener('click', () => {
    activeSession = null;
    render();
  });

  root.querySelectorAll('[data-sf]').forEach(btn => {
    btn.addEventListener('click', () => {
      uiState.summaryFilter = btn.dataset.sf;
      render();
    });
  });

  root.querySelectorAll('[data-sum-bm]').forEach(btn => {
    btn.addEventListener('click', () => {
      toggleBookmark(state, btn.dataset.sumBm);
      render();
    });
  });
}

/* ============================================================================
   ГЛАВНЫЙ РЕНДЕР И ИНИЦИАЛИЗАЦИЯ
============================================================================ */
function render() {
  updateHeaderStats();

  if (activeTab === 'trainer') {
    if (activeSession) {
      if (activeSession.finished) renderSummaryView();
      else renderQuizSession();
    } else {
      renderHomeView();
    }
  } else if (activeTab === 'study') {
    renderStudyView(root, uiState, render);
  } else if (activeTab === 'cards') {
    renderCardsView(root, state, uiState, render, showToast);
  } else if (activeTab === 'progress') {
    renderProgressView(root, state, {
      startSession,
      onStateReset: (newState) => { state = newState; render(); },
      onRerender: render,
      showToast
    });
  }
}

// Навигация в шапке
document.querySelectorAll('.nav-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    if (activeSession && !activeSession.finished && target !== 'trainer') {
      if (!confirm('Прервать текущую сессию и перейти в другой раздел?')) return;
      stopTimer();
      activeSession = null;
    }
    activeTab = target;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
});

document.getElementById('brand-home').addEventListener('click', () => {
  if (activeSession && !activeSession.finished) {
    if (!confirm('Вернуться на главную и завершить текущую сессию?')) return;
    stopTimer();
    activeSession = null;
  } else {
    activeSession = null;
  }
  activeTab = 'trainer';
  render();
});

document.getElementById('theme-toggle').addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const next = cur === 'dark' ? 'light' : 'dark';
  state.theme = next;
  saveState(state);
  applyTheme(next);
});

// Горячие клавиши
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

  if (activeTab === 'cards') {
    if (e.code === 'Space') {
      e.preventDefault();
      uiState.cardFlipped = !uiState.cardFlipped;
      render();
    } else if (e.code === 'ArrowRight') {
      document.getElementById('card-next')?.click();
    } else if (e.code === 'ArrowLeft') {
      document.getElementById('card-prev')?.click();
    }
    return;
  }

  if (activeTab === 'trainer' && activeSession && !activeSession.finished) {
    const q = activeSession.questions[activeSession.currentIndex];
    const answered = activeSession.answers[activeSession.currentIndex];
    const showFeedback = Boolean(answered && activeSession.mode !== 'exam');

    if (e.code === 'Enter') {
      if (showFeedback) {
        e.preventDefault();
        goToNextQuestion();
      } else {
        const subBtn = document.getElementById('quiz-submit');
        if (subBtn && !subBtn.disabled) {
          e.preventDefault();
          subBtn.click();
        }
      }
      return;
    }

    if (!showFeedback && q.type === 'single' && ['1', '2', '3', '4', '5'].includes(e.key)) {
      const idx = Number(e.key) - 1;
      if (idx < q.shuffledOptions.length) {
        const optBtn = document.querySelector(`[data-single-opt="${idx}"]`);
        optBtn?.click();
      }
    }
  }
});

applyTheme(state.theme);
render();
