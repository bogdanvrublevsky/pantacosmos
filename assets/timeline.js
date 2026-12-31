// Рендер хронологии (timeline.md)
// Формат строки события: "дата | описание | теги", все три поля обязательны, теги через запятую или пробел.
// Строки, начинающиеся с "#", — заголовки (например "# Хронология" или "## Эпоха до Времени").

// Разбивает текст файла на массив записей, пустые строки пропускаются:
// { type: 'heading', level, text }, { type: 'event', date, description, tags } или { type: 'error', line, text, message }
function parseTimeline(text) {
    return text.split(/\r?\n/)
        .map((line, i) => ({ text: line.trim(), line: i + 1 }))
        .filter(({ text }) => text)
        .map(({ text, line }) => {
            const heading = text.match(/^(#{1,6})\s+(.+)$/);
            if (heading) return { type: 'heading', level: heading[1].length, text: heading[2] };
            const error = message => ({ type: 'error', line, text, message });

            const parts = text.split('|').map(part => part.trim());
            if (parts.length !== 3) return error('нужно ровно три поля: «дата | описание | теги»');
            const [date, description, tagList] = parts;
            const tags = tagList.split(/[\s,]+/).filter(Boolean);
            const missing = [!date && 'дата', !description && 'описание', !tags.length && 'теги'].filter(Boolean);
            if (missing.length) return error(`не заполнено: ${missing.join(', ')}`);
            return { type: 'event', date, description, tags };
        });
}

// Пока просто выводит каждое событие отдельным абзацем; ошибки разметки — списком над хронологией
function renderTimeline(text) {
    const entries = parseTimeline(text);
    console.log('timeline', entries);

    const errors = entries.filter(e => e.type === 'error');
    const errorNote = errors.length ? `
        <div class="note">
            <span class="note-label">Ошибки в разметке хронологии: ${errors.length}</span>
            ${errors.map(e => `<p><b>Строка ${e.line}</b> — ${e.message}: <span class="mono">${escapeHtml(e.text)}</span></p>`).join('')}
        </div>` : '';

    // Идущие подряд события собираются в один список <ol class="timeline">, заголовки его разрывают
    let body = '';
    let inList = false;
    for (const e of entries) {
        if (e.type === 'heading') {
            if (inList) body += '</ol>';
            inList = false;
            body += `<h${e.level}>${marked.parseInline(e.text)}</h${e.level}>`;
        } else if (e.type === 'event') {
            if (!inList) body += '<ol class="timeline">';
            inList = true;
            body += `<li class="timeline-event">
                <span class="timeline-date">${escapeHtml(e.date)}</span>
                <span class="timeline-description">${marked.parseInline(e.description)}</span>
                <span class="timeline-tags">${e.tags.map(tag => `<span class="pill">${escapeHtml(tag)}</span>`).join('')}</span>
            </li>`;
        }
    }
    if (inList) body += '</ol>';

    // Ошибки показываем сразу под заголовком страницы, а если его нет — в самом начале
    return body.includes('</h1>') ? body.replace('</h1>', `</h1>${errorNote}`) : errorNote + body;
}

function escapeHtml(text) {
    return text.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
}
