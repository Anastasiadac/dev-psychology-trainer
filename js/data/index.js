import { mod1Questions } from './mod1-basics.js';
import { mod2Questions } from './mod2-methods.js';
import { mod3Questions } from './mod3-prerequisites.js';
import { mod4Questions } from './mod4-foreign-early.js';
import { mod5Questions } from './mod5-depth-behavior.js';
import { mod6Questions } from './mod6-gestalt-piaget-cog.js';
import { mod7Questions } from './mod7-humanistic-compare.js';
import { mod8Questions } from './mod8-russian-extra.js';
import { mod9Questions } from './mod9-foreign-extra.js';
import { lectureVariantQuestions } from './mod-variants-lecture.js';
import { extraVariantQuestions } from './mod-variants-extra.js';
export { MATCH_POOLS, FLASHCARDS, STUDY_TABLES } from './reference-data.js';

export const MODULES = [
  {
    id: 'mod1',
    short: 'Раздел I · База',
    title: 'Предмет, уровни, кризис и основы науки',
    section: 'lecture',
    desc: 'Структура курса, 1879 г., кризис ассоцианизма, философия и естествознание, историческая ретроспектива.'
  },
  {
    id: 'mod2',
    short: 'Раздел I · Методы',
    title: 'Методы генетического исследования',
    section: 'lecture',
    desc: 'Отказ от интроспекции, лонгитюд, поперечные срезы, формирующий эксперимент, требования к курсовой.'
  },
  {
    id: 'mod3',
    short: 'Раздел I · Истоки',
    title: 'Три предпосылки и пионеры детской психологии',
    section: 'lecture',
    desc: 'Ушинский, Гербарт, Джеймс, Дарвин, Сеченов, Тидеман, Тэн, Прейер (1882), Эббингауз, Гальтон, Бине и Симон.'
  },
  {
    id: 'mod4',
    short: 'Раздел II · Классики',
    title: 'Зарубежные концепции рубежа XIX–XX вв.',
    section: 'lecture',
    desc: 'Геккель, Холл, Клапаред, Гезелл (и критика Выготского), Болдуин, М. Мид, Штерн, К. Бюлер, Дж. Мид, Бандура, Ш. Бюлер.'
  },
  {
    id: 'mod5',
    short: 'Раздел III · Школы 1',
    title: 'Глубинная психология и бихевиоризм',
    section: 'lecture',
    desc: 'Психоанализ Фрейда и его ветви, механизмы развития и защиты, 5 стадий; Уотсон, Торндайк, функциональные периодизации.'
  },
  {
    id: 'mod6',
    short: 'Раздел III · Школы 2',
    title: 'Гештальтпсихология, Ж. Пиаже и когнитивный подход',
    section: 'lecture',
    desc: 'Изоморфизм и 7 иллюзий, Коффка, Левин; Пиаже (ассимиляция/аккомодация, 4 стадии); Найссер, Миллер, Брунер.'
  },
  {
    id: 'mod7',
    short: 'Раздел III–IV · Итог',
    title: 'Гуманистическая психология и сравнение школ',
    section: 'lecture',
    desc: 'Олпорт, Маслоу (Д- и Б-потребности), Роджерс, отчуждение как механизм развития, сводная таблица 6 школ, литература.'
  },
  {
    id: 'mod8',
    short: 'Доп. · Отечественные',
    title: 'Отечественная психология развития',
    section: 'extra',
    desc: 'Выготский (ВПФ, ЗБР, ССР, кризисы), Леонтьев, Эльконин, Гальперин, Лисина, Божович, Запорожец, Ананьев, Блонский, Рубинштейн, Давыдов.'
  },
  {
    id: 'mod9',
    short: 'Доп. · Зарубежные',
    title: 'Зарубежная классика из учебников и семинаров',
    section: 'extra',
    desc: 'Эриксон (8 стадий), Боулби и Эйнсворт, Гарлоу, Шпиц, Колберг, Бронфенбреннер, Дж. Мид (I/Me, play/game), Скиннер, феномены Пиаже, Роджерс.'
  }
];

export const ALL_QUESTIONS = [
  ...mod1Questions,
  ...mod2Questions,
  ...mod3Questions,
  ...mod4Questions,
  ...mod5Questions,
  ...mod6Questions,
  ...mod7Questions,
  ...mod8Questions,
  ...mod9Questions,
  ...lectureVariantQuestions,
  ...extraVariantQuestions
];
