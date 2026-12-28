// Вкладка «Билеты (14)» — полноценный встроенный конспект всех 14 ответов к экзамену по психофизиологии
// с поиском, быстрой навигацией, отметками «Прочитано» и мгновенным запуском теста по любому билету.

import { toggleReadTicket } from './engine.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderReaderView(root, state, subject, uiState, actions) {
  const { startSession, onRerender, showToast } = actions;
  const tickets = subject.tickets || [];
  const readSet = new Set(state.readTickets || []);
  const q = (uiState.readerQuery || '').trim().toLowerCase();
  const activeNum = uiState.readerTicketNum || 1;
  const showAll = Boolean(uiState.readerShowAll);

  const filtered = tickets.filter(t => {
    if (!q) return true;
    const plain = t.html.replace(/<[^>]+>/g, ' ').toLowerCase();
    return (
      String(t.num).includes(q) ||
      t.title.toLowerCase().includes(q) ||
      t.sourceNote.toLowerCase().includes(q) ||
      plain.includes(q)
    );
  });

  const currentTicket = filtered.find(t => t.num === activeNum) || filtered[0] || null;
  const ticketsToRender = (showAll || q) ? filtered : (currentTicket ? [currentTicket] : []);
  const readPct = tickets.length ? Math.round((readSet.size / tickets.length) * 100) : 0;

  root.innerHTML = `
    <div class="section-header" style="margin-top:0;">
      <div>
        <h1 class="section-title" style="font-size:26px;">Полный конспект: 14 билетов к экзамену</h1>
        <p class="section-hint" style="margin:4px 0 0;">
          По 4-му изданию учебника под ред. Ю. И. Александрова (2014) · Прочитано <strong>${readSet.size} из ${tickets.length}</strong> (${readPct}%)
        </p>
      </div>
      <div class="mini-actions">
        <button class="link-btn ${showAll ? 'is-active' : ''}" id="reader-toggle-all" type="button">
          ${showAll ? '📖 По одному билету' : '📚 Показать все 14 сразу'}
        </button>
      </div>
    </div>

    <div class="progress-track" style="margin-bottom:16px;">
      <div class="progress-fill" style="width:${readPct}%"></div>
    </div>

    <input class="search-input" id="reader-search" type="search" placeholder="Поиск по билетам (круг Папеца, Наатанен, дельта-сон, c-fos)…" value="${esc(uiState.readerQuery || '')}">

    ${!q ? `
      <div class="ticket-pills-bar" aria-label="Быстрый выбор билета">
        ${tickets.map(t => {
          const isRead = readSet.has(t.id);
          const isCur = !showAll && currentTicket && currentTicket.num === t.num;
          return `
            <button class="ticket-pill ${isCur ? 'is-active' : ''} ${isRead ? 'is-read' : ''}" data-pick-ticket="${t.num}" type="button" title="Билет ${t.num}. ${esc(t.title)}">
              <span>${t.num}</span>
              ${isRead ? '<span class="ticket-pill-check">✓</span>' : ''}
            </button>
          `;
        }).join('')}
      </div>
    ` : `
      <p class="section-hint" style="margin-bottom:14px;">Найдено билетов по запросу: <strong>${filtered.length}</strong></p>
    `}

    <div class="tickets-stack">
      ${ticketsToRender.map(t => {
        const isRead = readSet.has(t.id);
        const qCount = subject.questions.filter(item => item.ticketNum === t.num).length;
        const idxInAll = tickets.findIndex(x => x.num === t.num);
        const prevT = idxInAll > 0 ? tickets[idxInAll - 1] : null;
        const nextT = idxInAll < tickets.length - 1 ? tickets[idxInAll + 1] : null;

        return `
          <article class="ticket-article" id="ticket-box-${t.num}">
            <header class="ticket-head">
              <div class="badges-row" style="margin-bottom:8px;">
                <span class="badge badge-fresh">Билет ${t.num} из ${tickets.length}</span>
                ${isRead ? '<span class="badge" style="color:var(--accent);border-color:var(--accent-border);background:var(--accent-soft);">✓ Прочитано</span>' : ''}
                ${qCount > 0 ? `<span class="badge">Вопросов в базе: ${qCount}</span>` : ''}
              </div>
              <h2 class="ticket-title">${t.num}. ${esc(t.title)}</h2>
              ${t.sourceNote ? `<p class="ticket-source">${esc(t.sourceNote)}</p>` : ''}
              <div class="ticket-actions-bar">
                <button class="btn btn-primary btn-sm" data-drill-ticket="${t.num}" type="button">
                  🎯 Потренировать Билет ${t.num}
                </button>
                <button class="btn btn-soft btn-sm" data-blitz-mod="${esc(t.moduleId)}" type="button">
                  ⚡ Блиц по разделу
                </button>
                <button class="btn btn-secondary btn-sm" data-read-toggle="${esc(t.id)}" type="button">
                  ${isRead ? '✓ Прочитано (снять)' : 'Отметить прочитанным ✓'}
                </button>
              </div>
            </header>

            <div class="ticket-body">
              ${t.html}
            </div>

            <footer class="ticket-foot">
              <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                <button class="btn btn-primary" data-drill-ticket="${t.num}" type="button">
                  🎯 Проверить себя по Билету ${t.num} →
                </button>
                <button class="btn btn-secondary" data-read-toggle="${esc(t.id)}" type="button">
                  ${isRead ? '✓ Билет прочитан' : 'Отметить как прочитанный ✓'}
                </button>
              </div>
              ${!showAll && !q ? `
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  ${prevT ? `<button class="link-btn" data-pick-ticket="${prevT.num}" type="button">← Билет ${prevT.num}</button>` : ''}
                  ${nextT ? `<button class="link-btn" data-pick-ticket="${nextT.num}" type="button">Билет ${nextT.num} →</button>` : ''}
                </div>
              ` : ''}
            </footer>
          </article>
        `;
      }).join('')}

      ${ticketsToRender.length === 0 ? `
        <div class="builder-card" style="text-align:center;padding:36px 20px;">
          <p class="section-hint">По запросу «${esc(uiState.readerQuery)}» ничего не найдено. Попробуйте другой термин.</p>
        </div>
      ` : ''}
    </div>
  `;

  root.querySelector('#reader-toggle-all')?.addEventListener('click', () => {
    uiState.readerShowAll = !uiState.readerShowAll;
    onRerender();
  });

  const searchInput = root.querySelector('#reader-search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      uiState.readerQuery = e.target.value;
      const pos = e.target.selectionStart;
      onRerender();
      const refreshed = root.querySelector('#reader-search');
      if (refreshed) {
        refreshed.focus();
        refreshed.setSelectionRange(pos, pos);
      }
    });
  }

  root.querySelectorAll('[data-pick-ticket]').forEach(btn => {
    btn.addEventListener('click', () => {
      uiState.readerTicketNum = Number(btn.dataset.pickTicket);
      uiState.readerShowAll = false;
      onRerender();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  root.querySelectorAll('[data-read-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const nowRead = toggleReadTicket(state, subject, btn.dataset.readToggle);
      showToast(nowRead ? 'Билет отмечен как прочитанный' : 'Отметка снята');
      onRerender();
    });
  });

  root.querySelectorAll('[data-drill-ticket]').forEach(btn => {
    btn.addEventListener('click', () => {
      const num = Number(btn.dataset.drillTicket);
      const t = tickets.find(x => x.num === num);
      const qCount = subject.questions.filter(item => item.ticketNum === num).length;
      const shortTitle = t && t.title.length > 38 ? t.title.slice(0, 38).replace(/\s+\S*$/, '') + '…' : (t ? t.title : '');
      startSession({
        ticketNum: num,
        count: Math.min(12, Math.max(6, qCount + 1)),
        mode: 'study',
        includeMatch: true,
        title: `Билет ${num}: ${shortTitle}`
      });
    });
  });

  root.querySelectorAll('[data-blitz-mod]').forEach(btn => {
    btn.addEventListener('click', () => {
      const modId = btn.dataset.blitzMod;
      startSession({
        moduleIds: [modId],
        count: 10,
        mode: 'study',
        includeMatch: false,
        title: 'Блиц по разделу'
      });
    });
  });
}
