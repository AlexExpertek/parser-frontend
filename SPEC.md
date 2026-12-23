# Спецификация frontend-проекта Parser Frontend

**Дата обновления:** 23.12.2026  
**Репозиторий:** `parser-frontend` (`U:\projects\parser\parser-frontend`)  
**Статус:** этап архитектуры, код ещё не начат. Начинать реализацию только по явной команде пользователя.

> Отдельный репозиторий фронтенда для backend-проекта `parser-backend`
> (`U:\projects\parser\parser-backend`). Backend — источник истины по API,
> схемам данных и поведению. Его спецификация — `../parser-backend/SPEC.md`.
>
> **Важно:** не начинать писать код без явной команды пользователя.

---

## 1. Что за продукт

Веб-парсер по сайтам нефтехимической отрасли России. Backend реализован
(ветка `feature/parser-mvp` в `parser-backend`) и умеет:

- обходить сайты по ключевым словам «нефтехимия» и словоформам;
- извлекать товары/страницы: наименование, артикул, e-mail, телефон, описание,
  характеристики, URL, источник, ключевые слова, скоринг;
- сохранять всё в PostgreSQL, ставить задачи через Redis + ARQ worker;
- отдавать REST API и WebSocket-события статуса/прогресса/логов;
- авторизовать администратора по JWT (`admin / admin` по умолчанию);
- экспортировать результаты задачи в CSV/XLSX;
- поддерживать сессии источников с форменным входом (Playwright).

Задача frontend — админ-панель/рабочее место:

- вход администратора;
- запуск парсера (кнопка «Запустить парсер» — запуск всех включённых источников);
- наблюдение за задачей в реальном времени (статус, этапы, прогресс, логи);
- отмена задачи;
- просмотр задач и товаров с фильтрами/поиском/пагинацией;
- просмотр источников;
- экспорт CSV/XLSX (в карточке задачи и в «Товарах»);
- переключение светлой/тёмной темы.

**Текущий объём:** только разделы по парсингу — «Задачи», «Товары», «Источники».
Будущие разделы (RAG-карточки, рассылка/Битрикс24, планировщик) и health-индикатор
backend в текущий объём не входят и в меню не добавляются.

**Этап работы:** сначала делаем дизайн/интерфейс на **моковых данных**, без реального
backend. Все страницы и виджеты используют моковые данные через MSW (REST) и
mock-адаптер WebSocket; переключение на реальный backend — отдельным этапом позже.

---

## 2. Принятые решения

