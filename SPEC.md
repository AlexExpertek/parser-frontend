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
- экспортировать результаты в CSV/XLSX;
- поддерживать сессии источников с форменным входом (Playwright).

В перспективе (следующие этапы, backend ещё не реализовал): RAG-карточки
товаров, интеграция с Битрикс24, рассылка, планировщик.

Задача frontend — админ-панель/рабочее место:

- вход администратора;
- запуск парсера (кнопка «Запустить», опционально выбор источников);
- наблюдение за запуском в реальном времени (статус, этапы, прогресс, логи);
- отмена запуска;
- просмотр запусков и товаров с фильтрами/поиском/пагинацией;
- просмотр источников;
- экспорт CSV/XLSX;
- переключение светлой/тёмной темы.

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
| Тема | светлая/тёмная, переключатель в шапке, стандартный механизм Ant Design Vue |
| CORS | прямые запросы к API по `VITE_API_URL` / `VITE_WS_URL`, без Vite-прокси; backend CORS настроен на `http://localhost:5173` |
| CI / e2e | пока всё локально: `typecheck`, `lint`, `test` вручную; GitHub Actions и Playwright — позже |
| Рабочая ветка | `feature/frontend-mvp` (ветки `dev` и `feature/frontend-mvp` созданы) |
| Git | коммиты локально, push — только по явной команде пользователя; автор `kavrenuk` |

---

## 3. Стек и версии (ориентир на 23.12.2026)

- Node.js **26 LTS** (установлен `26.12.1`, линия «Lithium»), npm 11.x
- Vue `3.5.48` (стабильная; `3.6` пока в RC — не используем)
- Vite `8.x`, `@vitejs/plugin-vue`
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
| `/login` | LoginPage | публичная | Вход по `username/password`, получение JWT, редирект на `/parsing` |
| `/` | — | защищённый | Редирект на `/parsing` |
| `/parsing` | ParsingPage | защищённая | История запусков парсера, статусы, запуск, пагинация |
| `/parsing/:id` | ParsingRunPage | защищённая | Карточка запуска: статус/прогресс/этапы, live-логи по WS, отмена, товары запуска, экспорт CSV/XLSX |
| `/items` | ItemsPage | защищённая | Все товары: фильтры `run_id`, `source_id`, поиск `q`, серверная пагинация, таблица, drawer с деталями |
| `/sources` | SourcesPage | защищённая | Список источников и их параметров (read-only) |
| `*` | NotFoundPage | любая | 404 |

Все страницы, кроме `/login` и 404, обёрнуты в общий `AppLayout` (защищённый
маршрут + меню + шапка). `/login` — отдельный центрированный экран без меню.

### 4.1. Общий layout (AppLayout)

- Боковое меню (или верхняя навигация): **Парсинг** (`/parsing`), **Товары** (`/items`), **Источники** (`/sources`). Пункты будущих разделов (RAG-карточки, рассылка/Битрикс24, планировщик) пока не добавляем — решим позже.
- Шапка: название раздела/хлебные крошки (при необходимости), имя администратора (`GET /auth/me`), кнопка выхода (очистить токен → `/login`).
- **Переключатель темы** (солнце/луна): светлая/тёмная, через `ConfigProvider` Ant Design Vue (`theme.defaultAlgorithm` / `theme.darkAlgorithm`). Выбор сохраняется в `localStorage`, при первом входе учитывается `prefers-color-scheme`. Тема не влияет на авторизацию.
- Глобальные уведомления Ant Design Vue (`message`/`notification`), глобальная обработка ошибок Vue (`app.config.errorHandler` / `onErrorCaptured`).

### 4.2. LoginPage (`/login`)

- Центрированная карточка: логотип/название «Parser Frontend», форма `username` + `password` (Ant Design Vue `Form`, `Input`, `Input.Password`, `Button`).
- Валидация обязательных полей; состояние загрузки на кнопке; блокировка повторной отправки.
- `POST /auth/login` → `{access_token}` сохраняется в `sessionStorage` (Pinia auth-store + синхронизация с `sessionStorage`), затем загружается `GET /auth/me` и выполняется переход на `/parsing` (или на маршрут, куда пользователь шёл до редиректа).
- Ошибка 401/сети показывается понятным сообщением (например, «Неверный логин или пароль»).
- Если токен уже есть — редирект на `/parsing` (с проверкой токена через `/auth/me`).
- Переключатель темы доступен и на странице входа (небольшая кнопка в углу).

