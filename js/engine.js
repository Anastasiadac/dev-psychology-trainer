// Умный движок тренажёра: сохранение прогресса, анти-повтор, подбор альтернативных формулировок,
// динамическая генерация раундов сопоставления и перемешивание вариантов ответа.

import { ALL_QUESTIONS, MODULES, MATCH_POOLS } from './data/index.js';

const STORAGE_KEY = 'dev_psych_trainer_v1';

export function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function defaultState() {
  return {
    sessionCount: 0,
    totalAnswered: 0,
    totalCorrect: 0,
    // questionId -> { seenCount, correctCount, wrongCount, lastSession, lastCorrect }
    questionStats: {},
    // conceptId -> { seenCount, correctCount, wrongCount, streak, lastSession, seenIds: [] }
    conceptStats: {},
    // matchPairId -> { seenCount, correctCount }
    matchStats: {},
    bookmarks: [],
    knownCards: [],
    history: [],
    theme: null
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return {
      ...defaultState(),
      ...parsed,
      questionStats: parsed.questionStats || {},
      conceptStats: parsed.conceptStats || {},
      matchStats: parsed.matchStats || {},
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      knownCards: Array.isArray(parsed.knownCards) ? parsed.knownCards : [],
      history: Array.isArray(parsed.history) ? parsed.history : []
    };
  } catch {
    return defaultState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function getAllConcepts(questions = ALL_QUESTIONS) {
  const set = new Set();
  for (const q of questions) set.add(q.conceptId);
  return set;
}

export function getMasterySummary(state, questions = ALL_QUESTIONS) {
  const concepts = getAllConcepts(questions);
  let mastered = 0;
  let weak = 0;
  let unseenQuestions = 0;

  for (const q of questions) {
    if (!state.questionStats[q.id] || state.questionStats[q.id].seenCount === 0) {
      unseenQuestions++;
    }
  }

  for (const cid of concepts) {
    const cs = state.conceptStats[cid];
    if (!cs) continue;
    if (cs.streak >= 1 && cs.correctCount >= cs.wrongCount) {
      mastered++;
    } else if (cs.wrongCount > 0 && cs.streak === 0) {
      weak++;
    }
  }

  return {
    totalConcepts: concepts.size,
    masteredConcepts: mastered,
    weakConcepts: weak,
    totalQuestions: questions.length,
    seenQuestions: questions.length - unseenQuestions,
    unseenQuestions
  };
}

export function getModuleProgress(state, moduleId) {
  const qs = ALL_QUESTIONS.filter(q => q.moduleId === moduleId);
  const concepts = getAllConcepts(qs);
  let mastered = 0;
  let seen = 0;
  for (const cid of concepts) {
    const cs = state.conceptStats[cid];
    if (cs && cs.seenCount > 0) seen++;
    if (cs && cs.streak >= 1 && cs.correctCount >= cs.wrongCount) mastered++;
  }
  return {
    totalQuestions: qs.length,
    totalConcepts: concepts.size,
    seenConcepts: seen,
    masteredConcepts: mastered,
    percent: concepts.size ? Math.round((mastered / concepts.size) * 100) : 0
  };
}

export function getWeakConcepts(state) {
  const list = [];
  for (const [conceptId, cs] of Object.entries(state.conceptStats)) {
    if (cs.wrongCount > 0 && (cs.streak === 0 || cs.wrongCount > cs.correctCount)) {
      const variants = ALL_QUESTIONS.filter(q => q.conceptId === conceptId);
      if (variants.length > 0) {
        list.push({
          conceptId,
          wrongCount: cs.wrongCount,
          correctCount: cs.correctCount,
          sampleQuestion: variants[0],
          variantCount: variants.length,
          moduleId: variants[0].moduleId
        });
      }
    }
  }
  return list.sort((a, b) => b.wrongCount - a.wrongCount);
}

/**
 * Подготовка вопроса к показу: перемешивание вариантов ответов и этапов порядка,
 * чтобы невозможно было заучить «кнопку 1» или фиксированный порядок.
 */
export function prepareQuestionInstance(q, state) {
  const cs = state.conceptStats[q.conceptId];
  const qs = state.questionStats[q.id];
  let freshnessTag = null;

  if (cs && cs.wrongCount > 0 && cs.streak === 0 && (!qs || qs.seenCount === 0)) {
    freshnessTag = 'Повтор сложной темы в новой формулировке';
  } else if (cs && cs.seenCount > 0 && (!qs || qs.seenCount === 0)) {
    freshnessTag = 'Новый ракурс уже знакомой темы';
  } else if (!qs || qs.seenCount === 0) {
    freshnessTag = 'Новый вопрос';
  }

  if (q.type === 'single') {
    const shuffledOptions = shuffle(
      q.options.map((text, idx) => ({ text, isCorrect: idx === q.answer }))
    );
    return { ...q, shuffledOptions, freshnessTag };
  }

  if (q.type === 'multi') {
    const shuffledOptions = shuffle(
      q.options.map((text, idx) => ({ text, isCorrect: q.answers.includes(idx) }))
    );
    return { ...q, shuffledOptions, freshnessTag };
  }

  if (q.type === 'tf') {
    return { ...q, freshnessTag };
  }

  if (q.type === 'order') {
    let shuffledItems = shuffle(q.items.map((text, idx) => ({ text, correctIndex: idx })));
    // Гарантируем, что исходный перемешанный список не совпадает с правильным
    let attempts = 0;
    while (shuffledItems.every((item, i) => item.correctIndex === i) && attempts < 10) {
      shuffledItems = shuffle(shuffledItems);
      attempts++;
    }
    if (shuffledItems.every((item, i) => item.correctIndex === i) && shuffledItems.length >= 2) {
      [shuffledItems[0], shuffledItems[1]] = [shuffledItems[1], shuffledItems[0]];
    }
    return { ...q, shuffledItems, freshnessTag };
  }

  return { ...q, freshnessTag };
}

/**
 * Генерация уникального динамического раунда сопоставления (4 пары) из MATCH_POOLS.
 */
export function generateMatchQuestion(state, { scope = 'all', moduleIds = null, roundIndex = 0 } = {}) {
  let pools = MATCH_POOLS.filter(pool => {
    if (scope === 'lecture' && pool.source !== 'lecture') return false;
    if (scope === 'extra' && pool.source !== 'extra') return false;
    if (moduleIds && moduleIds.length > 0) {
      return pool.moduleIds.some(m => moduleIds.includes(m));
    }
    return true;
  });
  if (pools.length === 0) pools = MATCH_POOLS;

  // Выбираем пул, в котором больше всего наименее натренированных пар
  const scoredPools = pools.map(pool => {
    const avgSeen = pool.pairs.reduce((sum, p) => sum + ((state.matchStats[p.id]?.seenCount) || 0), 0) / pool.pairs.length;
    return { pool, score: avgSeen + Math.random() * 0.75 };
  }).sort((a, b) => a.score - b.score);

  const chosenPool = scoredPools[roundIndex % scoredPools.length].pool;

  // Берём 4 пары с приоритетом наименее виденных
  const sortedPairs = [...chosenPool.pairs]
    .map(p => ({ p, seen: (state.matchStats[p.id]?.seenCount) || 0, rand: Math.random() }))
    .sort((a, b) => (a.seen - b.seen) || (a.rand - b.rand))
    .slice(0, 4)
    .map(x => x.p);

  const leftItems = shuffle(sortedPairs.map(p => ({ id: p.id, text: p.left })));
  const rightItems = shuffle(sortedPairs.map(p => ({ id: p.id, text: p.right })));

  return {
    id: `match-${chosenPool.id}-${Date.now()}-${roundIndex}`,
    moduleId: chosenPool.moduleIds[0],
    conceptId: `match-pool-${chosenPool.id}`,
    source: chosenPool.source,
    sourceRef: chosenPool.source === 'lecture' ? 'Конспект лекций · Сводная база' : 'Доп. литература · Персоналии',
    accent: false,
    angle: 'match',
    type: 'match',
    poolTitle: chosenPool.title,
    prompt: `Соотнесите пары: «${chosenPool.title}»`,
    pairs: sortedPairs,
    leftItems,
    rightItems,
    freshnessTag: 'Динамическая комбинация',
    explanation: sortedPairs.map(p => `${p.left} — ${p.right}.`).join(' ')
  };
}

/**
 * Главный интеллектуальный генератор сессии с анти-повтором и перефразами:
 * 1. В одной сессии НЕТ двух вопросов на один и тот же conceptId (чтобы не дублировать мысль за один проход).
 * 2. При повторных прохождениях для «слабых» концептов (где были ошибки) приоритетно подбирается
 *    ДРУГАЯ, ещё не виденная формулировка (другой question.id с тем же conceptId)!
 * 3. Всегда отдаётся строгий приоритет абсолютно новым вопросам (seenCount === 0).
 * 4. Соблюдается баланс по выбранным модулям и подмешиваются раунды сопоставления (если включены).
 */
export function buildSession(state, config) {
  const {
    scope = 'all',            // 'all' | 'lecture' | 'extra'
    moduleIds = null,         // array of mod ids or null for all
    count = 20,
    mode = 'study',           // 'study' | 'exam'
    includeMatch = true,
    onlyAccent = false,
    onlyWeak = false,
    onlyBookmarks = false,
    onlyMatch = false,
    focusConceptIds = null,
    title = 'Тренировочная сессия'
  } = config;

  // Спец-режим «Кто автор?» (только динамические сопоставления)
  if (onlyMatch) {
    const matchRounds = [];
    const rounds = Math.max(3, Math.min(8, count));
    for (let i = 0; i < rounds; i++) {
      matchRounds.push(generateMatchQuestion(state, { scope, moduleIds, roundIndex: i }));
    }
    return {
      id: `sess-${Date.now()}`,
      title,
      mode,
      config,
      startedAt: Date.now(),
      questions: matchRounds
    };
  }

  // Фильтруем пул вопросов
  let pool = ALL_QUESTIONS.filter(q => {
    if (scope === 'lecture' && q.source !== 'lecture') return false;
    if (scope === 'extra' && q.source !== 'extra') return false;
    if (moduleIds && moduleIds.length > 0 && !moduleIds.includes(q.moduleId)) return false;
    if (onlyAccent && !q.accent) return false;
    if (onlyBookmarks && !state.bookmarks.includes(q.id)) return false;
    return true;
  });

  if (focusConceptIds && focusConceptIds.length > 0) {
    const focused = ALL_QUESTIONS.filter(q => focusConceptIds.includes(q.conceptId));
    if (focused.length > 0) pool = focused;
  } else if (onlyWeak) {
    const weakIds = new Set(getWeakConcepts(state).map(w => w.conceptId));
    const weakPool = pool.filter(q => weakIds.has(q.conceptId));
    if (weakPool.length > 0) pool = weakPool;
  }

  if (pool.length === 0) {
    pool = ALL_QUESTIONS;
  }

  // Сколько слотов отвести на динамическое сопоставление
  const matchSlots = (includeMatch && !onlyAccent && !onlyBookmarks && !onlyWeak && !focusConceptIds && count >= 10)
    ? (count >= 30 ? 3 : 2)
    : 0;
  const staticTarget = Math.min(count - matchSlots, pool.length);

  const curSession = state.sessionCount + 1;

  // Ранжируем каждый вопрос по приоритету (чем МЕНЬШЕ score, тем ВЫШЕ приоритет!)
  const ranked = pool.map(q => {
    const qs = state.questionStats[q.id];
    const cs = state.conceptStats[q.conceptId];
    const qSeen = qs ? qs.seenCount : 0;
    const cWrong = cs ? cs.wrongCount : 0;
    const cStreak = cs ? cs.streak : 0;
    const sessionsAgo = qs && qs.lastSession ? (curSession - qs.lastSession) : 999;

    let priority = 0;

    // 1. Самый высокий приоритет: тема, в которой была ошибка, НО в НОВОЙ формулировке!
    if (cWrong > 0 && cStreak === 0 && qSeen === 0) {
      priority = 0 + Math.random() * 5;
    }
    // 2. Совершенно новый вопрос по ещё не виденной теме
    else if (qSeen === 0 && (!cs || cs.seenCount === 0)) {
      priority = 10 + Math.random() * 10;
    }
    // 3. Новая формулировка уже встречавшейся темы (углубление под новым углом!)
    else if (qSeen === 0) {
      priority = 22 + Math.random() * 10;
    }
    // 4. Вопрос, в котором ошибались, если других формулировок уже не осталось
    else if (cWrong > 0 && cStreak === 0) {
      priority = 38 + Math.max(0, 10 - sessionsAgo) + Math.random() * 5;
    }
    // 5. Уже пройденные вопросы: приоритет тем, что встречались реже и давно
    else {
      priority = 60 + qSeen * 15 - Math.min(sessionsAgo, 12) * 2 + Math.random() * 8;
    }

    return { q, priority };
  }).sort((a, b) => a.priority - b.priority);

  // Отбираем вопросы так, чтобы в одной сессии не было двух вопросов с одинаковым conceptId
  const selected = [];
  const usedConcepts = new Set();
  const usedIds = new Set();
  const moduleCounts = {};

  // Проход 1: уникальные концепты + мягкий баланс по модулям
  const distinctModules = new Set(pool.map(q => q.moduleId)).size;
  const softModCap = distinctModules > 1 ? Math.ceil((staticTarget / distinctModules) * 1.65) : staticTarget;

  for (const item of ranked) {
    if (selected.length >= staticTarget) break;
    if (usedConcepts.has(item.q.conceptId)) continue;
    const mc = moduleCounts[item.q.moduleId] || 0;
    if (mc >= softModCap && !onlyWeak && !focusConceptIds) continue;

    selected.push(item.q);
    usedConcepts.add(item.q.conceptId);
    usedIds.add(item.q.id);
    moduleCounts[item.q.moduleId] = mc + 1;
  }

  // Проход 2: добираем уникальные концепты без ограничения модуля
  if (selected.length < staticTarget) {
    for (const item of ranked) {
      if (selected.length >= staticTarget) break;
      if (usedIds.has(item.q.id) || usedConcepts.has(item.q.conceptId)) continue;
      selected.push(item.q);
      usedConcepts.add(item.q.conceptId);
      usedIds.add(item.q.id);
    }
  }

  // Проход 3: если выбран узкий фильтр (напр. 1 тема или фокус на 4 ошибках), добираем вторые формулировки
  if (selected.length < staticTarget) {
    for (const item of ranked) {
      if (selected.length >= staticTarget) break;
      if (usedIds.has(item.q.id)) continue;
      selected.push(item.q);
      usedIds.add(item.q.id);
    }
  }

  // Готовим перемешанные экземпляры вопросов
  const prepared = shuffle(selected).map(q => prepareQuestionInstance(q, state));

  // Равномерно вставляем динамические раунды сопоставления внутрь сессии
  for (let i = 0; i < matchSlots; i++) {
    const mq = generateMatchQuestion(state, { scope, moduleIds, roundIndex: i });
    const insertAt = Math.min(prepared.length, Math.floor(((i + 1) * (prepared.length + 1)) / (matchSlots + 1)));
    prepared.splice(insertAt, 0, mq);
  }

  return {
    id: `sess-${Date.now()}`,
    title,
    mode,
    config,
    startedAt: Date.now(),
    questions: prepared
  };
}

/**
 * Запись результата ответа в статистику (localStorage)
 */
export function recordAnswer(state, question, isCorrect) {
  const nextSessionNum = state.sessionCount + 1;
  state.totalAnswered += 1;
  if (isCorrect) state.totalCorrect += 1;

  if (question.type === 'match') {
    for (const p of question.pairs) {
      if (!state.matchStats[p.id]) {
        state.matchStats[p.id] = { seenCount: 0, correctCount: 0 };
      }
      state.matchStats[p.id].seenCount += 1;
      if (isCorrect) state.matchStats[p.id].correctCount += 1;
    }
    saveState(state);
    return;
  }

  if (!state.questionStats[question.id]) {
    state.questionStats[question.id] = {
      seenCount: 0,
      correctCount: 0,
      wrongCount: 0,
      lastSession: 0,
      lastCorrect: null
    };
  }
  const qs = state.questionStats[question.id];
  qs.seenCount += 1;
  if (isCorrect) qs.correctCount += 1;
  else qs.wrongCount += 1;
  qs.lastSession = nextSessionNum;
  qs.lastCorrect = isCorrect;

  if (!state.conceptStats[question.conceptId]) {
    state.conceptStats[question.conceptId] = {
      seenCount: 0,
      correctCount: 0,
      wrongCount: 0,
      streak: 0,
      lastSession: 0
    };
  }
  const cs = state.conceptStats[question.conceptId];
  cs.seenCount += 1;
  if (isCorrect) {
    cs.correctCount += 1;
    cs.streak += 1;
  } else {
    cs.wrongCount += 1;
    cs.streak = 0;
  }
  cs.lastSession = nextSessionNum;

  saveState(state);
}

export function finishSessionHistory(state, summary) {
  state.sessionCount += 1;
  state.history.unshift({
    date: new Date().toISOString(),
    title: summary.title,
    total: summary.total,
    correct: summary.correct,
    percent: summary.percent,
    durationSec: summary.durationSec,
    mode: summary.mode
  });
  if (state.history.length > 30) {
    state.history = state.history.slice(0, 30);
  }
  saveState(state);
}

export function toggleBookmark(state, questionId) {
  const idx = state.bookmarks.indexOf(questionId);
  if (idx >= 0) {
    state.bookmarks.splice(idx, 1);
    saveState(state);
    return false;
  } else {
    state.bookmarks.push(questionId);
    saveState(state);
    return true;
  }
}

export function getModuleMeta(moduleId) {
  return MODULES.find(m => m.id === moduleId) || MODULES[0];
}
