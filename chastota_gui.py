#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Панель управления «Частота 99.1» — полноценный GUI на PySide6.

Читает и редактирует data.json в папке сайта, публикует напрямую:
  - сохраняет data.json,
  - запускает deploy.cmd (git add -A / commit / push) в папке сайта.

Запуск:  python chastota_gui.py
"""
import os
import sys
import json
import subprocess
import webbrowser

from PySide6.QtCore import Qt, Signal, QObject, QRunnable, QThreadPool, Slot
from PySide6.QtWidgets import (
    QApplication, QMainWindow, QWidget, QVBoxLayout, QHBoxLayout,
    QTabWidget, QScrollArea, QGroupBox, QFormLayout, QLineEdit, QTextEdit,
    QPushButton, QLabel, QListWidget, QListWidgetItem, QSplitter, QMessageBox,
    QSplitter, QPlainTextEdit, QListWidget,
)

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(ROOT, "data.json")
DEPLOY = os.path.join(ROOT, "deploy.cmd")


def load_data():
    """Читает data.json, возвращая dict с заполненными разделами."""
    try:
        with open(DATA_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
    except Exception:
        return {"stories": [], "texts": [], "posts": [], "index": {},
                "about": {}, "programs": {}, "contact": {},
                "footer_text": "", "footer_text_en": ""}
    defaults = {
        "stories": [], "texts": [], "posts": [],
        "index": {}, "about": {}, "programs": {}, "contact": {},
        "footer_text": "", "footer_text_en": ""
    }
    for k, v in defaults.items():
        if k not in data:
            data[k] = v
        elif k in ("stories", "texts", "posts") and not isinstance(data[k], list):
            data[k] = []
        elif k in ("index", "about", "programs", "contact") and not isinstance(data[k], dict):
            data[k] = {}
    return data


class CardList(QWidget):
    """Вертикальный список редактируемых карточек с кнопками Удалить и Добавить."""

    def __init__(self, fields, add_label="Добавить"):
        """
        fields: список dict {key, label, area(bool — многострочное)}.
        """
        super().__init__()
        self.fields = fields
        self.add_label = add_label
        self.records = []

        lay = QVBoxLayout(self)
        lay.setContentsMargins(0, 0, 0, 0)
        self.list = QListWidget()
        lay.addWidget(self.list)

        row = QHBoxLayout()
        self.add_btn = QPushButton("+ " + add_label)
        self.add_btn.clicked.connect(self.add_record)
        row.addWidget(self.add_btn)
        row.addStretch(1)
        lay.addLayout(row)

    def set_records(self, records):
        self.records = records
        self.reload()

    def add_record(self):
        self.records.append({f["key"]: "" for f in self.fields})
        self.reload()
        self.list.setCurrentRow(len(self.records) - 1)

    def reload(self):
        self.list.blockSignals(True)
        self.list.clear()
        for i, rec in enumerate(self.records):
            name = rec.get("title") or rec.get("name") or ("Элемент %d" % (i + 1))
            item = QListWidgetItem(str(i + 1) + ". " + name)
            item.setData(Qt.UserRole, i)
            self.list.addItem(item)
        self.list.blockSignals(False)

    def export(self):
        return self.records

    def remove_current(self):
        row = self.list.currentRow()
        if row < 0 or not self.records:
            return
        self.records.pop(row)
        self.reload()


class CardEditor(QWidget):
    """Форма редактирования полей + список карточек (Истории/Тексты/Посты/Колонки/Прогр.)."""

    def __init__(self, title, fields, add_label="Добавить"):
        super().__init__()
        outer = QHBoxLayout(self)

        self.list_widget = CardList(fields, add_label)
        self.list_widget.list.currentRowChanged.connect(self.show_record)

        right = QWidget()
        right_lay = QVBoxLayout(right)
        right_lay.setContentsMargins(0, 0, 0, 0)

        self.form = QFormLayout()
        self.inputs = {}
        for f in fields:
            if f.get("area"):
                w = QTextEdit()
                w.setAcceptRichText(False)
                w.setMinimumHeight(100)
            else:
                w = QLineEdit()
            self.inputs[f["key"]] = w
            self.form.addRow(f["label"] + ":", w)

        remove_btn = QPushButton("Удалить выбранную")
        remove_btn.clicked.connect(self.list_widget.remove_current)
        right_lay.addLayout(self.form)
        right_lay.addWidget(remove_btn)
        right_lay.addStretch(1)

        split = QSplitter()
        split.addWidget(self.list_widget)
        split.addWidget(right)
        split.setSizes([220, 480])
        outer.addWidget(split)

        self._loading = False

    def set_records(self, records):
        self._loading = True
        self.list_widget.set_records(records)
        self._loading = False
        if records:
            self.list_widget.list.setCurrentRow(0)
        else:
            self.clear_form()

    def clear_form(self):
        for f in self.list_widget.fields:
            self.inputs[f["key"]].setText("")

    def show_record(self, row):
        if self._loading or row < 0 or not self.list_widget.records:
            return
        rec = self.list_widget.records[row]
        for f in self.list_widget.fields:
            widget = self.inputs[f["key"]]
            val = rec.get(f["key"], "")
            if f.get("list"):
                if isinstance(val, str):
                    val = val
                elif isinstance(val, list):
                    val = "\n".join(str(x) for x in val)
            if f.get("list"):
                if hasattr(widget, "setPlainText"):
                    widget.setPlainText(val)
                else:
                    widget.setText(val)
            elif hasattr(widget, "setPlainText"):
                widget.setPlainText(val)
            else:
                widget.setText(val)

    def fill_record_from_form(self, rec):
        for f in self.list_widget.fields:
            widget = self.inputs[f["key"]]
            if f.get("list"):
                text = widget.toPlainText() if hasattr(widget, "toPlainText") else widget.text()
                rec[f["key"]] = [x.strip() for x in text.splitlines() if x.strip()]
            elif hasattr(widget, "toPlainText"):
                rec[f["key"]] = widget.toPlainText()
            else:
                rec[f["key"]] = widget.text().strip()

    def export(self):
        # применяем текущую форму к активной записи, затем выгружаем
        row = self.list_widget.list.currentRow()
        if row >= 0 and row < len(self.list_widget.records):
            self.fill_record_from_form(self.list_widget.records[row])
        return self.list_widget.export()


# Реестр типов блоков, доступных для размещения на главной странице.
BLOCK_TYPES = {
    "hero":     "Заставка (главная)",
    "manifest": "Манифест",
    "columns":  "Рубрики-карточки",
    "about":    "О проекте (вступление + рубрики + сериал)",
    "programs": "Программы",
    "contact":  "Контакты",
    "stories":  "Истории",
    "texts":    "Тексты",
    "posts":    "Посты",
}
DEFAULT_LAYOUT = ["hero", "manifest", "columns", "about", "programs",
                  "contact", "stories", "texts", "posts"]

# Пользовательский список-виджет строк блоков.
class BlockListWidget(QListWidget):
    def __init__(self):
        super().__init__()
        self.types = dict(BLOCK_TYPES)

    def set_blocks(self, blocks):
        self.clear()
        for b in blocks:
            label = self.types.get(b, b)
            item = QListWidgetItem(label)
            item.setData(Qt.UserRole, b)
            self.addItem(item)

    def blocks(self):
        out = []
        for i in range(self.count()):
            it = self.item(i)
            out.append(it.data(Qt.UserRole))
        return out


class LayoutEditor(QWidget):
    """Вкладка управления структурой (redirect/порядок блоков) главной страницы."""

    def __init__(self):
        super().__init__()
        self._loading = False
        lay = QVBoxLayout(self)
        info = QLabel(
            "Порядок и набор разделов сайта. Переставляйте, добавляйте или удаляйте целые "
            "блоки — сайт соберётся в том порядке, который указан здесь."
        )
        info.setWordWrap(True)
        lay.addWidget(info)

        self.list_widget = BlockListWidget()
        lay.addWidget(self.list_widget, 1)

        row = QHBoxLayout()
        btn_up = QPushButton("Вверх")
        btn_up.clicked.connect(lambda: self.move_sel(-1))
        btn_down = QPushButton("Вниз")
        btn_down.clicked.connect(lambda: self.move_sel(1))
        btn_del = QPushButton("Удалить")
        btn_del.clicked.connect(self.remove_sel)
        btn_add = QPushButton("Добавить блок")
        btn_add.clicked.connect(self.add_block)
        row.addWidget(btn_up)
        row.addWidget(btn_down)
        row.addWidget(btn_del)
        row.addWidget(btn_add)
        lay.addLayout(row)

        hint = QLabel("Блок «Заставка» обычно идёт первым и не имеет подписи «Раздел».")
        hint.setWordWrap(True)
        hint.setStyleSheet("color:#777")
        lay.addWidget(hint)

    def load_blocks(self, blocks):
        self._loading = True
        self.list_widget.set_blocks(blocks)
        self._loading = False

    def blocks(self):
        return self.list_widget.blocks()

    def move_sel(self, delta):
        row = self.list_widget.currentRow()
        if row < 0:
            return
        new = row + delta
        if new < 0 or new >= self.list_widget.count():
            return
        items = self.list_widget.blocks()
        items[row], items[new] = items[new], items[row]
        self.list_widget.set_blocks(items)
        self.list_widget.setCurrentRow(new)

    def remove_sel(self):
        row = self.list_widget.currentRow()
        if row < 0:
            return
        items = self.list_widget.blocks()
        removed = items.pop(row)
        items = [b for b in items if b != removed]
        self.list_widget.set_blocks(items)
        if items:
            self.list_widget.setCurrentRow(min(row, len(items) - 1))

    def add_block(self):
        avail = [key for key in BLOCK_TYPES
                 if key not in self.list_widget.blocks()]
        if not avail:
            QMessageBox.information(self, "Блоки", "Все типы блоков уже добавлены.")
            return
        from PySide6.QtWidgets import QInputDialog
        labels = {key: BLOCK_TYPES[key] for key in avail}
        label, ok = QInputDialog.getItem(
            self, "Добавить блок", "Выберите тип блока:",
            list(labels.values()), 0, False)
        if not ok:
            return
        key = [k for k, v in labels.items() if v == label][0]
        items = self.list_widget.blocks()
        items.append(key)
        self.list_widget.set_blocks(items)
        self.list_widget.setCurrentRow(len(items) - 1)


class PublishWorker(QRunnable):
    """Запускает deploy.cmd в фоновом потоке и сообщает результат."""

    class Signals(QObject):
        done = Signal(bool, str)

    def __init__(self, root):
        super().__init__()
        self.root = root
        self.signals = PublishWorker.Signals()

    @Slot()
    def run(self):
        try:
            proc = subprocess.run(
                ["cmd.exe", "/c", "deploy.cmd"],
                cwd=self.root, capture_output=True, text=True, timeout=120,
            )
            out = (proc.stdout or "") + (proc.stderr or "")
            ok = proc.returncode == 0
            self.signals.done.emit(ok, out)
        except Exception as e:  # noqa: BLE001
            self.signals.done.emit(False, "Ошибка запуска: " + str(e))


class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("Частота 99.1 — редактор")
        self.resize(1000, 760)

        self.data = load_data()
        self.pool = QThreadPool(self)

        central = QWidget()
        self.setCentralWidget(central)
        root_lay = QVBoxLayout(central)

        # Верхняя панель
        top = QHBoxLayout()
        title = QLabel("Панель управления «Частота 99.1»")
        title.setStyleSheet("font-size:16px;font-weight:bold;")
        top.addWidget(title)
        top.addStretch(1)
        self.save_btn = QPushButton("Сохранить и опубликовать")
        self.save_btn.clicked.connect(self.save_and_publish)
        top.addWidget(self.save_btn)
        self.site_btn = QPushButton("Открыть сайт")
        self.site_btn.clicked.connect(self.open_site)
        top.addWidget(self.site_btn)
        root_lay.addLayout(top)

        self.status_lbl = QLabel("Готов к работе.")
        self.status_lbl.setStyleSheet("color:#4a6")
        root_lay.addWidget(self.status_lbl)

        # Вкладки
        self.tabs = QTabWidget()
        root_lay.addWidget(self.tabs, 1)

        # --- Истории ---
        self.stories_editor = CardEditor(
            "Истории",
            [
                {"key": "title", "label": "Заголовок RU"},
                {"key": "title_en", "label": "Заголовок EN"},
                {"key": "text", "label": "Сокращённый текст RU", "area": True},
                {"key": "text_en", "label": "Сокращённый текст EN", "area": True},
                {"key": "text_full", "label": "Полный текст RU", "area": True},
                {"key": "text_full_en", "label": "Полный текст EN", "area": True},
            ],
            "Добавить историю",
        )
        self.tabs.addTab(self.stories_editor, "Истории")

        # --- Тексты ---
        self.texts_editor = CardEditor(
            "Тексты",
            [
                {"key": "title", "label": "Заголовок RU"},
                {"key": "title_en", "label": "Заголовок EN"},
                {"key": "text", "label": "Текст RU", "area": True},
                {"key": "text_en", "label": "Текст EN", "area": True},
            ],
            "Добавить текст",
        )
        self.tabs.addTab(self.texts_editor, "Тексты")

        # --- Посты ---
        self.posts_editor = CardEditor(
            "Посты",
            [
                {"key": "title", "label": "Заголовок RU"},
                {"key": "title_en", "label": "Заголовок EN"},
                {"key": "text", "label": "Текст RU", "area": True},
                {"key": "text_en", "label": "Текст EN", "area": True},
            ],
            "Добавить пост",
        )
        self.tabs.addTab(self.posts_editor, "Посты")

        # --- Главная ---
        self.tabs.addTab(self.build_text_fields_tab("index", "Главная", {
            "hero_freq": "Плашка RU",
            "hero_freq_en": "Плашка EN",
            "hero_title": "Заголовок RU",
            "hero_title_en": "Заголовок EN",
            "hero_lede": "Подзаголовок RU",
            "hero_lede_en": "Подзаголовок EN",
            "btn_stories": "Кнопка Истории RU",
            "btn_stories_en": "Кнопка Истории EN",
            "btn_programs": "Кнопка Программы RU",
            "btn_programs_en": "Кнопка Программы EN",
            "manifest_kicker": "Плашка манифеста RU",
            "manifest_kicker_en": "Плашка манифеста EN",
            "manifest_title": "Заголовок манифеста RU",
            "manifest_title_en": "Заголовок манифеста EN",
            "manifest_lead": "Вступление RU",
            "manifest_lead_en": "Вступление EN",
            "manifest_gold1": "Золотая фраза 1 RU",
            "manifest_gold1_en": "Золотая фраза 1 EN",
            "manifest_gold2": "Золотая фраза 2 RU",
            "manifest_gold2_en": "Золотая фраза 2 EN",
            "manifest_quote": "Цитата RU",
            "manifest_quote_en": "Цитата EN",
            "columns_kicker": "Плашка рубрик RU",
            "columns_kicker_en": "Плашка рубрик EN",
            "columns_title": "Заголовок рубрик RU",
            "columns_title_en": "Заголовок рубрик EN",
        }, area_keys={"hero_lede", "hero_lede_en", "manifest_lead", "manifest_lead_en",
                     "manifest_quote", "manifest_quote_en"}), "Главная")

        # --- О проекте ---
        self.tabs.addTab(self.build_text_fields_tab("about", "О проекте", {
            "hero_freq": "Плашка RU",
            "hero_freq_en": "Плашка EN",
            "hero_title": "Заголовок RU",
            "hero_title_en": "Заголовок EN",
            "hero_lede": "Подзаголовок RU",
            "hero_lede_en": "Подзаголовок EN",
            "intro_kicker": "Плашка RU",
            "intro_kicker_en": "Плашка EN",
            "intro_title": "Заголовок RU",
            "intro_title_en": "Заголовок EN",
            "intro_p1": "Абзац 1 RU",
            "intro_p1_en": "Абзац 1 EN",
            "intro_p2": "Абзац 2 RU",
            "intro_p2_en": "Абзац 2 EN",
            "columns_kicker": "Плашка рубрик RU",
            "columns_kicker_en": "Плашка рубрик EN",
            "columns_title": "Заголовок рубрик RU",
            "columns_title_en": "Заголовок рубрик EN",
            "serial_kicker": "Плашка сериала RU",
            "serial_kicker_en": "Плашка сериала EN",
            "serial_title": "Заголовок сериала RU",
            "serial_title_en": "Заголовок сериала EN",
            "serial_lead": "Текст сериала RU",
            "serial_lead_en": "Текст сериала EN",
            "serial_quote": "Цитата RU",
            "serial_quote_en": "Цитата EN",
        }, area_keys={"hero_lede", "hero_lede_en", "intro_p1", "intro_p1_en", "intro_p2",
                     "intro_p2_en", "serial_lead", "serial_lead_en", "serial_quote",
                     "serial_quote_en"}), "О проекте")

        # --- Программы ---
        self.programs_editor = CardEditor(
            "Программы",
            [
                {"key": "pill", "label": "Плашка RU"},
                {"key": "pill_en", "label": "Плашка EN"},
                {"key": "name", "label": "Название"},
                {"key": "tagline", "label": "Слоган RU", "area": True},
                {"key": "tagline_en", "label": "Слоган EN", "area": True},
                {"key": "body", "label": "Описание RU", "area": True},
                {"key": "body_en", "label": "Описание EN", "area": True},
                {"key": "features", "label": "Функции RU (по строчке)", "area": True, "list": True},
                {"key": "features_en", "label": "Функции EN (по строчке)", "area": True, "list": True},
                {"key": "price", "label": "Цена RU"},
                {"key": "price_en", "label": "Цена EN"},
                {"key": "call", "label": "Кнопка RU"},
                {"key": "call_en", "label": "Кнопка EN"},
            ],
            "Добавить программу",
        )
        self.tabs.addTab(self.programs_editor, "Программы")

        # --- Контакты ---
        self.tabs.addTab(self.build_text_fields_tab("contact", "Контакты", {
            "hero_freq": "Плашка RU",
            "hero_freq_en": "Плашка EN",
            "hero_title": "Заголовок RU",
            "hero_title_en": "Заголовок EN",
            "hero_lede": "Подзаголовок RU",
            "hero_lede_en": "Подзаголовок EN",
            "card1_title": "Карточка 1 заголовок RU",
            "card1_title_en": "Карточка 1 заголовок EN",
            "card1_text": "Карточка 1 текст RU",
            "card1_text_en": "Карточка 1 текст EN",
            "card1_email": "Карточка 1 email",
            "card2_title": "Карточка 2 заголовок RU",
            "card2_title_en": "Карточка 2 заголовок EN",
            "card2_text": "Карточка 2 текст RU",
            "card2_text_en": "Карточка 2 текст EN",
            "card2_email": "Карточка 2 email",
            "form_kicker": "Плашка формы RU",
            "form_kicker_en": "Плашка формы EN",
            "form_name": "Метка имени RU",
            "form_name_en": "Метка имени EN",
            "form_email": "Метка email",
            "form_msg": "Метка сообщения RU",
            "form_msg_en": "Метка сообщения EN",
            "form_btn": "Кнопка RU",
            "form_btn_en": "Кнопка EN",
            "form_note": "Подтверждение RU",
            "form_note_en": "Подтверждение EN",
        }, area_keys={"hero_lede", "hero_lede_en", "card1_text", "card1_text_en",
                     "card2_text", "card2_text_en", "form_note", "form_note_en"}), "Контакты")

        # --- Подвал ---
        footer_tab = self.build_text_fields_tab(
            "_footer", "Подвал",
            {"footer_text": "Текст RU", "footer_text_en": "Текст EN"},
            area_keys={"footer_text", "footer_text_en"},
        )
        self.tabs.addTab(footer_tab, "Подвал")

        # --- Структура ---
        self.layout_editor = LayoutEditor()
        self.tabs.addTab(self.layout_editor, "Структура")

        self.log = QPlainTextEdit()
        self.log.setReadOnly(True)
        self.log.setMaximumHeight(140)
        root_lay.addWidget(self.log)

        self.load_into_ui()

    def build_text_fields_tab(self, section, title, fields, area_keys=()):
        """Простая вкладка с текстовыми полями (без списка карточек)."""
        w = QWidget()
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        content = QWidget()
        form = QFormLayout(content)
        inputs = {}
        for key, label in fields.items():
            if key in area_keys:
                inp = QTextEdit()
                inp.setAcceptRichText(False)
                inp.setMinimumHeight(100)
            else:
                inp = QLineEdit()
            inputs[key] = inp
            form.addRow(label + ":", inp)
        scroll.setWidget(content)
        lay = QVBoxLayout(w)
        lay.addWidget(scroll)
        w._inputs = inputs
        w._section = section
        return w

    def load_into_ui(self):
        """Заполняет все вкладки текущими данными."""
        self.stories_editor.set_records(self.data["stories"])
        self.texts_editor.set_records(self.data["texts"])
        self.posts_editor.set_records(self.data["posts"])

        self.programs_editor.set_records([dict(p) for p in self.data["programs"].get("programs", [])])

        # колонки главной и about
        # (для простоты колонки хранятся в отдельных вкладках-списках не выводим — оставляем текстовые поля верхнего уровня)

        # Текстовые вкладки
        for i in range(self.tabs.count()):
            w = self.tabs.widget(i)
            if getattr(w, "_section", None):
                section = w._section
                src = self.data if section == "_footer" else self.data.get(section, {})
                self._fill_form_widget(w, src)

        self.layout_editor.load_blocks(self.data.get("layout") or DEFAULT_LAYOUT)

    def _fill_form_widget(self, w, src):
        for key, inp in w._inputs.items():
            val = src.get(key, "")
            if hasattr(inp, "setPlainText"):
                inp.setPlainText(val)
            else:
                inp.setText(str(val))

    def collect_data(self):
        """Переносит значение всех полей обратно в self.data."""
        self.data["layout"] = self.layout_editor.blocks()
        # списки
        self.data["stories"] = self.stories_editor.export()
        self.data["texts"] = self.texts_editor.export()
        self.data["posts"] = self.posts_editor.export()

        # программы (features из многострочных полей -> списки)
        progs = self.programs_editor.export()
        for p in progs:
            for k in ("features", "features_en"):
                text = p.get(k, "")
                if isinstance(text, str):
                    p[k] = [x.strip() for x in text.splitlines() if x.strip()]
        self.data["programs"]["programs"] = progs

        # текстовые вкладки
        for i in range(self.tabs.count()):
            w = self.tabs.widget(i)
            if getattr(w, "_section", None):
                section = w._section
                target = self.data if section == "_footer" else self.data[section]
                for key, inp in w._inputs.items():
                    target[key] = inp.toPlainText() if hasattr(inp, "toPlainText") else inp.text().strip()

        # колонки главной и about оставляем как есть (не редактируются в этой версии списка)
        return self.data

    def save_and_publish(self):
        try:
            self.collect_data()
            with open(DATA_FILE, "w", encoding="utf-8") as f:
                json.dump(self.data, f, ensure_ascii=False, indent=2)
        except Exception as e:  # noqa: BLE001
            self.log.appendPlainText("Ошибка сохранения data.json: " + str(e))
            QMessageBox.critical(self, "Ошибка", "Не удалось сохранить data.json:\n" + str(e))
            return

        self.log.appendPlainText("data.json сохранён. Запускаю публикацию (deploy.cmd)...")
        self.save_btn.setDisabled(True)
        self.status_lbl.setText("Публикация...")

        worker = PublishWorker(ROOT)
        worker.signals.done.connect(self.on_publish_done)
        self.pool.start(worker)

    @Slot(bool, str)
    def on_publish_done(self, ok, out):
        self.log.appendPlainText(out)
        if ok:
            self.status_lbl.setText("Готово! Изменения на GitHub Pages (через ~1-2 мин).")
            self.log.appendPlainText("=== Публикация завершена успешно ===")
        else:
            self.status_lbl.setText("Ошибка публикации. Смотрите лог.")
            self.log.appendPlainText("=== ОШИБКА ПУБЛИКАЦИИ ===")
        self.save_btn.setDisabled(False)

    def open_site(self):
        webbrowser.open("https://chastota991.github.io/mayak991/")


def main():
    app = QApplication(sys.argv)
    w = MainWindow()
    w.show()
    sys.exit(app.exec())


if __name__ == "__main__":
    main()