### 4.3. ParsingPage (`/parsing`)

- Заголовок «Парсинг» и кнопка **«Запустить парсер»**.
- Таблица запусков (Ant Design Vue `Table`):
  - `ID`;
  - статус — цветной бейдж (`queued`, `running`, `completed`, `failed`, `cancelled`);
  - `trigger`;
  - создан (`created_at`), время работы (разница `started_at`/`finished_at`, если есть);
  - страниц/товаров/ошибок (`pages_processed`, `items_found`, `errors_count`);
  - действие «Открыть» → `/parsing/:id` (клик по строке — тоже переход).
- Серверная пагинация `GET /runs?limit=20&offset=0`; отображение общего количества.
- Автообновление списка (`refetchInterval`), пока есть запуски в `queued`/`running`; ручная кнопка «Обновить».
- Состояния: загрузка, пустой список, ошибка (с кнопкой «Повторить»).
- **Модалка «Запустить парсер»**:
  - загружает `GET /sources`, показывает включённые источники (`enabled === true`) с чекбоксами; выключенные не предлагаются;
  - по умолчанию отмечены все включённые источники; пользователь может снять лишние;
  - кнопка «Запустить»: `POST /runs` с `{"source_keys": [...]}`; если ничего не выбрано — по логике backend уйдут все включённые источники (можно отправлять `{}` или пустой список — уточнить при реализации);
  - при `503` показать ошибку «Очередь недоступна»;
  - при успехе — переход на `/parsing/{id}`;
  - состояние загрузки и блокировка кнопки во время запроса.

### 4.4. ParsingRunPage (`/parsing/:id`)

- Шапка: кнопка «Назад к парсингу», `Запуск #ID`, статус-бейдж, кнопка **«Отменить»** (активна только для `queued`/`running`; вызов `POST /runs/{id}/cancel`, подтверждение; после отмены/запроса — обновить данные).
- Карточка прогресса:
  - статус, источник/этап (из WS-события `stage` — какой источник сейчас обрабатывается);
  - счётчики: страниц обработано, товаров найдено, ошибок;
  - время создания/старта/финиша; длительность;
  - `error_message` (если есть) — заметный алерт;
  - `cancel_requested` — пометка «Запрошена отмена».
- **Live-логи**:
  - начальная загрузка `GET /runs/{id}/logs?limit=200` + `snapshot` из WebSocket;
  - новые записи из WS-событий `log`;
  - консоль/список с цветами по уровню (`info`, `warning`, `error`), временем и сообщением;
  - автоскролл вниз, при ручном скролле вверх — пауза автоскролла с кнопкой «Вниз»;
  - буфер ограничен (до 1000 строк), новые дописываются в конец;
  - индикатор состояния соединения (подключено/переподключение/ошибка).
- Табы/секции:
  - **«Логи»** — live-консоль;
  - **«Товары запуска»** — таблица с фильтром по источнику (`source_id`), поиском `q` (debounce), серверной пагинацией (`GET /runs/{id}/items`), клик по строке открывает тот же Drawer товара, что и на `/items`;
  - **«Источники»** (при необходимости) — этапы/источники запуска.
- **Экспорт**: кнопки «Экспорт CSV» и «Экспорт XLSX» → `GET /runs/{id}/export?format=csv|xlsx` через axios с `responseType: 'blob'`, затем скачивание файла (имя из `Content-Disposition` или `run_<id>.<ext>`).
- WebSocket: `ws://127.0.0.1:8000/ws/runs/{id}?token=<JWT>`; reconnect с backoff; после `result`/финального `status` — инвалидация кэша запуска/списка/товаров и остановка reconnect (или переподключение только при необходимости).
- Состояния: загрузка, 404 («Запуск не найден»), ошибка сети, пустые логи/товары.

### 4.5. ItemsPage (`/items`)

- Фильтры:
  - запуск (`run_id`, select из `GET /runs`, опция «Все запуски»);
  - источник (`source_id`, select из `GET /sources`, опция «Все источники»);
  - поиск `q` по наименованию/тексту (поле поиска с debounce ~300 мс, сброс при очистке);
  - кнопка «Сбросить фильтры».
