<div align="center">

<img src="build/icon.png" width="120" alt="Adwa" />

# Adwa

**Красивый мобильный браузер для Adwaita / Phosh (GNOME Mobile).**

Скорость Chromium, внешний вид GNOME, управление пальцем.

</div>

---

Adwa — это браузер для Linux-телефонов (Phosh, GNOME Mobile, PureOS, ALT Mobile и др.).
Он рассчитан на сенсорный экран и повторяет язык дизайна Adwaita: крупные элементы,
плавные листы снизу, аккуратная типографика, светлая и тёмная темы `prefers-color-scheme`.

## Возможности

- **Chromium-движок** — современный веб, WebGL, видео, сервис-воркеры.
- **Adwaita UI** — верхняя адресная строка-капсула, нижняя панель действий, листы меню.
- **Вкладки** — сетка вкладок с миниатюрами страниц, приватные вкладки в отдельной сессии.
- **Блокировщик рекламы и трекеров** — Ghostery/AdGuard-фильтры, включён по умолчанию.
- **Режим чтения** — чистый текст статьи через Mozilla Readability.
- **Стартовая страница** — часы, поиск, часто посещаемые сайты, недавние.
- **Жесты** — свайп от левого края назад, от правого — вперёд, потянуть вниз — обновить.
- **Поиск по странице**, история, закладки, загрузки, восстановление сессии.
- **Свои страницы ошибок** — по-русски и с понятным действием.

## Скриншоты

<p align="center">
  <img src="build/screenshot-tabs.png" width="24%" alt="Вкладки" />
  <img src="build/screenshot-omnibox.png" width="24%" alt="Адресная строка" />
  <img src="build/screenshot-menu.png" width="24%" alt="Меню" />
  <img src="build/screenshot-error.png" width="24%" alt="Ошибка" />
</p>

## Установка

Готовые пакеты для **aarch64** собираются в GitHub Actions и выкладываются в
[Releases](../../releases).

### AppImage (универсально)

```sh
chmod +x Adwa-*.AppImage
./Adwa-*.AppImage
```

### deb (Debian / Ubuntu / PureOS)

```sh
sudo apt install ./adwa_*.deb
adwa-browser
```

### rpm (Fedora / ALT)

```sh
sudo rpm -i adwa-*.rpm
adwa-browser
```

> Сборки запускают движок с `--no-sandbox`: в пакетах нет setuid-хелпера
> `chrome-sandbox`. Чтобы вернуть строгую изоляцию, выполните в каталоге установки
> (`/opt/Adwa`) `sudo chown root:root chrome-sandbox && sudo chmod 4755 chrome-sandbox`
> и уберите флаг из `.desktop`-файла.

## Сборка

Локально:

```sh
npm ci
npm start                       # запуск из исходников
npm run dist                    # AppImage + deb + rpm для arm64 в dist/
```

В облаке: при каждом push в `main` GitHub Actions собирает пакеты и прикладывает
их как артефакты, а при теге `v*` — публикует релиз.

## Почему Electron, а не сборка Chromium из исходников?

Полная сборка Chromium требует 60–100 ГБ диска и много часов CPU. Раннеры
GitHub Actions дают ~14 ГБ диска и рабочий лимит в 6 часов, поэтому собрать
сам движок там нельзя. Electron — это готовый Chromium (v156 в текущей версии)
плюс обвязка на Node, а всё, что нужно для UX (оболочка браузера), пишется на
HTML/CSS/JS и собирается в пакеты за минуты.

## Структура

```
src/main/      главный процесс: окно, вкладки, сессии, история, закладки, настройки
src/preload/   мосты IPC (оболочка и страницы) + жесты
src/renderer/  интерфейс: index (оболочка), newtab, reader, error, splash
scripts/       генератор иконки
build/         иконка и скриншоты
.github/       CI: сборка arm64-пакетов и релизы
```

## Лицензия

MIT. См. [LICENSE](LICENSE).

Chromium © The Chromium Authors, Electron © OpenJS Foundation — по лицензии MIT.
