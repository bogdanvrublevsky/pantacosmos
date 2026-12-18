const toc = document.getElementById('toc');
const content = document.getElementById('content');
// Корневой каталог библиотеки: все пути страниц считаются от него и в адресе он не показывается
const ROOT = 'lib/';
const base = new URL(ROOT, location.href);
// Каталог внутриигровых текстов внутри ROOT
const SCROLLS = 'Свитки/';

// Кнопка «Оглавление» на узких экранах
const sidebar = document.getElementById('sidebar');
const menuToggle = document.getElementById('menu-toggle');

function setMenuOpen(open) {
    sidebar.classList.toggle('open', open);
    menuToggle.setAttribute('aria-expanded', open);
}

menuToggle.addEventListener('click', () => setMenuOpen(!sidebar.classList.contains('open')));

// Открытое меню лежит поверх страницы: нажатие мимо него или Escape его закрывает
document.addEventListener('click', e => {
    if (!sidebar.contains(e.target)) setMenuOpen(false);
});
document.addEventListener('keydown', e => {
    if (e.key === 'Escape') setMenuOpen(false);
});

// Состояние сайдбара хранится в localStorage; если хранилище недоступно, всё работает без него
const store = {
    get(key, fallback) {
        try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
    },
    set(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch { }
    },
};

// Сворачивание сайдбара на десктопе
const collapseToggle = document.getElementById('sidebar-collapse');

function setCollapsed(collapsed) {
    document.body.classList.toggle('sidebar-collapsed', collapsed);
    collapseToggle.textContent = collapsed ? '»' : '«';
    collapseToggle.title = collapsed ? 'Развернуть оглавление' : 'Свернуть оглавление';
    collapseToggle.setAttribute('aria-label', collapseToggle.title);
    collapseToggle.setAttribute('aria-expanded', !collapsed);
    store.set('sidebarCollapsed', collapsed);
}

collapseToggle.addEventListener('click', () => setCollapsed(!document.body.classList.contains('sidebar-collapsed')));
setCollapsed(store.get('sidebarCollapsed', false));

// Тема оформления: значения в списке соответствуют html[data-theme] в themes.css
const themeSelect = document.getElementById('theme-select');

function setTheme(theme) {
    // Неизвестное сохранённое значение (например, удалённая тема) заменяем первой темой списка
    themeSelect.value = theme;
    if (themeSelect.selectedIndex < 0) themeSelect.selectedIndex = 0;
    document.documentElement.dataset.theme = themeSelect.value;
}

themeSelect.addEventListener('change', () => {
    setTheme(themeSelect.value);
    store.set('theme', themeSelect.value);
});
setTheme(store.get('theme', 'folio'));

// Особые рендеры по имени файла: принимают текст файла и возвращают HTML
const renderers = {
    'timeline.md': renderTimeline,
};

// Путь страницы относительно ROOT, например "races.md"
const currentPage = () => new URLSearchParams(location.search).get('page');

// Превращает ссылку в путь внутри ROOT или null для внешних.
// Ссылки из содержимого страницы считаются от этой страницы, ссылки сайдбара — от index.html
function toPage(href, from) {
    const url = new URL(href, from ? new URL(from, base) : location.href);
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return null;
    const path = decodeURIComponent(url.pathname.slice(base.pathname.length));
    return /\.(md|html)$/i.test(path) ? { path, hash: url.hash } : null;
}

// Без ?page= открываем первую страницу из содержания
const defaultPage = () => {
    const first = toc.querySelector('a');
    return first && toPage(first.getAttribute('href'))?.path;
};

async function loadToc() {
    const res = await fetch('index.md');
    toc.innerHTML = marked.parse(await res.text());
    makeFolders();
}

// Пункты с вложенным списком (папки) превращаем в сворачиваемые <details>, по умолчанию закрытые
function makeFolders() {
    toc.querySelectorAll('li').forEach(li => {
        const list = li.querySelector(':scope > ul');
        if (!list) return;
        const details = document.createElement('details');
        const summary = document.createElement('summary');
        while (li.firstChild !== list) summary.append(li.firstChild);
        details.append(summary, list);
        li.append(details);
    });

    // Открытые папки запоминаются по пути из их названий, например "Энциклопедия/История"
    const folders = [...toc.querySelectorAll('details')];
    folders.forEach(d => d.dataset.folder = folderPath(d));
    const open = new Set(store.get('openFolders', []));
    folders.forEach(d => d.open = open.has(d.dataset.folder));
    // toggle не всплывает, поэтому слушаем на этапе погружения
    toc.addEventListener('toggle', () => {
        store.set('openFolders', folders.filter(d => d.open).map(d => d.dataset.folder));
    }, true);
}

function folderPath(details) {
    const names = [];
    for (let d = details; d; d = d.parentElement.closest('details')) {
        names.unshift(d.querySelector(':scope > summary').textContent.trim());
    }
    return names.join('/');
}

async function loadPage(path, hash) {
    path ||= defaultPage();
    if (!path) return;
    const res = await fetch(new URL(encodeURI(path), base));
    if (!res.ok) {
        content.innerHTML = `<p class="summary">Не удалось загрузить «${path}» (${res.status}).</p>`;
        return;
    }
    const text = await res.text();
    const render = renderers[path.split('/').pop()];
    if (render || path.toLowerCase().endsWith('.md')) {
        content.innerHTML = render ? render(text) : marked.parse(text);
        document.title = content.querySelector('h1')?.textContent || 'Библиотека Пантакосма';
    } else {
        const doc = new DOMParser().parseFromString(text, 'text/html');
        content.innerHTML = doc.body.innerHTML;
        document.title = doc.title || 'Библиотека Пантакосма';
    }
    content.dataset.page = path;
    // Внутриигровые тексты оформляются как старые свитки, остальное — как страницы книги
    content.dataset.kind = path.startsWith(SCROLLS) ? 'scroll' : 'article';
    setMenuOpen(false);

    toc.querySelectorAll('a').forEach(a => {
        const active = toPage(a.getAttribute('href'))?.path === path;
        a.classList.toggle('active', active);
        // Раскрываем папки, в которых лежит открытая страница
        if (active) for (let d = a.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
    });

    const target = hash && document.getElementById(decodeURIComponent(hash.slice(1)));
    target ? target.scrollIntoView() : window.scrollTo(0, 0);
}

function navigate(path, hash) {
    const url = `?page=${encodeURIComponent(path)}${hash || ''}`;
    history.pushState(null, '', url);
    loadPage(path, hash);
}

// Ссылки на .md/.html внутри проекта открываем здесь же, якоря и внешние ссылки — как обычно
document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || a.target === '_blank') return;
    const href = a.getAttribute('href');
    if (href.startsWith('#')) return;
    const from = content.contains(a) ? content.dataset.page : '';
    const page = toPage(href, from);
    if (!page) return;
    e.preventDefault();
    navigate(page.path, page.hash);
});

window.addEventListener('popstate', () => {
    // Переход по якорю внутри уже открытой страницы браузер обработает сам
    if ((currentPage() || defaultPage()) === content.dataset.page) return;
    loadPage(currentPage(), location.hash);
});

loadToc().then(() => loadPage(currentPage(), location.hash));