- Таблица товаров (серверная пагинация `GET /items?run_id=&source_id=&q=&limit=50&offset=`):
  - Наименование (сокращённо, полное — в drawer);
  - Артикул (`article`);
  - E-mail / телефон (основные из `email`/`phone`, при наличии);
  - Источник (`source_id` → название источника, если загружен список источников);
  - Ключевые слова (`keywords`, теги с ограничением);
  - Скоринг (`score`);
  - Дата (`created_at`);
  - действие/клик по строке → Drawer.
- **Drawer товара**:
  - полное наименование, артикул;
  - ссылка на страницу источника (`url`) в новой вкладке с `target="_blank" rel="noopener noreferrer"`;
  - описание (`description`) — только как текст (без `v-html`/рендера HTML);
  - характеристики (`characteristics`) — список key/value (пустые/вложенные значения аккуратно форматировать);
  - все e-mail (`emails`) и телефоны (`phones`), плюс основные `email`/`phone`;
  - ключевые слова тегами, скоринг, источник, запуск, дата;
  - кнопка закрытия; переход по ссылке безопасный.
- Состояния: загрузка, пусто («Ничего не найдено»), ошибка.
- Возможность синхронизировать фильтры/страницу с URL query-параметрами — при реализации (удобно для ссылок).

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

- Сообщение «Страница не найдена» (Ant Design Vue `Result`), кнопка/ссылка «На главную» → `/parsing`.

---

## 5. Структура проекта (план)

