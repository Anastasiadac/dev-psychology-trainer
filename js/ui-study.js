// Вкладки «Шпаргалка» и «Карточки» (мультипредметные: Возрастная психология + Психофизиология)

import { saveState, shuffle } from './engine.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderStudyView(root, subject, uiState, onRerender) {
  const isPf = subject.id === 'psychophysiology';
  const tables = subject.studyTables;

  const validSubtabs = isPf
    ? ['traps', 'methods', 'brain', 'authors']
    : ['traps', 'schools', 'early', 'periods'];

  const sub = validSubtabs.includes(uiState.studySubtab) ? uiState.studySubtab : 'traps';
  const q = (uiState.studyQuery || '').trim().toLowerCase();

  let contentHtml = '';

  if (sub === 'traps') {
    const traps = tables.traps.filter(t =>
      !q || t.title.toLowerCase().includes(q) || t.text.toLowerCase().includes(q)
    );
    contentHtml = `
      <div class="traps-grid">
        ${traps.map((t, i) => `
          <article class="trap-card">
            <h3>${i + 1}. ${esc(t.title)}</h3>
            <p>${esc(t.text)}</p>
          </article>
        `).join('')}
      </div>
      ${traps.length === 0 ? '<p class="section-hint">По этому запросу ничего не найдено.</p>' : ''}
    `;
  } else if (isPf && sub === 'methods') {
    const rows = tables.methodsAndRhythms.filter(r =>
      !q || Object.values(r).some(v => v.toLowerCase().includes(q))
    );
    contentHtml = `
      <div class="table-scroll">
        <table class="ref-table">
          <thead>
            <tr>
              <th>Метод / ритм</th>
              <th>Ключевые параметры и физика</th>
              <th>Что изучает и где применяется</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
              <tr>
                <td>${esc(r.item)}</td>
                <td>${esc(r.params)}</td>
                <td>${esc(r.usage)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (isPf && sub === 'brain') {
    const rows = tables.brainStructures.filter(r =>
      !q || Object.values(r).some(v => v.toLowerCase().includes(q))
    );
    contentHtml = `
      <div class="table-scroll">
        <table class="ref-table">
          <thead>
            <tr>
              <th>Мозговая структура</th>
              <th>Система / раздел</th>
              <th>Ключевые психофизиологические функции</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
              <tr>
                <td>${esc(r.struct)}</td>
                <td>${esc(r.system)}</td>
                <td>${esc(r.func)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (isPf && sub === 'authors') {
    const rows = tables.authorsAndFormulas.filter(r =>
      !q || Object.values(r).some(v => v.toLowerCase().includes(q))
    );
    contentHtml = `
      <div class="table-scroll">
        <table class="ref-table">
          <thead>
            <tr>
              <th>Авторы</th>
              <th>Билеты</th>
              <th>Ключевые теории, эксперименты и формулы</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
              <tr>
                <td>${esc(r.author)}</td>
                <td>${esc(r.topic)}</td>
                <td>${esc(r.essence)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (!isPf && sub === 'schools') {
    const rows = tables.sixSchools.filter(r =>
      !q || Object.values(r).some(v => v.toLowerCase().includes(q))
    );
    contentHtml = `
      <div class="table-scroll">
        <table class="ref-table">
          <thead>
            <tr>
              <th>Направление</th>
              <th>Предмет / фокус</th>
              <th>Ведущий фактор и среда</th>
              <th>Суть развития</th>
              <th>Ключевые механизмы</th>
              <th>Периодизация</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
              <tr>
                <td>${esc(r.school)}</td>
                <td>${esc(r.subject)}</td>
                <td>${esc(r.factor)}</td>
                <td>${esc(r.essence)}</td>
                <td>${esc(r.mechanisms)}</td>
                <td>${esc(r.periodization)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      ${rows.length === 0 ? '<p class="section-hint" style="margin-top:12px;">Ничего не найдено — попробуйте другое ключевое слово.</p>' : ''}
    `;
  } else if (!isPf && sub === 'early') {
    const rows = tables.earlyForeign.filter(r =>
      !q || Object.values(r).some(v => v.toLowerCase().includes(q))
    );
    contentHtml = `
      <div class="table-scroll">
        <table class="ref-table">
          <thead>
            <tr>
              <th>Учёный</th>
              <th>Направление / теория</th>
              <th>Фокус</th>
              <th>Главные понятия, методы и положения</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
              <tr>
                <td>${esc(r.author)}</td>
                <td>${esc(r.theory)}</td>
                <td>${esc(r.focus)}</td>
                <td>${esc(r.key)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (!isPf && sub === 'periods') {
    contentHtml = `
      <div class="table-scroll" style="margin-bottom:22px;">
        <table class="ref-table">
          <thead>
            <tr>
              <th>Автор периодизации</th>
              <th>Критерий деления</th>
              <th>Этапы / стадии</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Д. Б. Эльконин (отеч.)</td>
              <td>Ведущая деятельность (чередование «взрослый ↔ предмет»)</td>
              <td>0–1 г. непосредственно-эмоциональное общение → 1–3 г. предметно-манипулятивная → 3–7 л. сюжетно-ролевая игра → 7–11 л. учебная → 11–15 л. интимно-личностное общение → 15–17 л. учебно-профессиональная</td>
            </tr>
            <tr>
              <td>М. И. Лисина (отеч.)</td>
              <td>Форма общения со взрослым</td>
              <td>0–6 мес. ситуативно-личностная (комплекс оживления) → 6 мес.–3 г. ситуативно-деловая → 3–5 л. внеситуативно-познавательная → 5–7 л. внеситуативно-личностная</td>
            </tr>
            <tr>
              <td>Ж. Пиаже</td>
              <td>Развитие интеллекта (обратимые операции)</td>
              <td>0–2 г. сенсомоторная (постоянство объекта) → 2–7 л. дооперациональная (речь, эгоцентризм) → 7–11 л. конкретных операций → 12+ формальных операций</td>
            </tr>
            <tr>
              <td>З. Фрейд</td>
              <td>Психосексуальные зоны и динамика либидо</td>
              <td>Оральная → Анальная → Фаллическая → Латентная (скрытая) → Генитальная</td>
            </tr>
            <tr>
              <td>Э. Эриксон</td>
              <td>Психосоциальные кризисы Эго (вся жизнь)</td>
              <td>Доверие/недоверие → Автономия/стыд → Инициатива/вина → Трудолюбие/неполноценность → Идентичность/путанница → Близость/изоляция → Генеративность/стагнация → Целостность/отчаяние</td>
            </tr>
            <tr>
              <td>Дж. Брунер</td>
              <td>Способ кодирования информации</td>
              <td>Действенный (младший возраст) → Образный (дошкольный) → Символический (школьный)</td>
            </tr>
            <tr>
              <td>А. Гезелл</td>
              <td>Внутренний темп созревания</td>
              <td>0–1 г. самый высокий → 1–3 г. средний → 3–18 л. низкий (+ 6 фаз спирали)</td>
            </tr>
            <tr>
              <td>С. Холл и Гетчинсон</td>
              <td>Рекапитуляция (вхождение в культуру)</td>
              <td>Варварство (рытьё/копание) → Охота и захват → Пастушеская → Цивилизация</td>
            </tr>
            <tr>
              <td>Л. Колберг</td>
              <td>Моральное рассуждение («дилемма Хайнца»)</td>
              <td>Доконвенциональный (наказание/выгода) → Конвенциональный (одобрение/закон) → Постконвенциональный (общественный договор / универсальная этика)</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="section-header" style="margin-top:8px;">
        <h3 class="section-title">Рекомендуемая литература (Раздел IV конспекта)</h3>
      </div>
      <ol class="lit-list">
        ${tables.literature.map(item => `<li>${esc(item)}</li>`).join('')}
      </ol>
    `;
  }

  const subtabsHtml = isPf
    ? `
      <button class="subtab ${sub === 'traps' ? 'is-active' : ''}" data-sub="traps" type="button">⭐ Ловушки на экзамене (${tables.traps.length})</button>
      <button class="subtab ${sub === 'methods' ? 'is-active' : ''}" data-sub="methods" type="button">Методы и ритмы ЭЭГ</button>
      <button class="subtab ${sub === 'brain' ? 'is-active' : ''}" data-sub="brain" type="button">Структуры мозга</button>
      <button class="subtab ${sub === 'authors' ? 'is-active' : ''}" data-sub="authors" type="button">Авторы, теории и формулы</button>
    `
    : `
      <button class="subtab ${sub === 'traps' ? 'is-active' : ''}" data-sub="traps" type="button">⭐ Ловушки на зачёте (${tables.traps.length})</button>
      <button class="subtab ${sub === 'schools' ? 'is-active' : ''}" data-sub="schools" type="button">6+1 направлений</button>
      <button class="subtab ${sub === 'early' ? 'is-active' : ''}" data-sub="early" type="button">Зарубежные классики XIX–XX вв.</button>
      <button class="subtab ${sub === 'periods' ? 'is-active' : ''}" data-sub="periods" type="button">Периодизации и литература</button>
    `;

  const searchPlaceholder = isPf
    ? 'Поиск по фамилии, структуре или термину (Фере, гиппокамп, 40 Гц, ЛФК)…'
    : 'Поиск по фамилии, термину или идее (отчуждение, Болдуин, 1882)…';

  root.innerHTML = `
    <div class="section-header" style="margin-top:0;">
      <div>
        <h1 class="section-title" style="font-size:26px;">Шпаргалка и сводные таблицы</h1>
        <p class="section-hint" style="margin:4px 0 0;">
          ${isPf
            ? 'Главные экзаменационные ловушки, методы, ритмы ЭЭГ, структуры мозга и формулы по учебнику Ю. И. Александрова (4-е изд.)'
            : 'Быстрое повторение акцентов О. В. Гавриченко, таблиц из конспекта и периодизаций классиков'}
        </p>
      </div>
    </div>

    <div class="subtabs">${subtabsHtml}</div>

    ${(isPf || sub !== 'periods') ? `
      <input class="search-input" id="study-search" type="search" placeholder="${esc(searchPlaceholder)}" value="${esc(uiState.studyQuery || '')}">
    ` : ''}

    ${contentHtml}
  `;

  root.querySelectorAll('.subtab').forEach(btn => {
    btn.addEventListener('click', () => {
      uiState.studySubtab = btn.dataset.sub;
      onRerender();
    });
  });

  const searchInput = root.querySelector('#study-search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      uiState.studyQuery = e.target.value;
      const pos = e.target.selectionStart;
      onRerender();
      const refreshed = root.querySelector('#study-search');
      if (refreshed) {
        refreshed.focus();
        refreshed.setSelectionRange(pos, pos);
      }
    });
  }
}

export function renderCardsView(root, state, subject, uiState, onRerender, showToast) {
  const cards = subject.flashcards;
  const filter = uiState.cardFilter || 'all';
  const onlyUnknown = Boolean(uiState.cardOnlyUnknown);

  let deck = cards.filter(c => {
    if (subject.hasScopeFilter) {
      if (filter === 'lecture' && c.source !== 'lecture') return false;
      if (filter === 'extra' && c.source !== 'extra') return false;
    } else if (filter !== 'all' && c.moduleId !== filter) {
      return false;
    }
    if (onlyUnknown && state.knownCards.includes(c.id)) return false;
    return true;
  });

  const deckSignature = `${subject.id}:${filter}:${onlyUnknown}:${deck.length}`;
  if (!uiState.cardOrder || uiState.cardDeckSig !== deckSignature) {
    uiState.cardOrder = deck.map(c => c.id);
    uiState.cardDeckSig = deckSignature;
    uiState.cardIndex = 0;
    uiState.cardFlipped = false;
  }

  const orderedDeck = uiState.cardOrder
    .map(id => deck.find(c => c.id === id))
    .filter(Boolean);

  if (uiState.cardIndex >= orderedDeck.length) {
    uiState.cardIndex = 0;
  }

  const card = orderedDeck[uiState.cardIndex];
  const knownCount = cards.filter(c => state.knownCards.includes(c.id)).length;

  const filterButtonsHtml = subject.hasScopeFilter
    ? `
      <button class="subtab ${filter === 'all' ? 'is-active' : ''}" data-cfilter="all" type="button">Все (${cards.length})</button>
      <button class="subtab ${filter === 'lecture' ? 'is-active' : ''}" data-cfilter="lecture" type="button">Только конспект (${cards.filter(c => c.source === 'lecture').length})</button>
      <button class="subtab ${filter === 'extra' ? 'is-active' : ''}" data-cfilter="extra" type="button">Доп. классика (${cards.filter(c => c.source === 'extra').length})</button>
    `
    : `
      <button class="subtab ${filter === 'all' ? 'is-active' : ''}" data-cfilter="all" type="button">Все (${cards.length})</button>
      ${subject.modules.map(m => {
        const cnt = cards.filter(c => c.moduleId === m.id).length;
        return `<button class="subtab ${filter === m.id ? 'is-active' : ''}" data-cfilter="${esc(m.id)}" type="button">${esc(m.short.split(' · ')[0])} (${cnt})</button>`;
      }).join('')}
    `;

  root.innerHTML = `
    <div class="section-header" style="margin-top:0;">
      <div>
        <h1 class="section-title" style="font-size:26px;">Карточки для запоминания</h1>
        <p class="section-hint" style="margin:4px 0 0;">Освоено карточек: ${knownCount} из ${cards.length} · Нажмите на карточку или <kbd>Пробел</kbd>, чтобы перевернуть</p>
      </div>
      <div class="mini-actions">
        <button class="link-btn" id="cards-shuffle" type="button">🔀 Перемешать колоду</button>
        ${knownCount > 0 ? '<button class="link-btn" id="cards-reset-known" type="button">Сбросить отметки «Знаю»</button>' : ''}
      </div>
    </div>

    <div class="subtabs">
      ${filterButtonsHtml}
      <label class="toggle-check" style="margin-left:auto;">
        <input type="checkbox" id="cards-only-unknown" ${onlyUnknown ? 'checked' : ''}>
        <span>Только невыученные</span>
      </label>
    </div>

    ${card ? `
      <div class="flashcard-stage">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:13px;color:var(--text-muted);">
          <span>Карточка ${uiState.cardIndex + 1} из ${orderedDeck.length}</span>
          <span>${state.knownCards.includes(card.id) ? '✓ Отмечена как выученная' : 'На повторении'}</span>
        </div>

        <div class="flashcard-scene" id="flashcard-scene" role="button" tabindex="0" aria-label="Перевернуть карточку">
          <div class="flashcard-card ${uiState.cardFlipped ? 'is-flipped' : ''}">
            <div class="flashcard-face flashcard-front">
              <div class="badges-row">
                <span class="badge ${card.source === 'extra' ? 'badge-extra' : 'badge-fresh'}">${esc(card.tag)}</span>
              </div>
              <div class="flashcard-front-text">${esc(card.front)}</div>
              <div style="text-align:center;font-size:12.5px;color:var(--text-muted);">Нажмите, чтобы увидеть ответ</div>
            </div>
            <div class="flashcard-face flashcard-back">
              <div class="badges-row">
                <span class="badge badge-fresh">Ответ · ${esc(card.tag)}</span>
              </div>
              <div class="flashcard-back-text">${esc(card.back)}</div>
              <div style="text-align:center;font-size:12.5px;color:var(--text-muted);">Нажмите, чтобы вернуть вопрос</div>
            </div>
          </div>
        </div>

        <div class="flashcard-controls">
          <button class="btn btn-secondary" id="card-prev" type="button">← Назад</button>
          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
            <button class="btn btn-danger-outline" id="card-repeat" type="button">Повторить позже</button>
            <button class="btn btn-primary" id="card-know" type="button">✓ Знаю уверенно</button>
          </div>
          <button class="btn btn-secondary" id="card-next" type="button">Вперёд →</button>
        </div>
      </div>
    ` : `
      <div class="builder-card" style="text-align:center;padding:42px 24px;">
        <h2 class="section-title" style="margin-bottom:8px;">Все карточки в этой подборке выучены! 🎉</h2>
        <p class="section-hint" style="margin-bottom:18px;">Вы можете снять фильтр «Только невыученные» или сбросить отметки, чтобы повторить их ещё раз.</p>
        <button class="btn btn-primary" id="cards-show-all" type="button">Показать все карточки</button>
      </div>
    `}
  `;

  root.querySelectorAll('[data-cfilter]').forEach(btn => {
    btn.addEventListener('click', () => {
      uiState.cardFilter = btn.dataset.cfilter;
      uiState.cardDeckSig = null;
      onRerender();
    });
  });

  const chk = root.querySelector('#cards-only-unknown');
  if (chk) {
    chk.addEventListener('change', (e) => {
      uiState.cardOnlyUnknown = e.target.checked;
      uiState.cardDeckSig = null;
      onRerender();
    });
  }

  const shufBtn = root.querySelector('#cards-shuffle');
  if (shufBtn) {
    shufBtn.addEventListener('click', () => {
      uiState.cardOrder = shuffle(uiState.cardOrder || []);
      uiState.cardIndex = 0;
      uiState.cardFlipped = false;
      showToast('Колода перемешана');
      onRerender();
    });
  }

  const resetBtn = root.querySelector('#cards-reset-known');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      state.knownCards = [];
      saveState(state, subject);
      uiState.cardDeckSig = null;
      showToast('Отметки карточек сброшены');
      onRerender();
    });
  }

  const showAllBtn = root.querySelector('#cards-show-all');
  if (showAllBtn) {
    showAllBtn.addEventListener('click', () => {
      uiState.cardOnlyUnknown = false;
      uiState.cardDeckSig = null;
      onRerender();
    });
  }

  const scene = root.querySelector('#flashcard-scene');
  if (scene) {
    scene.addEventListener('click', () => {
      uiState.cardFlipped = !uiState.cardFlipped;
      onRerender();
    });
  }

  if (card) {
    root.querySelector('#card-prev')?.addEventListener('click', () => {
      uiState.cardIndex = (uiState.cardIndex - 1 + orderedDeck.length) % orderedDeck.length;
      uiState.cardFlipped = false;
      onRerender();
    });
    root.querySelector('#card-next')?.addEventListener('click', () => {
      uiState.cardIndex = (uiState.cardIndex + 1) % orderedDeck.length;
      uiState.cardFlipped = false;
      onRerender();
    });
    root.querySelector('#card-know')?.addEventListener('click', () => {
      if (!state.knownCards.includes(card.id)) {
        state.knownCards.push(card.id);
        saveState(state, subject);
      }
      if (onlyUnknown) {
        uiState.cardDeckSig = null;
      } else {
        uiState.cardIndex = (uiState.cardIndex + 1) % orderedDeck.length;
      }
      uiState.cardFlipped = false;
      onRerender();
    });
    root.querySelector('#card-repeat')?.addEventListener('click', () => {
      state.knownCards = state.knownCards.filter(id => id !== card.id);
      saveState(state, subject);
      uiState.cardIndex = (uiState.cardIndex + 1) % orderedDeck.length;
      uiState.cardFlipped = false;
      onRerender();
    });
  }
}
