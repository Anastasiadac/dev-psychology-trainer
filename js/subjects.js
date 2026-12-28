// Конфигурация предметов тренажёра:
// 1) Возрастная психология (О. В. Гавриченко) — полностью сохранён прежний storageKey!
// 2) Психофизиология (Ю. И. Александров, 4-е изд., 2014) — отдельный локальный прогресс и встроенный конспект 14 билетов.

import {
  ALL_QUESTIONS,
  MODULES,
  MATCH_POOLS,
  FLASHCARDS,
  STUDY_TABLES
} from './data/index.js';

import {
  PF_QUESTIONS,
  PF_MODULES,
  PF_MATCH_POOLS,
  PF_FLASHCARDS,
  PF_STUDY_TABLES,
  PF_TICKETS
} from './data/psychophysiology/pf-index.js';

export const SUBJECTS = {
  'dev-psych': {
    id: 'dev-psych',
    storageKey: 'dev_psych_trainer_v1',
    tabLabel: 'Возрастная психология',
    tabIcon: '📘',
    brandTitle: 'Психология развития',
    brandSub: 'Тренажёр к зачёту',
    pageTitle: 'Психология развития — Умный тренажёр к зачёту',
    accentLabel: '⭐ Акцент О. В. Гавриченко',
    heroTitle: 'Тренажёр по психологии развития и возрастной психологии',
    heroDesc: 'Составлен по конспекту лекций О. В. Гавриченко и списку литературы. Каждую ключевую тему можно проходить много раз подряд — тренажёр подбирает <strong>новые формулировки, кейсы, сравнения и ловушки</strong>, а не заученный порядок кнопок.',
    footerText: 'По конспекту лекций О. В. Гавриченко (27 стр.) + классика отечественной и зарубежной психологии развития',
    hasScopeFilter: true,
    hasReader: false,
    backupPrefix: 'dev-psych-progress',
    modules: MODULES,
    questions: ALL_QUESTIONS,
    matchPools: MATCH_POOLS,
    flashcards: FLASHCARDS,
    studyTables: STUDY_TABLES,
    tickets: []
  },
  psychophysiology: {
    id: 'psychophysiology',
    storageKey: 'psychophysiology_trainer_v1',
    tabLabel: 'Психофизиология',
    tabIcon: '🧠',
    brandTitle: 'Психофизиология',
    brandSub: '14 билетов · Александров, 4-е изд.',
    pageTitle: 'Психофизиология — Билеты и умный тренажёр (Александров, 4-е изд.)',
    accentLabel: '⭐ Важно к экзамену',
    heroTitle: 'Психофизиология: 14 билетов и умный тренажёр',
    heroDesc: 'Подготовлен по 4-му изданию учебника под ред. Ю. И. Александрова (2014). Сначала можно прочитать подробные ответы в разделе <strong>«Билеты (14)»</strong>, а затем гонять себя в тестах, блиц-опросах «Верно / Неверно», сопоставлениях, последовательностях и карточках.',
    footerText: 'По учебнику «Психофизиология» под ред. Ю. И. Александрова (4-е изд., СПб.: Питер, 2014) · 14 билетов',
    hasScopeFilter: false,
    hasReader: true,
    backupPrefix: 'psychophysiology-progress',
    modules: PF_MODULES,
    questions: PF_QUESTIONS,
    matchPools: PF_MATCH_POOLS,
    flashcards: PF_FLASHCARDS,
    studyTables: PF_STUDY_TABLES,
    tickets: PF_TICKETS
  }
};

export const SUBJECT_LIST = [SUBJECTS['dev-psych'], SUBJECTS.psychophysiology];