```
parser-frontend/
  src/
    app/
      router.ts              # маршруты, ProtectedRoute/guard
      layouts/
        AppLayout.vue        # меню, шапка, пользователь, переключатель темы
      styles/
    pages/
      LoginPage/
      ParsingPage/
      ParsingRunPage/
      ItemsPage/
      SourcesPage/
      NotFoundPage/
    features/
      auth/                  # login/logout, auth store, guard
      theme/                 # переключение темы, ThemeToggle
      runs/                  # список запусков, модалка запуска
      run-monitor/           # WebSocket-хук, прогресс, логи, отмена, экспорт
      items/                 # таблица, фильтры, drawer товара
      sources/               # таблица источников
    shared/
      api/
        client.ts            # axios instance, baseURL, Bearer, 401, ошибки
        auth.ts
        runs.ts
        items.ts
        sources.ts
        exports.ts
        health.ts
        schema.d.ts          # сгенерированные типы OpenAPI (openapi-typescript)
        types.ts             # алиасы/хелперы типов
      ws/
        protocol.ts          # типы событий backend
        runSocket.ts         # подключение/reconnect/backoff
      ui/                    # StatusBadge, PageHeader, Loader, ErrorState
      hooks/
      lib/                   # форматирование дат, downloadBlob, debounce
      config/                # env
    App.vue
    main.ts
    env.d.ts
  public/
  .env.example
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

Правило зависимостей: `pages → features → shared`; `shared` не импортирует
`pages`/`features`; циклические импорты запрещены.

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

### Запуски

- `POST /runs` — опциональное body `{"source_keys":["chemport"]}`:
  - тело отсутствует / пустое / `source_keys: []` → backend обходит **все включённые** источники;
  - передан непустой `source_keys` → берутся только включённые источники с указанными ключами; неизвестные/выключенные ключи игнорируются; если не осталось ни одного — запуск завершается `completed` с предупреждением в логе.
  - ответ `201 RunResponse`; `503`, если очередь Redis недоступна.
- `GET /runs?limit=20&offset=0` → `{items: RunResponse[], total, limit, offset}` (limit 1–100).
- `GET /runs/{id}` → `RunResponse` | 404.
- `POST /runs/{id}/cancel` → `RunResponse` (выставляет `cancel_requested`).
- `GET /runs/{id}/logs?limit=200` → `{items: RunLogResponse[], total}` (limit 1–1000; хронологический порядок).
- `GET /runs/{id}/items?source_id=&q=&limit=50&offset=0` → список товаров запуска; 404 если запуска нет (limit 1–500).

`RunResponse`:
`id, status, trigger, cancel_requested, pages_processed, items_found, errors_count, error_message, params, created_at, started_at, finished_at`.

Статусы: `queued`, `running`, `completed`, `failed`, `cancelled`.

`RunLogResponse`: `id, run_id, level, message, created_at`.

### Товары

- `GET /items?run_id=&source_id=&q=&limit=50&offset=0` → `{items: ItemResponse[], total, limit, offset}` (limit 1–500).

`ItemResponse`:
`id, run_id, source_id, page_id, url, name, article, email, phone, emails, phones, description, characteristics (object), keywords (string[]), score, created_at`.

### Источники

- `GET /sources` → `SourceResponse[]` (все источники, включая выключенные, сортировка по `id`).

`SourceResponse`: `id, key, name, base_url, start_urls, mode, max_pages, max_depth, delay_seconds, obey_robots, include_patterns, exclude_patterns, product_link_patterns, selectors, auth, enabled, created_at, updated_at`.

### Экспорт

- `GET /runs/{id}/export?format=csv|xlsx` — требует Bearer; возвращает файл (`Content-Disposition: attachment; filename="run_<id>.csv|xlsx"`).
- Скачивание через axios: `responseType: 'blob'`, затем object URL и клик по ссылке; имя файла брать из `Content-Disposition` с fallback `run_<id>.<ext>`.

### Health

- `GET /health` → `{status, app, version}` — публичный.
- `GET /health/ready` → `{status, checks:{database, redis}}` — 200 или 503; публичный.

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

Команда от клиента:
```json
{"action": "cancel"}
```
Ответ: `{"type":"command","run_id":1,"data":{"action":"cancel","status":"accepted"}}`.

Поведение фронта:
- при обрыве — reconnect с backoff (например, 1s → 2s → 4s → … с потолком и джиттером);
- при подключении снова приходит `snapshot`;
- live-события, пропущенные до подключения, не воспроизводятся; snapshot + REST покрывают состояние;
- буфер логов ограничивать 1000 строками, новые дописывать в конец;
- после `result`/финального `status` инвалидировать кэш запусков/товаров;
- коды закрытия `4401`/`4404` — не переподключаться бесконечно: показать ошибку авторизации/«запуск не найден» (при 4401 — выход на `/login`);
- токен в URL WebSocket не логировать.

---

## 8. Потоки данных и API-клиент

### Axios-клиент (`shared/api/client.ts`)

- `axios.create({ baseURL: import.meta.env.VITE_API_URL, timeout: 30_000 })`.
- Request interceptor: добавляет `Authorization: Bearer <token>` из auth-store/`sessionStorage`, если токен есть; для `POST /auth/login` заголовок не нужен.
- Response interceptor:
  - ошибки → `ApiError` с `status`, `detail`, исходными данными;
  - при 401 (кроме запроса логина) — очистить токен и сделать редирект на `/login` без зацикливания и без дублирующих уведомлений.
- Поддержка `AbortSignal` из TanStack Query (`signal`).
- Blob-экспорт — отдельный хелпер `downloadRunExport(runId, format)`.

### Ключи TanStack Query (пример)

- `['auth', 'me']`
- `['runs', { limit, offset }]`
- `['run', id]`
- `['run', id, 'logs']`
- `['run', id, 'items', filters]`
- `['items', filters]`
- `['sources']`
- `['health']` (если понадобится)

### Основные потоки

**Login:** форма → `POST /auth/login` → токен в Pinia + `sessionStorage` → `GET /auth/me` → `/parsing`. ProtectedRoute проверяет наличие токена; при 401 от API — logout и `/login`.

**ParsingPage:** `GET /runs` (limit 20) → таблица; `refetchInterval`, пока есть `queued`/`running`; модалка → `GET /sources` → `POST /runs` → переход на `/parsing/{id}`.

**ParsingRunPage:** `GET /runs/{id}` + `GET /runs/{id}/logs?limit=200` → рендер; WS-подключение → `snapshot` (заменяет run/логи) → live-события обновляют прогресс/логи/статус; отмена → `POST /runs/{id}/cancel`; экспорт → blob; товары — `GET /runs/{id}/items`.

**ItemsPage:** фильтры + debounce поиска → `GET /items` → таблица; клик → Drawer.

**SourcesPage:** `GET /sources` → таблица.

### Тема

- `ConfigProvider` c `theme.defaultAlgorithm` / `theme.darkAlgorithm` (Ant Design Vue).
- Текущая тема в Pinia/`usePreferredDark`; сохраняется в `localStorage` (ключ вида `pf-theme`), начальное значение — из `localStorage` или `prefers-color-scheme`.
- Переключатель в шапке и на странице логина.

---

## 9. Конфигурация и запуск (план)

`.env.example`:
```
VITE_API_URL=http://127.0.0.1:8000/api/v1
VITE_WS_URL=ws://127.0.0.1:8000
```

- Vite dev-сервер: `http://localhost:5173` (именно `localhost`, чтобы совпадать с `CORS_ORIGINS` backend).
- **Без Vite-прокси**: запросы идут напрямую на `VITE_API_URL` / `VITE_WS_URL`. Для другого origin (прод/стенд) добавить его в `CORS_ORIGINS` backend.
- Скрипты (после создания каркаса): `npm install`, `npm run dev`, `npm run build`, `npm run preview`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run api:types`.
- `api:types`: генерация `src/shared/api/schema.d.ts` из OpenAPI backend (`openapi-typescript http://127.0.0.1:8000/openapi.json -o src/shared/api/schema.d.ts` или из сохранённого `openapi.json`, если backend не запущен).
- Backend локально запускается отдельно: uvicorn на `127.0.0.1:8000` + PostgreSQL/Redis + ARQ worker. Если backend не запущен, API недоступен; для UI-разработки/тестов допустимо использовать MSW-моки. Backend сейчас не запущен — поднимем позже.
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
- Направление зависимостей: `pages → features → shared`; циклические импорты запрещены.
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

