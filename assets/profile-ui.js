const sidebar = document.getElementById('sidebar');
const menuToggle = document.getElementById('menu-toggle');
const collapseToggle = document.getElementById('sidebar-collapse');
const themeSelect = document.getElementById('theme-select');

function readSetting(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

function writeSetting(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { }
}

function setMenuOpen(open) {
    sidebar.classList.toggle('open', open);
    menuToggle.setAttribute('aria-expanded', open);
}

menuToggle.addEventListener('click', () => setMenuOpen(!sidebar.classList.contains('open')));
document.addEventListener('click', event => {
    if (!sidebar.contains(event.target)) setMenuOpen(false);
});
document.addEventListener('keydown', event => {
    if (event.key === 'Escape') setMenuOpen(false);
});

function setCollapsed(collapsed) {
    document.body.classList.toggle('sidebar-collapsed', collapsed);
    collapseToggle.textContent = collapsed ? '»' : '«';
    collapseToggle.title = collapsed ? 'Развернуть сайдбар' : 'Свернуть сайдбар';
    collapseToggle.setAttribute('aria-label', collapseToggle.title);
    collapseToggle.setAttribute('aria-expanded', !collapsed);
    writeSetting('sidebarCollapsed', collapsed);
}

collapseToggle.addEventListener('click', () => setCollapsed(!document.body.classList.contains('sidebar-collapsed')));
setCollapsed(readSetting('sidebarCollapsed', false));

function setTheme(theme) {
    themeSelect.value = theme;
    if (themeSelect.selectedIndex < 0) themeSelect.selectedIndex = 0;
    document.documentElement.dataset.theme = themeSelect.value;
}

themeSelect.addEventListener('change', () => {
    setTheme(themeSelect.value);
    writeSetting('theme', themeSelect.value);
});
setTheme(readSetting('theme', 'folio'));
