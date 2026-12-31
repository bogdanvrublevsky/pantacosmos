# Этот файл берёт содержимое каталога /lib (html и md файлы) и собирает lib/index.md
# Сохраняя структуру каталогов, делает список всех страниц в формате
# - [Название](ссылка)
# Название берётся из <title> (html) или первого заголовка "# " (md), иначе — из имени файла.
# Порядок элементов в каталоге можно задать файлом .order (см. sorted_entries).
# Файл lib/index.md используется lib/index.html для формирования навигации в сайдбаре.

import re
from html import unescape
from pathlib import Path
from urllib.parse import quote

LIB = Path(__file__).parent
OUTPUT = LIB / "index.md"
EXTENSIONS = {".md", ".html"}
ORDER_FILE = ".order"


def get_title(path: Path) -> str:
    text = path.read_text(encoding="utf-8", errors="ignore")
    if path.suffix == ".html":
        match = re.search(r"<title>(.*?)</title>", text, re.IGNORECASE | re.DOTALL)
        if match:
            return unescape(match.group(1)).strip()
    else:
        match = re.search(r"^#\s+(.+)$", text, re.MULTILINE)
        if match:
            return match.group(1).strip()
    return path.stem.replace("_", " ").replace("-", " ")


def sorted_entries(directory: Path) -> list[Path]:
    # Порядок задаётся необязательным файлом .order в каталоге: по одному имени файла/папки на строку.
    # Строка с "!" в начале скрывает элемент из оглавления (сам файл остаётся доступен по прямой ссылке).
    # Не перечисленные в нём элементы идут следом: сначала папки, потом файлы, по алфавиту.
    order_file = directory / ORDER_FILE
    order = order_file.read_text(encoding="utf-8").split("\n") if order_file.exists() else []
    names = [name.strip() for name in order if name.strip()]
    hidden = {name[1:].strip() for name in names if name.startswith("!")}
    rank = {name: i for i, name in enumerate(names)}
    return sorted((p for p in directory.iterdir() if p.name not in hidden),
                  key=lambda p: (rank.get(p.name, len(rank)), p.is_file(), p.name.lower()))


def build(directory: Path, depth: int = 0) -> list[str]:
    lines = []
    indent = "  " * depth
    for entry in sorted_entries(directory):
        if entry == OUTPUT:
            continue
        if entry.is_dir():
            children = build(entry, depth + 1)
            if children:
                lines.append(f"{indent}- {entry.name}")
                lines.extend(children)
        elif entry.suffix.lower() in EXTENSIONS:
            link = quote(entry.relative_to(LIB).as_posix())
            lines.append(f"{indent}- [{get_title(entry)}]({link})")
    return lines


if __name__ == "__main__":
    OUTPUT.write_text("\n".join(build(LIB)) + "\n", encoding="utf-8")
    print(f"index.md: {OUTPUT}")
