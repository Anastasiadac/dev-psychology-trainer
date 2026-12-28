// Вкладка «Мой прогресс» (мультипредметная: отдельная статистика для каждого предмета)

import {
  defaultState,
  saveState,
  getMasterySummary,
  getModuleProgress,
  getWeakConcepts,
  getModuleMeta,
  toggleBookmark
} from './engine.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m} мин ${s} с` : `${s} с`;
}

export function renderProgressView(root, state, subject, actions) {
  const { startSession, onStateReset, onRerender, showToast } = actions;
  const summary = getMasterySummary(state, subject);
  const weakList = getWeakConcepts(state, subject);
  const accuracy = state.totalAnswered > 0
    ? Math.round((state.totalCorrect / state.totalAnswered) * 100)
    : 0;
  const bookmarkedQuestions = state.bookmarks
    .map(id => subject.questions.find(q => q.id === id))
    .filter(Boolean);

  root.innerHTML = `
    <div class="section-header" style="margin-top:0;">
      <div>
        <h1 class="section-title" style="font-size:26px;">Мой прогресс · ${esc(subject.tabLabel)}</h1>
        <p class="section-hint" style="margin:4px 0 0;">Прогресс по каждому предмету хранится отдельно в вашем браузере</p>
      </div>
      <div class="mini-actions">
        <button class="link-btn" id="btn-export-progress" type="button">⬇ Скачать резервную копию</button>
        <label class="link-btn" style="cursor:pointer;">
          ⬆ Загрузить копию
          <input type="file" id="input-import-progress" accept="application/json" style="display:none;">
        </label>
        <button class="link-btn" id="btn-reset-progress" type="button" style="color:var(--danger);border-color:var(--danger-border);">Сбросить прогресс</button>
      </div>
    </div>

    <div class="progress-grid">
      <div class="stat-tile">
        <div class="stat-value">${summary.masteredConcepts} / ${summary.totalConcepts}</div>
        <div class="stat-label">Освоено тем (концептов)</div>
      </div>
      <div class="stat-tile">
        <div class="stat-value">${summary.seenQuestions} / ${summary.totalQuestions}</div>
        <div class="stat-label">Уникальных вопросов пройдено</div>
      </div>
      <div class="stat-tile">
        <div class="stat-value">${accuracy}%</div>
        <div class="stat-label">Средняя точность (${state.totalCorrect}/${state.totalAnswered})</div>
      </div>
      <div class="stat-tile">
        <div class="stat-value">${state.sessionCount}</div>
        <div class="stat-label">Завершено сессий</div>
      </div>
    </div>

    <div class="section-header">
      <h2 class="section-title">Освоение по модулям</h2>
      <span class="section-hint">Можно прицельно запустить тренировку любого модуля</span>
    </div>

    <div class="module-progress-list">
      ${subject.modules.map(m => {
        const mp = getModuleProgress(state, subject, m.id);
        return `
          <div class="mp-card">
            <div class="mp-top">
              <div>
                <span class="mod-tag ${m.section === 'extra' ? 'is-extra' : ''}">${esc(m.short)}</span>
                <div class="mod-title" style="margin-top:6px;">${esc(m.title)}</div>
              </div>
              <button class="link-btn" data-train-mod="${esc(m.id)}" type="button">Тренировать →</button>
            </div>
            <div class="mod-meta">
              <span>Освоено ${mp.masteredConcepts} из ${mp.totalConcepts} тем</span>
              <strong>${mp.percent}%</strong>
            </div>
            <div class="mini-bar"><div class="mini-bar-fill" style="width:${mp.percent}%"></div></div>
          </div>
        `;
      }).join('')}
    </div>

    <div class="section-header">
      <h2 class="section-title">Слабые места (${weakList.length})</h2>
      ${weakList.length > 0 ? `<button class="btn btn-soft" id="btn-train-weak" type="button">🔁 Проработать в новых формулировках</button>` : ''}
    </div>

    ${weakList.length > 0 ? `
      <div class="weak-list" style="margin-bottom:26px;">
        ${weakList.slice(0, 12).map(w => {
          const mod = getModuleMeta(subject, w.moduleId);
          return `
            <div class="weak-item">
              <div style="flex:1;min-width:220px;">
                <div class="badges-row" style="margin-bottom:4px;">
                  <span class="badge">${esc(mod.short)}</span>
                  <span class="badge" style="color:var(--danger);border-color:var(--danger-border);background:var(--danger-soft);">Ошибок: ${w.wrongCount}</span>
                  ${w.variantCount > 1 ? `<span class="badge badge-fresh">${w.variantCount} формулировки в базе</span>` : ''}
                </div>
                <div style="font-size:14px;font-weight:600;">${esc(w.sampleQuestion.prompt)}</div>
              </div>
              <button class="link-btn" data-train-concept="${esc(w.conceptId)}" type="button">Повторить тему</button>
            </div>
          `;
        }).join('')}
      </div>
    ` : `
      <div class="builder-card" style="margin-bottom:26px;padding:18px 20px;">
        <span class="section-hint">Пока нет накопленных слабых тем — как только в тесте попадётся ошибка, тема появится здесь и вернётся в новой формулировке.</span>
      </div>
    `}

    <div class="section-header">
      <h2 class="section-title">Закладки (${bookmarkedQuestions.length})</h2>
      ${bookmarkedQuestions.length > 0 ? `<button class="btn btn-soft" id="btn-train-bookmarks" type="button">★ Пройти тест по закладкам</button>` : ''}
    </div>

    ${bookmarkedQuestions.length > 0 ? `
      <div class="review-list" style="margin-bottom:26px;">
        ${bookmarkedQuestions.map(q => `
          <div class="review-item">
            <div style="display:flex;justify-content:space-between;gap:10px;align-items:center;">
              <span class="badge">${esc(q.sourceRef)}</span>
              <button class="link-btn" data-unbookmark="${esc(q.id)}" type="button">Убрать ★</button>
            </div>
            <div class="review-q">${esc(q.prompt)}</div>
            <p class="explanation-text">${esc(q.explanation)}</p>
          </div>
        `).join('')}
      </div>
    ` : `
      <div class="builder-card" style="margin-bottom:26px;padding:18px 20px;">
        <span class="section-hint">Во время теста нажимайте «☆ В закладки» на сложных вопросах, чтобы быстро возвращаться к ним перед экзаменом.</span>
      </div>
    `}

    <div class="section-header">
      <h2 class="section-title">История последних сессий</h2>
    </div>

    ${state.history.length > 0 ? `
      <div class="table-scroll">
        <table class="ref-table" style="min-width:520px;">
          <thead>
            <tr>
              <th>Дата</th>
              <th>Сессия</th>
              <th>Режим</th>
              <th>Результат</th>
              <th>Время</th>
            </tr>
          </thead>
          <tbody>
            ${state.history.slice(0, 12).map(h => {
              const dt = new Date(h.date);
              const dateStr = dt.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
              return `
                <tr>
                  <td>${esc(dateStr)}</td>
                  <td>${esc(h.title)}</td>
                  <td>${h.mode === 'exam' ? 'Экзамен' : 'Обучение'}</td>
                  <td><strong>${h.percent}%</strong> (${h.correct}/${h.total})</td>
                  <td>${formatDuration(h.durationSec || 0)}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    ` : `
      <div class="builder-card" style="padding:18px 20px;">
        <span class="section-hint">Завершите первую тренировочную сессию — и здесь появится подробный журнал вашей динамики.</span>
      </div>
    `}
  `;

  root.querySelectorAll('[data-train-mod]').forEach(btn => {
    btn.addEventListener('click', () => {
      const modId = btn.dataset.trainMod;
      const mod = getModuleMeta(subject, modId);
      startSession({
        scope: 'all',
        moduleIds: [modId],
        count: 15,
        mode: 'study',
        includeMatch: true,
        title: `Модуль: ${mod.short}`
      });
    });
  });

  root.querySelector('#btn-train-weak')?.addEventListener('click', () => {
    startSession({
      scope: 'all',
      count: Math.min(20, Math.max(8, weakList.length)),
      mode: 'study',
      includeMatch: false,
      onlyWeak: true,
      title: 'Работа над ошибками (новые формулировки)'
    });
  });

  root.querySelectorAll('[data-train-concept]').forEach(btn => {
    btn.addEventListener('click', () => {
      startSession({
        scope: 'all',
        count: 6,
        mode: 'study',
        includeMatch: false,
        focusConceptIds: [btn.dataset.trainConcept],
        title: 'Повторение сложной темы'
      });
    });
  });

  root.querySelector('#btn-train-bookmarks')?.addEventListener('click', () => {
    startSession({
      scope: 'all',
      count: bookmarkedQuestions.length,
      mode: 'study',
      includeMatch: false,
      onlyBookmarks: true,
      title: 'Тест по закладкам'
    });
  });

  root.querySelectorAll('[data-unbookmark]').forEach(btn => {
    btn.addEventListener('click', () => {
      toggleBookmark(state, subject, btn.dataset.unbookmark);
      showToast('Убрано из закладок');
      onRerender();
    });
  });

  root.querySelector('#btn-export-progress')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${subject.backupPrefix}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Резервная копия прогресса сохранена');
  });

  root.querySelector('#input-import-progress')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (typeof parsed !== 'object' || !parsed.questionStats) {
          throw new Error('invalid');
        }
        const merged = { ...defaultState(), ...parsed };
        saveState(merged, subject);
        onStateReset(merged);
        showToast('Прогресс успешно восстановлен');
      } catch {
        showToast('Не удалось прочитать файл резервной копии');
      }
    };
    reader.readAsText(file);
  });

  root.querySelector('#btn-reset-progress')?.addEventListener('click', () => {
    if (confirm(`Сбросить всю историю ответов, освоенные темы и закладки по предмету «${subject.tabLabel}»?`)) {
      const fresh = defaultState();
      fresh.theme = state.theme;
      saveState(fresh, subject);
      onStateReset(fresh);
      showToast('Прогресс сброшен');
    }
  });
}