| Решение | Выбор |
|---|---|
| Тип приложения | **SPA** (SSR для закрытой админки не нужен) |
| Фреймворк | **Vue 3** (Vite + TypeScript) |
| UI-библиотека | **Ant Design Vue 4** + `@ant-design/icons-vue`, локаль `ru_RU` |
| Роутинг | Vue Router (актуальная стабильная версия) |
| Серверное состояние | `@tanstack/vue-query` |
| Клиентское состояние | Pinia |
| HTTP-клиент | **axios** (инстанс + interceptor'ы) |
| WebSocket | нативный `WebSocket` + собственный reconnect/backoff |
| Хранение JWT | **`sessionStorage`** (бэкенд при необходимости поправим) |
| Типы API | генерация из OpenAPI backend через `openapi-typescript` |
| TypeScript | **strict** + дополнительные проверки (см. раздел 10) |
| Стили | **SCSS (Dart Sass)**: `scoped lang="scss"` в SFC, `@use`/`@forward` без `@import`; дизайн-токены Ant Design Vue для компонентов + CSS-переменные для своей вёрстки и темы |
| Шрифт | **Inter** (Google Fonts, вариативный, кириллица + латиница), self-host через `@fontsource-variable/inter`; задаётся в `theme.token.fontFamily` и базовом `font-family` |
| Лоадеры | красивые единообразные: Ant Design Vue `Skeleton` / `Spin` / `Progress` + общие `PageLoader`, `TableSkeleton`, `ContentSkeleton` в `shared/ui` |
| Архитектура | FSD-слои: `app → pages → widgets → features → shared` |
| Маршруты | `/tasks`, `/tasks/:id`, `/products`, `/sources`, `/login` |
| Фильтры `/products` | синхронизируются с URL query-параметрами: `run_id`, `source_id`, `q`, `page` |
| Данные на этапе дизайна | **моковые данные везде**: MSW для REST + mock-адаптер WebSocket; переключение на реальный backend через env `VITE_USE_MOCKS` (в dev по умолчанию `true`, позже `false`) |
| Запуск парсера | **минимальный вариант:** кнопка «Запустить парсер» сразу вызывает `POST /runs` с `{}` (все включённые источники), без модалки выбора источников |
| Отмена задачи | REST `POST /runs/{id}/cancel` |
| Экспорт | CSV/XLSX в карточке задачи и **обязательно в «Товарах»** по текущим фильтрам (для «Товаров» нужен endpoint на backend — см. раздел 13) |
| Тема | светлая/тёмная, переключатель в шапке и на логине, стандартный механизм Ant Design Vue; выбор в `localStorage`, при первом входе — системная тема |
| CORS | прямые запросы к API по `VITE_API_URL` / `VITE_WS_URL`, без Vite-прокси; backend CORS настроен на `http://localhost:5173` |
| CI / e2e | пока всё локально: `typecheck`, `lint`, `test` вручную; GitHub Actions и Playwright — позже |
| Рабочая ветка | `feature/frontend-mvp` (ветки `dev` и `feature/frontend-mvp` созданы) |
| Git | коммиты локально, push — только по явной команде пользователя; автор `kavrenuk`; стандартный `.gitignore` добавлен |

---

## 3. Стек и версии (ориентир на 23.12.2026)

- Node.js **26 LTS** (установлен `26.12.1`, линия «Lithium»), npm 11.x
- Vue `3.5.48` (стабильная; `3.6` пока в RC — не используем)
- Vite `8.x`, `@vitejs/plugin-vue`
- `sass` (Dart Sass), `@fontsource-variable/inter`
- TypeScript `7.1.x`, `vue-tsc` `3.4.x`, `@vue/tsconfig` `0.9.x`
- Vue Router `5.x` (проверить совместимость при установке; альтернатива — `4.6.x`)
- Pinia `4.x`
- `@tanstack/vue-query` `5.x`
- `ant-design-vue` `4.2.x`, `@ant-design/icons-vue` `7.x`, `dayjs`
- `axios` `1.23.x`
- `@vueuse/core` `15.x`
- `openapi-typescript` `7.x`
- Vitest `5.x`, `@vue/test-utils` `2.x`, MSW `3.x`
- ESLint `10.x` (flat config), `typescript-eslint` `8.x`, `eslint-plugin-vue` `10.x`, Prettier `3.x`

Конкретные версии фиксируются в `package.json` при создании каркаса.

---

## 4. Страницы и маршруты

| Маршрут | Страница | Доступ | Назначение |
|---|---|---|---|
| `/login` | LoginPage | публичная | Вход по `username/password`, получение JWT, редирект на `/tasks` |
| `/` | — | защищённый | Редирект на `/tasks` |
| `/tasks` | TasksPage | защищённая | Список задач парсинга, статусы, запуск парсера, пагинация |
| `/tasks/:id` | TaskDetailPage | защищённая | Карточка задачи: статус/прогресс/этапы, live-логи по WS, отмена, товары задачи, экспорт CSV/XLSX |
| `/products` | ProductsPage | защищённая | Все товары (результаты парсинга): фильтры `run_id`, `source_id`, поиск `q`, серверная пагинация, таблица, drawer с деталями, экспорт CSV/XLSX по текущим фильтрам |
| `/sources` | SourcesPage | защищённая | Список источников и их параметров (read-only) |
| `*` | NotFoundPage | любая | 404 |

Все страницы, кроме `/login` и 404, обёрнуты в общий `AppLayout` (защищённый
маршрут + меню + шапка). `/login` — отдельный центрированный экран без меню.

### 4.1. Общий layout (AppLayout)

- Боковое меню (или верхняя навигация): **Задачи** (`/tasks`), **Товары** (`/products`), **Источники** (`/sources`). Никаких заглушек будущих разделов сейчас нет.
- Шапка: название раздела/хлебные крошки (при необходимости), имя администратора (`GET /auth/me`), кнопка выхода (очистить токен → `/login`).
- **Переключатель темы** (солнце/луна): светлая/тёмная, через `ConfigProvider` Ant Design Vue (`theme.defaultAlgorithm` / `theme.darkAlgorithm`). Выбор сохраняется в `localStorage`; при первом входе учитывается `prefers-color-scheme`. Тема не влияет на авторизацию.
- Health-индикатора backend в шапке нет.
- Глобальные уведомления Ant Design Vue (`message`/`notification`), глобальная обработка ошибок Vue (`app.config.errorHandler` / `onErrorCaptured`).

### 4.2. LoginPage (`/login`)

- Центрированная карточка: логотип/название «Parser Frontend», форма `username` + `password` (Ant Design Vue `Form`, `Input`, `Input.Password`, `Button`).
- Валидация обязательных полей; состояние загрузки на кнопке; блокировка повторной отправки.
- `POST /auth/login` → `{access_token}` сохраняется в `sessionStorage` (Pinia auth-store + синхронизация с `sessionStorage`), затем загружается `GET /auth/me` и выполняется переход на `/tasks` (или на маршрут, куда пользователь шёл до редиректа).
- Ошибка 401/сети показывается понятным сообщением (например, «Неверный логин или пароль»).
- Если токен уже есть — редирект на `/tasks` (с проверкой токена через `/auth/me`).
- Переключатель темы доступен и на странице входа (небольшая кнопка в углу).

### 4.3. TasksPage (`/tasks`)

- Заголовок «Задачи» и кнопка **«Запустить парсер»**.
- **Запуск парсера — минимальный вариант:** нажатие кнопки сразу вызывает `POST /runs` с `{}` (backend обходит все включённые источники). Модалки/выбора источников нет. На время запроса — загрузка и блокировка кнопки; при `503` — уведомление «Очередь недоступна»; при успехе — переход на `/tasks/{id}`.
- Таблица задач (Ant Design Vue `Table`):
  - `ID` задачи;
  - статус — цветной бейдж (`queued`, `running`, `completed`, `failed`, `cancelled`);
  - `trigger`;
  - создана (`created_at`), время работы (разница `started_at`/`finished_at`, если есть);
  - страниц/товаров/ошибок (`pages_processed`, `items_found`, `errors_count`);
  - действие «Открыть» → `/tasks/:id` (клик по строке — тоже переход).
- Серверная пагинация `GET /runs?limit=20&offset=0`; отображение общего количества.
- Автообновление списка (`refetchInterval`), пока есть задачи в `queued`/`running`; ручная кнопка «Обновить».
- Состояния: загрузка, пустой список («Задач пока нет»), ошибка (с кнопкой «Повторить»).

### 4.4. TaskDetailPage (`/tasks/:id`)

- Шапка: кнопка «Назад к задачам», `Задача #ID`, статус-бейдж, кнопка **«Отменить»** (активна только для `queued`/`running`; вызов REST `POST /runs/{id}/cancel`, подтверждение; после отмены/запроса — обновить данные).
- Карточка прогресса (`TaskProgress`):
  - статус, источник/этап (из WS-события `stage` — какой источник сейчас обрабатывается);
  - счётчики: страниц обработано, товаров найдено, ошибок;
  - время создания/старта/финиша; длительность;
  - `error_message` (если есть) — заметный алерт;
  - `cancel_requested` — пометка «Запрошена отмена».
- **Live-логи** (`LogConsole`):
  - начальная загрузка `GET /runs/{id}/logs?limit=200` + `snapshot` из WebSocket;
  - новые записи из WS-событий `log`;
  - консоль/список с цветами по уровню (`info`, `warning`, `error`), временем и сообщением;
  - автоскролл вниз, при ручном скролле вверх — пауза автоскролла с кнопкой «Вниз»;
  - буфер ограничен (до 1000 строк), новые дописываются в конец;
  - индикатор состояния соединения (подключено/переподключение/ошибка).
- Табы/секции:
  - **«Логи»** — live-консоль;
  - **«Товары задачи»** — таблица с фильтром по источнику (`source_id`), поиском `q` (debounce), серверной пагинацией (`GET /runs/{id}/items?limit=50`), клик по строке открывает тот же Drawer товара, что и на `/products`.
- **Экспорт задачи**: кнопки «Экспорт CSV» и «Экспорт XLSX» → `GET /runs/{id}/export?format=csv|xlsx` через axios с `responseType: 'blob'`, затем скачивание файла (имя из `Content-Disposition` или `run_<id>.<ext>`).
- WebSocket: `ws://127.0.0.1:8000/ws/runs/{id}?token=<JWT>`; reconnect с backoff; после `result`/финального `status` — инвалидация кэша задачи/списка/товаров и остановка reconnect (или переподключение только при необходимости).
- Состояния: загрузка, 404 («Задача не найдена»), ошибка сети, пустые логи/товары.

### 4.5. ProductsPage (`/products`)

- Заголовок «Товары» (результаты парсинга).
- Фильтры:
  - задача (`run_id`, select из `GET /runs`, опция «Все задачи»);
  - источник (`source_id`, select из `GET /sources`, опция «Все источники»);
  - поиск `q` по наименованию/тексту (поле поиска с debounce ~300 мс, сброс при очистке);
  - кнопка «Сбросить фильтры».
- **Экспорт (обязателен):** кнопки «Экспорт CSV» и «Экспорт XLSX» — выгружают товары по **текущим фильтрам** (`run_id`, `source_id`, `q`). В backend сейчас есть только экспорт по задаче (`/runs/{id}/export`), поэтому для этого нужен отдельный endpoint на backend (см. раздел 13); на этапе дизайна работает мок-экспорт. Скачивание — через axios с `responseType: 'blob'` и Bearer. Кнопки показывают `loading` во время скачивания и неактивны, пока нет данных.
- Таблица товаров (серверная пагинация `GET /items?run_id=&source_id=&q=&limit=50&offset=`):
  - Наименование (сокращённо, полное — в drawer);
  - Артикул (`article`);
  - E-mail / телефон (основные из `email`/`phone`, при наличии);
  - Источник (`source_id` → название источника, если загружен список источников);
  - Ключевые слова (`keywords`, теги с ограничением);
  - Скоринг (`score`);
  - Дата (`created_at`);
  - действие/клик по строке → Drawer.
- **Drawer товара** (`ProductDrawer`):
  - полное наименование, артикул;
  - ссылка на страницу источника (`url`) в новой вкладке с `target="_blank" rel="noopener noreferrer"`;
  - описание (`description`) — только как текст (без `v-html`/рендера HTML);
  - характеристики (`characteristics`) — список key/value (пустые/вложенные значения аккуратно форматировать);
  - все e-mail (`emails`) и телефоны (`phones`), плюс основные `email`/`phone`;
  - ключевые слова тегами, скоринг, источник, задача, дата;
  - кнопка закрытия; переход по ссылке безопасный.
- Состояния: загрузка (скелетоны/лоадеры — см. 4.8), пусто («Ничего не найдено»), ошибка.
- Фильтры и страница синхронизируются с URL query-параметрами: `run_id`, `source_id`, `q`, `page`. При открытии/обновлении страницы состояние восстанавливается из URL; при изменении фильтров URL обновляется (ссылка воспроизводит выборку).

### 4.6. SourcesPage (`/sources`)

- Read-only таблица источников (`GET /sources`):
  - `key`, `name`;
  - `base_url` (кликабельная внешняя ссылка, `rel="noopener noreferrer"`);
  - `mode` (`auto`/`http`/`browser`);
  - `enabled` (бейдж «включён»/«выключен»);
  - `max_pages`, `max_depth`, `delay_seconds`, `obey_robots`;
  - `start_urls` (кратко/в раскрытии);
  - наличие настроек `auth` (например, «form»/«нет»).
- Раскрываемая строка или Drawer с полными параметрами: `include_patterns`, `exclude_patterns`, `product_link_patterns`, `selectors`, `auth` (без раскрытия секретов — их там нет, только имена переменных/селекторы).
- Данные только для чтения: редактирования источников на frontend нет (backend не предоставляет API изменения).

### 4.7. NotFoundPage (`*`)

- Сообщение «Страница не найдена» (Ant Design Vue `Result`), кнопка/ссылка «На главную» → `/tasks`.

### 4.8. Лоадеры и состояния загрузки

- Единый визуальный стиль во всех разделах; без тяжёлых сторонних библиотек — Ant Design Vue (`Skeleton`, `Spin`, `Progress`) + аккуратные CSS-анимации в цветах темы.
- `PageLoader` (`shared/ui`) — полноэкранная проверка авторизации/загрузка приложения: логотип + пульсирующий спиннер.
- `TableSkeleton` / `ContentSkeleton` (`shared/ui`) — shimmer-скелетоны, повторяющие структуру контента: шапка, фильтры, строки таблицы, карточка прогресса, строки логов. Без layout shift.
- Первичная загрузка страниц (`/tasks`, `/tasks/:id`, `/products`, `/sources`) — скелетоны; пагинация, смена фильтров, фоновое обновление — деликатный `Spin`-оверлей или небольшой индикатор обновления, без «прыжков» контента.
- Кнопки действий (логин, «Запустить парсер», «Отменить», «Экспорт CSV/XLSX») — встроенный `loading` AntD `Button` + блокировка повторного клика.
- WebSocket-индикатор — пульсирующая точка/бейдж: «Подключено» / «Переподключение…» / «Ошибка».
- Drawer товара — `Skeleton` внутри при догрузке данных.
- Цвета лоадеров — из токенов Ant Design Vue (корректны в светлой и тёмной теме); при `prefers-reduced-motion` shimmer/пульсация отключаются или упрощаются.

---

## 5. Архитектура и структура проекта (план)

Слои FSD (сверху вниз):

```
app → pages → widgets → features → shared
```

Слой может импортировать только слои ниже. `pages` → `widgets`/`features`/`shared`;
`widgets` → `features`/`shared`; `features` → `shared`; `widgets` и `features`
не импортируют `pages`; `shared` не импортирует слои выше; циклические импорты запрещены.

### Стили (SCSS)

- Dart Sass (`sass`), в SFC — `<style scoped lang="scss">`.
- Только `@use` / `@forward`, без устаревшего `@import`.
- Статика (брейкпоинты, отступы, z-index) — SCSS-переменные и миксины из `app/styles`.
- Динамическая тема своей вёрстки — CSS-переменные (`:root` и `html[data-theme='dark']`); при переключении темы меняются и алгоритм Ant Design Vue, и `data-theme` на `<html>`.
- Компоненты Ant Design Vue темизируем через `ConfigProvider` (`theme.defaultAlgorithm` / `theme.darkAlgorithm`, `theme.token`, `theme.components`); `:deep(.ant-...)` — только точечно и с комментарием.
- Инлайн-стили — только для динамических значений (например, ширина прогресс-бара).
- Классы — семантические, с префиксом `pf-` (BEM-подобно: `.pf-products__filters`).
- Глобальный сброс/база — `global.scss` + `ant-design-vue/dist/reset.css` в `main.ts`.
- Tailwind CSS и CSS-модули не используем.

### Шрифт

- **Inter** (Google Fonts): вариативный, subsets `cyrillic` + `latin`, начертания 400–700.
- Self-host через `@fontsource-variable/inter` (без внешних запросов к Google CDN, работает офлайн).
- Подключение в `main.ts` / `global.scss`; `font-family: 'Inter Variable', 'Inter', system-ui, sans-serif`; в Ant Design Vue — `theme.token.fontFamily`.

### Тема

- Светлая/тёмная, переключатель в шапке `AppLayout` и на `/login`.
- Выбор сохраняется в `localStorage` (`pf-theme`); при первом входе учитывается `prefers-color-scheme`.
- `ConfigProvider`: `theme.defaultAlgorithm` / `theme.darkAlgorithm`; для своих элементов — CSS-переменные и `data-theme="light|dark"` на `<html>`.

Отдельный слой `entities` в MVP не выделяем: типы домена (`Run`, `Item`, `Source`)
живут в `shared/api` (генерация из OpenAPI); при необходимости можно выделить позже.

### Назначение слоёв

- `app/` — точка входа, роутер и guard'ы, `AppLayout` (меню, шапка, тема), `ConfigProvider`, стили, глобальная обработка ошибок.
- `pages/` — композиция виджетов/фич под маршрут.
- `widgets/` — самостоятельные крупные UI-блоки, собирающие features:
  - `TasksTable` — таблица задач с пагинацией и действиями;
  - `TaskProgress` — карточка прогресса задачи (статус, этап, счётчики, время, ошибка, отмена);
  - `LogConsole` — live-логи (цвета уровней, автоскролл, пауза, буфер 1000 строк);
  - `ProductsExplorer` — фильтры + таблица товаров + пагинация + экспорт + drawer, используется на `/products` и во вкладке «Товары задачи»;
  - `ProductDrawer` — drawer товара (переиспользуется на `/products` и в карточке задачи).
- `features/` — действия и бизнес-логика:
  - `auth` — login/logout, auth-store (`sessionStorage`), guard;
  - `theme` — переключение светлой/тёмной темы, `ThemeToggle`;
  - `tasks` — запросы списка задач, запуск (`POST /runs` с `{}`);
  - `task-monitor` — WebSocket-хук, прогресс, логи, отмена (REST), экспорт задачи;
  - `products` — запросы/фильтры товаров, экспорт по фильтрам;
  - `sources` — получение источников.
- `shared/` — API-клиент, WebSocket-клиент, моковые данные (MSW + mock WS), UI-примитивы, хуки, утилиты, конфиг.

```
parser-frontend/
  src/
    app/
      router.ts              # маршруты, ProtectedRoute/guard
      layouts/
        AppLayout.vue        # меню, шапка, пользователь, переключатель темы
      styles/
        _variables.scss     # брейкпоинты, отступы, z-index
        _mixins.scss        # медиа-миксины и утилиты
        _themes.scss        # CSS-переменные светлой/тёмной темы
        global.scss         # reset, база, body, скроллбары, подключение Inter
    pages/
      LoginPage/
      TasksPage/
      TaskDetailPage/
      ProductsPage/
      SourcesPage/
      NotFoundPage/
    widgets/
      TasksTable/
      TaskProgress/
      LogConsole/
      ProductsExplorer/
      ProductDrawer/
    features/
      auth/                  # login/logout, auth store, guard
      theme/                 # переключение темы, ThemeToggle
      tasks/                 # список задач, запуск
      task-monitor/          # WebSocket-хук, прогресс, логи, отмена, экспорт
      products/              # запросы/фильтры товаров, экспорт по фильтрам
      sources/               # запросы источников
    shared/
      api/
        client.ts            # axios instance, baseURL, Bearer, 401, ошибки
        auth.ts
        runs.ts
        items.ts
        sources.ts
        exports.ts
        schema.d.ts          # сгенерированные типы OpenAPI (openapi-typescript)
        types.ts             # алиасы/хелперы типов
      ws/
        protocol.ts          # типы событий backend
        runSocket.ts         # подключение/reconnect/backoff (интерфейс RunSocket)
        index.ts             # выбор real/mock по VITE_USE_MOCKS
      mocks/
        browser.ts           # запуск MSW worker
        handlers.ts          # REST-хендлеры (auth, runs, items, sources, export)
        fixtures/            # реалистичные моковые задачи, товары, источники, логи
        mockRunSocket.ts     # mock-адаптер WebSocket (snapshot + live-события)
      ui/                    # StatusBadge, PageHeader, ErrorState,
                             # PageLoader, TableSkeleton, ContentSkeleton
      hooks/
      lib/                   # форматирование дат, downloadBlob, debounce
      config/                # env
    App.vue
    main.ts
    env.d.ts
  public/
    mockServiceWorker.js     # генерируется msw init
  .env.example
  .gitignore
  index.html
  package.json
  vite.config.ts
  tsconfig.json            # references на tsconfig.app.json и tsconfig.node.json
  tsconfig.app.json
  tsconfig.node.json
  eslint.config.ts
  prettier.config.* / .prettierrc
  README.md
  SPEC.md
```

---

## 6. Контракт с backend

Backend — источник истины. Базовый URL API: `http://127.0.0.1:8000/api/v1`  
WebSocket: `ws://127.0.0.1:8000`  
Swagger: `http://127.0.0.1:8000/docs`, OpenAPI: `http://127.0.0.1:8000/openapi.json`  
CORS backend: `http://localhost:5173` (`CORS_ORIGINS` в `.env`/`config.py`).

### Авторизация

- `POST /auth/login` — body `{"username":"admin","password":"admin"}` → `{"access_token":"<JWT>","token_type":"bearer"}`; ошибка → 401.
- `GET /auth/me` — с `Authorization: Bearer <JWT>` → `{"id":1,"username":"admin"}`.
- JWT HS256, срок по умолчанию 1440 минут (24 ч), refresh-токена нет.
- При 401 — очистить токен (`sessionStorage` + Pinia) и отправить на `/login`.

### Запуски (в UI — «Задачи»)

- `POST /runs` — опциональное body `{"source_keys":["chemport"]}`:
  - тело отсутствует / пустое / `source_keys: []` → backend обходит **все включённые** источники;
  - передан непустой `source_keys` → берутся только включённые источники с указанными ключами; неизвестные/выключенные ключи игнорируются; если не осталось ни одного — запуск завершается `completed` с предупреждением в логе.
  - ответ `201 RunResponse`; `503`, если очередь Redis недоступна.
  - frontend сейчас использует минимальный вариант: `POST /runs` с `{}`.
- `GET /runs?limit=20&offset=0` → `{items: RunResponse[], total, limit, offset}` (limit 1–100).
- `GET /runs/{id}` → `RunResponse` | 404.
- `POST /runs/{id}/cancel` → `RunResponse` (выставляет `cancel_requested`); используется frontend для отмены.
- `GET /runs/{id}/logs?limit=200` → `{items: RunLogResponse[], total}` (limit 1–1000; хронологический порядок).
- `GET /runs/{id}/items?source_id=&q=&limit=50&offset=0` → список товаров задачи; 404 если задачи нет (limit 1–500).

`RunResponse`:
`id, status, trigger, cancel_requested, pages_processed, items_found, errors_count, error_message, params, created_at, started_at, finished_at`.

Статусы: `queued`, `running`, `completed`, `failed`, `cancelled`.

`RunLogResponse`: `id, run_id, level, message, created_at`.

### Товары (в UI — «Товары» / `/products`)

- `GET /items?run_id=&source_id=&q=&limit=50&offset=0` → `{items: ItemResponse[], total, limit, offset}` (limit 1–500).

`ItemResponse`:
`id, run_id, source_id, page_id, url, name, article, email, phone, emails, phones, description, characteristics (object), keywords (string[]), score, created_at`.

### Источники

- `GET /sources` → `SourceResponse[]` (все источники, включая выключенные, сортировка по `id`).

`SourceResponse`: `id, key, name, base_url, start_urls, mode, max_pages, max_depth, delay_seconds, obey_robots, include_patterns, exclude_patterns, product_link_patterns, selectors, auth, enabled, created_at, updated_at`.

### Экспорт

- `GET /runs/{id}/export?format=csv|xlsx` — требует Bearer; возвращает файл (`Content-Disposition: attachment; filename="run_<id>.csv|xlsx"`). Используется в карточке задачи.
- Скачивание через axios: `responseType: 'blob'`, затем object URL и клик по ссылке; имя файла брать из `Content-Disposition` с fallback.
- **Требуется для `/products`:** отдельный endpoint экспорта товаров по фильтрам `run_id`, `source_id`, `q` в CSV/XLSX (в backend пока отсутствует; добавить позже с согласия пользователя).

### Health (backend; в UI не используется)

- `GET /health` → `{status, app, version}` — публичный.
- `GET /health/ready` → `{status, checks:{database, redis}}` — 200 или 503; публичный.
- Health-индикатор в интерфейсе не делаем.

### Ошибки API

- Ошибки FastAPI обычно вида `{"detail": "..."}`; axios-обёртка приводит их к единому классу `ApiError` (`status`, `detail`, исходный ответ). Для validation-ошибок FastAPI `detail` может быть массивом.

---

## 7. WebSocket-протокол

Подключение: `ws://127.0.0.1:8000/ws/runs/{run_id}?token=<JWT>` (в проде — `wss://`).

1. Сразу приходит `snapshot`:
```json
{
  "type": "snapshot",
  "run_id": 1,
  "data": {
    "run": { "...RunResponse..." : "..." },
    "logs": [ { "..." : "RunLogResponse" } ]
  }
}
```
2. Далее live-события (формат `WsEvent`):
```json
{
  "seq": 1,
  "type": "progress",
  "run_id": 1,
  "data": {
    "source_key": "chemport",
    "pages_processed": 10,
    "items_found": 2,
    "errors_count": 0
  },
  "ts": "2026-12-23T11:17:40.000000+00:00"
}
```
Типы: `status`, `stage`, `progress`, `log`, `result`, `error`.
- `stage`: `{"stage":"source","source_key":"...","status":"started|finished"}`.
- `log`: `{"level":"info|warning|error","message":"..."}`.
- `result`/`status`: `{"status":"completed|failed|cancelled","pages_processed":...,"items_found":...,"errors_count":...}`.
- `error` отправляется при ошибке WebSocket (например, неавторизован/нет запуска) и при закрытии кодом 4401/4404.

Команда от клиента (в backend есть; frontend для отмены использует REST `POST /runs/{id}/cancel`):
```json
{"action": "cancel"}
```
Ответ: `{"type":"command","run_id":1,"data":{"action":"cancel","status":"accepted"}}`.

Поведение фронта:
- при обрыве — reconnect с backoff (например, 1s → 2s → 4s → … с потолком и джиттером);
- при подключении снова приходит `snapshot`;
- live-события, пропущенные до подключения, не воспроизводятся; snapshot + REST покрывают состояние;
- буфер логов ограничивать 1000 строками, новые дописывать в конец;
- после `result`/финального `status` инвалидировать кэш задач/товаров;
- коды закрытия `4401`/`4404` — не переподключаться бесконечно: показать ошибку авторизации/«задача не найдена» (при 4401 — выход на `/login`);
- токен в URL WebSocket не логировать.

---

## 8. Потоки данных и API-клиент

### Режим моковых данных (этап дизайна)

- На этапе дизайна все страницы работают на моковых данных: `VITE_USE_MOCKS=true` (значение dev-режима по умолчанию). Компоненты, страницы и виджеты не знают о моках — они вызывают те же API-модули и TanStack Query, что и с реальным backend.
- **REST:** MSW (`shared/mocks/browser.ts`, `handlers.ts`, `fixtures/`) перехватывает запросы axios на `VITE_API_URL` и эмулирует:
  - `POST /auth/login` (`admin/admin`, иначе 401), `GET /auth/me`;
  - `GET /runs` (пагинация, фильтры, все статусы), `GET /runs/{id}`, `POST /runs` (`201`, при необходимости `503`), `POST /runs/{id}/cancel`, `GET /runs/{id}/logs`, `GET /runs/{id}/items`;
  - `GET /items` (фильтры `run_id`, `source_id`, `q`, пагинация);
  - `GET /sources` (4 источника из конфигурации backend: `sibur`, `neftegaz`, `chemport`, `metaprom`);
  - экспорт: `GET /runs/{id}/export`, а также мок-экспорт товаров по фильтрам (CSV/XLSX-заглушка) для `/products`.
- **WebSocket:** `mockRunSocket.ts` реализует общий интерфейс `RunSocket`: при подключении отдаёт `snapshot`, затем периодические события `stage` / `progress` / `log`, по завершении — `status` / `result`; после `POST /runs/{id}/cancel` присылает отмену. Выбор real/mock — в `shared/ws/index.ts` по `VITE_USE_MOCKS`.
- **Моковые данные реалистичные:** задачи во всех статусах (`queued`, `running`, `completed`, `failed`, `cancelled`), логи всех уровней, товары с русскими наименованиями, артикулами, контактами, описанием, характеристиками, `keywords`, `score`, ссылками на страницы источников.
- **Задержки и состояния:** в моках предусмотреть задержки 200–600 мс для демонстрации скелетонов/лоадеров, а также сценарии пустых списков и ошибок (401, 404, 503).
- **Переключение на backend:** после этапа дизайна `VITE_USE_MOCKS=false` — UI-код не меняется, запросы идут на реальный backend.

### Axios-клиент (`shared/api/client.ts`)

- `axios.create({ baseURL: import.meta.env.VITE_API_URL, timeout: 30_000 })`.
- Request interceptor: добавляет `Authorization: Bearer <token>` из auth-store/`sessionStorage`, если токен есть; для `POST /auth/login` заголовок не нужен.
- Response interceptor:
  - ошибки → `ApiError` с `status`, `detail`, исходными данными;
  - при 401 (кроме запроса логина) — очистить токен и сделать редирект на `/login` без зацикливания и без дублирующих уведомлений.
- Поддержка `AbortSignal` из TanStack Query (`signal`).
- Blob-экспорт — хелперы `downloadRunExport(runId, format)` и `downloadProductsExport(filters, format)` (последний — после появления backend-endpoint).

### Ключи TanStack Query (пример)

- `['auth', 'me']`
- `['tasks', { limit, offset }]`
- `['task', id]`
- `['task', id, 'logs']`
- `['task', id, 'items', filters]`
- `['products', filters]`
- `['sources']`

### Основные потоки

**Login:** форма → `POST /auth/login` → токен в Pinia + `sessionStorage` → `GET /auth/me` → `/tasks`. ProtectedRoute проверяет наличие токена; при 401 от API — logout и `/login`.

**TasksPage:** `GET /runs` (limit 20) → таблица; `refetchInterval`, пока есть `queued`/`running`; кнопка «Запустить парсер» → `POST /runs` с `{}` → переход на `/tasks/{id}`.

**TaskDetailPage:** `GET /runs/{id}` + `GET /runs/{id}/logs?limit=200` → рендер; WS-подключение → `snapshot` (заменяет run/логи) → live-события обновляют прогресс/логи/статус; отмена → `POST /runs/{id}/cancel`; экспорт → blob; товары задачи — `GET /runs/{id}/items`.

**ProductsPage:** фильтры + debounce поиска → `GET /items` → таблица; клик → Drawer; экспорт по текущим фильтрам → `downloadProductsExport` (после backend-endpoint).

**SourcesPage:** `GET /sources` → таблица.

**На этапе дизайна** все перечисленные потоки работают через MSW и `mockRunSocket` без реального backend; после переключения `VITE_USE_MOCKS=false` — через реальный API.

### Тема и шрифт

- `ConfigProvider` c `theme.defaultAlgorithm` / `theme.darkAlgorithm` (Ant Design Vue) и `theme.token.fontFamily` = Inter.
- Текущая тема в Pinia/`usePreferredDark`; сохраняется в `localStorage` (`pf-theme`), начальное значение — из `localStorage` или `prefers-color-scheme`; на `<html>` выставляется `data-theme="light|dark"` для CSS-переменных своей вёрстки.
- Переключатель в шапке и на странице логина.
- Подробности по SCSS/Inter/теме — в разделе 5.

---

## 9. Конфигурация и запуск (план)

`.env.example`:
```
VITE_API_URL=http://127.0.0.1:8000/api/v1
VITE_WS_URL=ws://127.0.0.1:8000
VITE_USE_MOCKS=true
```

- **Этап дизайна:** `VITE_USE_MOCKS=true` — backend не нужен; MSW обслуживает REST, `mockRunSocket` — WebSocket. Для запуска моков: `npx msw init public/ --save` (создаёт `public/mockServiceWorker.js`), запуск MSW worker — в `main.ts` при `VITE_USE_MOCKS === 'true'`.
- **Интеграция:** после этапа дизайна `VITE_USE_MOCKS=false` — запросы идут на реальный backend по `VITE_API_URL` / `VITE_WS_URL`.
- Vite dev-сервер: `http://localhost:5173` (именно `localhost`, чтобы совпадать с `CORS_ORIGINS` backend).
- **Без Vite-прокси**: запросы идут напрямую на `VITE_API_URL` / `VITE_WS_URL`. Для другого origin (прод/стенд) добавить его в `CORS_ORIGINS` backend.
- Скрипты (после создания каркаса): `npm install`, `npm run dev`, `npm run build`, `npm run preview`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run api:types`.
- `api:types`: генерация `src/shared/api/schema.d.ts` из OpenAPI backend (`openapi-typescript http://127.0.0.1:8000/openapi.json -o src/shared/api/schema.d.ts` или из сохранённого `openapi.json`, если backend не запущен). Для этапа дизайна типы можно писать вручную по контракту из раздела 6, а при запуске backend — перегенерировать.
- Backend локально запускается отдельно (для будущей интеграции): uvicorn на `127.0.0.1:8000` + PostgreSQL/Redis + ARQ worker. Сейчас backend не запущен — для дизайна это не нужно.
- Node.js: **26 LTS** (установлен `26.12.1`).

---

## 10. Правила TypeScript

### Компилятор

- `strict: true` — обязательно.
- `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`.
- `tsconfig.json` — references на `tsconfig.app.json` (src, extends `@vue/tsconfig/tsconfig.dom.json`) и `tsconfig.node.json` (vite.config.ts, extends `@vue/tsconfig/tsconfig.node.json`).
- Проверка типов: `vue-tsc --noEmit` в `npm run typecheck`.

### Безопасность типов

- `any` запрещён (`@typescript-eslint/no-explicit-any: error`); для неизвестных данных — `unknown` + сужение (`typeof`, `in`, type guard).
- `@ts-ignore` запрещён; `@ts-expect-error` — только с комментарием-обоснованием.
- Non-null assertion `!` — только при гарантированном инварианте и с комментарием.
- Приведения `as` минимизировать; допустимы `as const`, сужение DOM-элементов, приведение после валидации.
- Явные типы — для параметров и возвращаемых значений публичных функций/composables/API-методов, props/emits, контрактов API. Локальные переменные — через вывод.
- `interface` — для объектных контрактов; `type` — для union/алиасов/утилит.
- `enum` не используем: строковые union-типы + `as const`:
  ```ts
  export const RUN_STATUSES = ['queued', 'running', 'completed', 'failed', 'cancelled'] as const;
  export type RunStatus = (typeof RUN_STATUSES)[number];
  ```
- `import type` — обязательно для типов.
- Только ESM: без `namespace`, `module`, `require`.
- Nullable-поля API моделируем явно (`string | null`); проверяем `!== null`, `!== undefined`; не полагаемся на truthiness для `0`/`''`.

### Именование

- Типы/интерфейсы/компоненты — `PascalCase`; переменные/функции/composables — `camelCase` (`useRunSocket`); булевы — `is/has/can/should`; константы — `UPPER_SNAKE_CASE` только для истинных констант.
- Без префиксов `I`/`T`.
- **Поля API не переименовываем**: backend отдаёт `snake_case` (`pages_processed`, `run_id`, `source_id`) — так и типизируем.
- Файлы: `.vue` — `PascalCase`; `.ts` — `camelCase`; типы — `schema.d.ts`/`types.ts`.

### Vue + TypeScript

- Во всех SFC — `<script setup lang="ts">`.
- Props — типовые `defineProps<Props>()`; при необходимости `withDefaults`.
- События — типизированные `defineEmits<{...}>()`.
- `ref<Run | null>(null)` — тип указываем, если возможен null/undefined.
- Pinia stores — типизированные state/getters/actions, без `any`.
- В шаблонах минимум логики: вычисления — в `computed`/функциях.

### Архитектура и асинхронность

- Алиас `@/` для импортов между модулями; относительные пути — внутри одной папки.
- Направление зависимостей: `pages → widgets → features → shared` (слой импортирует только слои ниже); циклические импорты запрещены.
- Переменные окружения типизированы через `ImportMetaEnv` в `src/env.d.ts`; секретов в `VITE_*` нет.
- Только `async/await`; `no-floating-promises` и `no-misused-promises` — error.
- `catch (e: unknown)` + сужение (`e instanceof ApiError`).
- Ошибки не глотаем; `console.log` в рабочем коде не оставляем; `signal` из query-функций пробрасываем в axios.

### Тесты

- `*.spec.ts`, без `any`; MSW-хендлеры типизированы; точечные `!`/`as` допустимы.

### ESLint / Prettier

- ESLint flat config: `typescript-eslint` (type-checked), `eslint-plugin-vue`, `eslint-config-prettier`.
- Правила: `no-explicit-any: error`, `consistent-type-imports: error`, `no-floating-promises: error`, `no-misused-promises: error`, `no-unused-vars: error`.
- Prettier: `singleQuote: true`, `semi: true`, `trailingComma: 'all'`, `printWidth: 100`.

---

## 11. Качество, тесты, безопасность

- Loading / empty / error состояния на всех страницах; лоадеры и скелетоны — по разделу 4.8 (`PageLoader`, `TableSkeleton`, `ContentSkeleton`), с уважением `prefers-reduced-motion`; глобальный `ErrorBoundary`-подход Vue (`onErrorCaptured`/`errorHandler`); уведомления Ant Design Vue.
- Доступные подписи/клавиатурная навигация для форм и таблиц.
- Токен не логировать, пароль не хранить; при 401 очищать сессию; токен — в `sessionStorage`.
- HTML из парсера не рендерить через `v-html`; только текстом.
- Внешние ссылки — `rel="noopener noreferrer"`.
- Тесты: Vitest + `@vue/test-utils` + MSW; e2e (Playwright) — позже.
- Всё пока локально: `typecheck`, `lint`, `test` вручную; CI (GitHub Actions) — позже по команде.

---

## 12. Git и организация работы

- Репозиторий инициализирован; ветки `dev` и `feature/frontend-mvp` созданы от пустого корневого коммита `450686c` (`main`).
- Разработка ведётся в **`feature/frontend-mvp`**; `dev` — запасная/интеграционная ветка.
- Автор коммитов — `kavrenuk` (`user.name = kavrenuk`, `user.email = klavrenuk@yandex.ru`, локально в репозитории).
- Коммиты — локально; **push — только по явной команде пользователя**.
- Стандартный `.gitignore` добавлен (`node_modules`, `dist`, `.env*` кроме `.env.example`, кэши, покрытие, IDE/OS-файлы).
- Работать только в `parser-frontend`; backend не менять без отдельной просьбы.
- При необходимости изменений backend (например, CORS, endpoint экспорта товаров) — сначала согласовать с пользователем.
- `SPEC.md` обновлять только по явной команде пользователя.

---

## 13. Открытые вопросы / внешние зависимости

1. **Экспорт товаров на backend:** для обязательного экспорта в `/products` нужен endpoint вида `GET /items/export?run_id=&source_id=&q=&format=csv|xlsx` (точный путь согласовать с backend). В backend сейчас есть только `/runs/{id}/export`. На этапе дизайна используется мок-экспорт; реальный endpoint добавить позже с согласия пользователя. Уточнить при реализации: выгружать все товары по фильтрам (не только текущую страницу) и состав полей/колонок файла.
2. **Продовый origin/CORS:** какой адрес будет у задеплоенного frontend — добавить в `CORS_ORIGINS` backend (для dev `http://localhost:5173` уже разрешён).
3. **Интеграция с backend:** backend локально не запущен; понадобится только после этапа дизайна, когда переключим `VITE_USE_MOCKS=false` (поднять uvicorn + PostgreSQL/Redis + ARQ worker).
4. **Брендинг:** название приложения/логотип/primary-цвет не заданы. По умолчанию — заголовок «Parser Frontend», стандартная тема Ant Design Vue (синий), шрифт Inter.
5. **Подтверждение запуска:** по умолчанию минимальный вариант — один клик по «Запустить парсер» без дополнительного `Popconfirm`.

Остальные ранее открытые вопросы решены:
- запуск парсера — минимальный вариант (кнопка → `POST /runs` с `{}`), без модалки выбора источников;
- отмена — REST `POST /runs/{id}/cancel`;
- размеры страниц — `tasks` 20, `products` 50, `logs` 200;
- будущие разделы и заглушки в меню — не добавляем;
- health-индикатор — не делаем;
- тема — светлая/тёмная через Ant Design Vue, при первом входе системная; выбор в `localStorage`;
- стили — SCSS (Dart Sass), scoped в SFC, `@use`/`@forward`; дизайн-токены AntD Vue;
- шрифт — Inter (Google Fonts) через `@fontsource-variable/inter`;
- лоадеры — красивые скелетоны/спиннеры (AntD `Skeleton`/`Spin`/`Progress`, `PageLoader`, `TableSkeleton`, `ContentSkeleton`);
- данные — на этапе дизайна везде моковые (MSW + mock WS), переключение через `VITE_USE_MOCKS`;
- фильтры `/products` синхронизируются с URL (`run_id`, `source_id`, `q`, `page`);
- git-email — `klavrenuk@yandex.ru`;
- CI/e2e — локально, позже.

---

## 14. Roadmap фронтенда

### Этап 1 — дизайн на моковых данных

1. Каркас Vite + Vue 3 + TS strict, роутинг, Pinia, Ant Design Vue (`ru_RU`), SCSS, Inter, тема светлая/тёмная, лоадеры/скелетоны, env, axios-клиент, ESLint/Prettier, настройка тестов, MSW + mock-адаптер WebSocket (`VITE_USE_MOCKS=true`).
2. Auth (мок): LoginPage, auth-store (`sessionStorage`), ProtectedRoute, 401-интерцептор, logout, `/auth/me`.
3. `AppLayout`: меню («Задачи», «Товары», «Источники»), шапка, пользователь, переключатель темы.
4. TasksPage (мок): таблица задач, пагинация, автообновление, кнопка «Запустить парсер» (`POST /runs` с `{}`), скелетоны/ошибки/пустые состояния.
5. TaskDetailPage (мок): `TaskProgress`, `LogConsole` с mock WebSocket, отмена (REST), вкладка «Товары задачи», экспорт CSV/XLSX (мок).
6. ProductsPage (мок): фильтры/поиск/пагинация с синхронизацией URL, таблица, `ProductDrawer`, экспорт CSV/XLSX по фильтрам (мок).
7. SourcesPage (мок): read-only таблица источников и параметров.
8. Дизайн-ревью, полировка UI/UX и адаптивности.

### Этап 2 — интеграция с реальным backend

9. Переключить `VITE_USE_MOCKS=false`, запустить backend локально, проверить CORS (`localhost:5173`), реальные auth/runs/items/sources, WebSocket, экспорт задачи.
10. Согласовать и добавить endpoint экспорта товаров в backend (по фильтрам `run_id`, `source_id`, `q`, формат csv/xlsx) — только с разрешения пользователя; подключить экспорт в `/products`.
11. Тесты (Vitest + `@vue/test-utils` + MSW), ErrorBoundary, UX-полировка, финальная проверка сценариев.

---

## 15. Роль текущей сессии

1. Прочитать этот `SPEC.md` и при необходимости `../parser-backend/SPEC.md`.
2. Backend реализован (ветка `feature/parser-mvp`) и является источником истины; frontend ещё не начат — репозиторий содержит только спецификацию, `.gitignore` и пустой корневой коммит.
3. Не начинать писать код и не создавать каркас, пока пользователь явно не скажет «начинай».
4. Работать в `feature/frontend-mvp`; коммиты локально; push — только по явной команде.
5. Не менять backend без отдельной просьбы.
6. Обновлять `SPEC.md` только по явной команде пользователя.
7. Текущий объём — только разделы парсинга: «Задачи», «Товары», «Источники». Будущие разделы и health-индикатор не добавлять.
8. Сначала делаем дизайн на моковых данных (MSW + mock WS, `VITE_USE_MOCKS=true`); реальный backend подключаем позже отдельным этапом.