- Loading / empty / error состояния на всех страницах; глобальный `ErrorBoundary`-подход Vue (`onErrorCaptured`/`errorHandler`); уведомления Ant Design Vue.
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
- Автор коммитов — `kavrenuk` (`user.name = kavrenuk`, `user.email = kavrenuk@users.noreply.github.com`, локально в репозитории).
- Коммиты — локально; **push — только по явной команде пользователя**.
- Работать только в `parser-frontend`; backend не менять без отдельной просьбы.
- При необходимости изменений backend (например, CORS или поведение API) — сначала согласовать с пользователем.

---

## 13. Открытые вопросы (не реализовывать до решения)

1. **Модалка запуска:** подтвердить вариант «показывать включённые источники, по умолчанию отмечены все, можно снять лишние; пустой выбор = все включённые».
2. **Отмена запуска:** REST `POST /runs/{id}/cancel` (рекомендуется) или WS-команда `{"action":"cancel"}`, или оба варианта.
3. **Экспорт:** только из карточки запуска (в API только `/runs/{id}/export`) — нужен ли экспорт из `/items` в будущем?
4. **Размеры страниц:** предварительно `runs` — 20, `items` — 50, `logs` — 200.
5. **Заглушки будущих разделов** (RAG-карточки, рассылка/Битрикс24, планировщик) в меню — сейчас или позже.
6. **Health-индикатор backend** в шапке (по `/health/ready`) — нужен или нет.
7. **Продовый origin/CORS:** какой адрес будет у задеплоенного frontend — добавить в `CORS_ORIGINS` backend.

---

## 14. Roadmap фронтенда

1. Каркас Vite + Vue 3 + TS strict, роутинг, Pinia, Ant Design Vue (`ru_RU`), тема светлая/тёмная, env, axios-клиент, ESLint/Prettier, настройка тестов.
2. Auth: LoginPage, auth-store (`sessionStorage`), ProtectedRoute, 401-интерцептор, logout, `/auth/me`.
3. ParsingPage + модалка запуска источников.
4. ParsingRunPage: REST-загрузка, WS-хук, прогресс/логи/отмена, экспорт CSV/XLSX.
5. ItemsPage: фильтры/поиск/пагинация, таблица, drawer товара.
6. SourcesPage.
7. Тесты (Vitest + `@vue/test-utils` + MSW), ErrorBoundary, UX-полировка.
8. Позже: RAG-карточки, Битрикс24/рассылка, планировщик — по мере появления backend API.

---

## 15. Роль текущей сессии

1. Прочитать этот `SPEC.md` и при необходимости `../parser-backend/SPEC.md`.
2. Backend реализован (ветка `feature/parser-mvp`) и является источником истины; frontend ещё не начат — репозиторий содержит только спецификацию и пустой корневой коммит.
3. Не начинать писать код и не создавать каркас, пока пользователь явно не скажет «начинай».
4. Работать в `feature/frontend-mvp`; коммиты локально; push — только по явной команде.
5. Не менять backend без отдельной просьбы.
6. Открытые вопросы из раздела 13 уточнять у пользователя перед соответствующей реализацией.
