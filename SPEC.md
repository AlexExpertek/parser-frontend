# Спецификация frontend-проекта Parser Frontend

**Дата обновления:** 24.12.2026  
**Репозиторий:** `parser-frontend` (`U:\projects\parser\parser-frontend`), ветка `feature/frontend-mvp`  
**Статус:** SPA-админка реализована, интегрирована с реальным backend (`parser-backend`: FastAPI + PostgreSQL + Redis/ARQ + WebSocket). Моковые данные из фронтенда удалены.

> Backend — источник истины по API, схемам и поведению (`../parser-backend/SPEC.md`).
> Изменения backend — только по отдельной договорённости.

---

## 1. Назначение

Рабочее место администратора для веб-парсера Ступинского Торгового дома (СТД):
запуск обхода сайтов, наблюдение за задачами в реальном времени, просмотр найденных
товаров/страниц с контактами и характеристиками, просмотр источников, экспорт CSV/XLSX.

---

## 2. Стек (фактически установленный)

- **Vue 3** (`3.5.x`), **Vite 8**, **TypeScript** (`5.9.x`, strict)
- **Vue Router 5**, **Pinia 4**, **@tanstack/vue-query 5**
- **Ant Design Vue 4** (`ru_RU`), `@ant-design/icons-vue`, `dayjs`
- **axios 1.x** (реальные REST-запросы)
- нативный **WebSocket** (reconnect/backoff)
- **SCSS** (`sass` 1.x, Dart Sass), шрифт **Inter** (`@fontsource-variable/inter`)
- **Vitest 5** + `@vue/test-utils` + `jsdom`
- ESLint 10 (flat config) + typescript-eslint + eslint-plugin-vue + Prettier, `vue-tsc --noEmit`
- Node.js 26 LTS, npm 11

Моковые данные и MSW из проекта удалены; `VITE_USE_MOCKS` не используется.

---

## 3. Страницы и маршруты

| Маршрут | Страница | Доступ | Назначение |
|---|---|---|---|
| `/login` | LoginPage | публичная | Вход по `username/password`, получение JWT, редирект на `/tasks` |
| `/` | — | защищённый | Редирект на `/tasks` |
| `/tasks` | TasksPage | защищённая | Список задач (обход и поиск компаний), статусы, запуск парсера и поиска компаний, пагинация |
| `/tasks/:id` | TaskDetailPage | защищённая | Карточка задачи: статус/прогресс/этап, отмена, результаты: товары задачи (обход) или компании (поиск компаний); экспорт CSV/XLSX для обхода |
| `/companies` | CompaniesPage | защищённая | Компании из Checko, ProductCenter и Производитель.рф: список, фильтры, карточка, загрузка контактов, создание источника, привязка к отрасли |
| `/industries` | IndustriesPage | защищённая | Отрасли: дерево «отрасль → подотрасли (подкатегории)», создание/редактирование/удаление узлов |
| `/products` | ProductsPage | защищённая | Все товары: фильтры `run_id`, `source_id`, поиск `q`, серверная пагинация, drawer товара, экспорт CSV/XLSX |
| `/sources` | SourcesPage | защищённая | Источники: список, добавление, редактирование, удаление, параметры |
| `/search-settings` | SearchSettingsPage | защищённая (админ) | Глобальный словарь поиска: фразы/веса, материал, продукция, boost-термины, предпросмотр, история версий |
| `*` | NotFoundPage | публичная | 404 со ссылкой на `/tasks` |

Все защищённые страницы обёрнуты в `AppLayout` (сайдбар, шапка, пользователь, тема, выход).

### 3.1. AppLayout

- Меню: **Задачи** (`/tasks`), **Компании** (`/companies`), **Отрасли** (`/industries`), **Источники** (`/sources`), **Настройки поиска** (`/search-settings`). Страница `/products` скрыта из меню, но маршрут и сама страница сохранены.
- Шапка: название раздела, переключатель темы, пользователь (`GET /auth/me`, `username`), выход (`auth.logout()` → `/login`).
- Мобильный режим: сайдбар открывается кнопкой-меню, закрывается по оверлею/переходу.
- Будущие разделы (RAG, Битрикс24, рассылка, планировщик) и health-индикатор не добавляются.

### 3.2. LoginPage (`/login`)

- Карточка входа с формой `username`/`password` (Ant Design Vue Form, валидация, состояние загрузки).
- `POST /auth/login` → `access_token` сохраняется в `sessionStorage` (`pf_token`) через Pinia auth-store; затем `GET /auth/me`.
- Переход на `redirect` из query (если безопасный локальный путь) или на `/tasks`; ошибка 401 выводится в `a-alert`.
- Если пользователь уже авторизован — редирект на `/tasks`.
- Переключатель темы доступен и на странице входа.
- На странице показан блок «Доступ администратора» (`admin / admin` по умолчанию backend).

### 3.3. TasksPage (`/tasks`)

- Заголовок, кнопки «Обновить», **«Найти компании»**, **«Со своими словами»** и **«Запустить парсер»**.
- **«Найти компании»**: модалка `Найти компании` (`width 640`): ключевые слова для каталогов (по умолчанию «алюминий», «теплоизоляция», «утеплитель», «минеральная вата»), коды ОКВЭД для Чекко (по умолчанию `24.42`, `23.99`), селектор регионов для Чекко (мультивыбор всех 85 регионов РФ, по умолчанию выбраны все; пусто или все = поиск по РФ), чекбокс «Только действующие компании», выбор провайдеров (Чекко, ProductCenter, Производитель.рф — все включены по умолчанию). Параметры запоминаются в `localStorage` (`pf-company-search-last`) и подставляются при следующем открытии; валидация: Чекко требует ОКВЭД, каталоги требуют ключевые слова. `POST /runs` с `{kind: "company_search", company_search: {providers, okved_codes, keywords, regions, active_only}}`; при успехе сообщение и переход на `/tasks/{id}`.
- Запуск: `POST /runs` с `{}` (backend обходит все включённые источники и берёт активную глобальную версию словаря), на время запроса кнопка в loading; при ошибке — уведомление, при успехе — сообщение и переход на `/tasks/{id}`.
- **«Запустить со своими словами»**: модалка `Запуск со своими словами` (`width 960`), предзаполненная текущим глобальным конфигом (через `GET /search-settings`); содержит `SearchSettingsEditor` и `SearchPreview`, предупреждение, что слова действуют только на этот запуск. Кнопка «Запустить с этими словами» вызывает `POST /runs` с `search_config` (нормализованный снимок); глобальный словарь не меняется. Проверка `hasSearchRules` до отправки; ошибки backend показываются уведомлением.
- При наличии `queued`/`running` — плашка «список обновляется автоматически каждые 4 секунды», `refetchInterval` 4 с; иначе автоопрос выключен.
- `TasksTable`: ID, тип задачи (`Обход` / `Компании`), статус (бейдж), триггер, создана, длительность, прогресс (для обхода — страницы/товары/ошибки, для поиска компаний — запросы/компании/ошибки); клик по всей строке открывает задачу; пагинация по 20, «Всего задач».
- Состояния: `TableSkeleton`, `EmptyState`, `ErrorState` с повтором.

### 3.4. TaskDetailPage (`/tasks/:id`)

- Ссылка «К списку задач», заголовок `Задача #ID`, дата создания, `StatusBadge`, кнопка обновления, **«Отменить»** (Popconfirm; `POST /runs/{id}/cancel`, активна для `queued`/`running` и если отмена ещё не запрошена), **«Экспорт CSV» / «Экспорт XLSX»** (`GET /runs/{id}/export`; только для задач обхода).
- `TaskProgress`: этап/текущий источник (из WS `stage`), progress bar, 4 показателя (для `crawl`: страницы, товары, ошибки, время; для `company_search`: шаги поиска, компании, ошибки, время), метаданные (создана/запущена/завершена/триггер/запрошена отмена), `a-alert` при `error_message`.
- Раздел результатов (без логов): для `crawl` — **«Товары задачи»** (`ProductsExplorer` с `run_id = id`, без фильтра по задаче и без кнопок экспорта); для `company_search` — **«Компании»** (`CompaniesExplorer` с `run_id = id`). Раздел «Логи» из карточки задачи убран.
- WebSocket `ws://127.0.0.1:8000/ws/runs/{id}?token=<JWT>`: `snapshot` при подключении, `status`/`result`/`stage`/`progress`/`error`; reconnect с экспоненциальным backoff; коды `4401` (выход на логин) и `4404` (ошибка, без бесконечного reconnect); после терминального статуса — инвалидация кэша задач/товаров.
- Состояния: `ContentSkeleton`, 404 («Задача не найдена»), ошибка сети, пустые товары/компании.

### 3.5. ProductsPage (`/products`)

- `ProductsExplorer` с `sync-url`:
  - фильтры: задача (`run_id`, select из `GET /runs`), источник (`source_id`, select из `GET /sources`), поиск `q` (debounce 320 мс; backend ищет по name/description/article/email/url), «Сбросить»;
  - фильтры и страница синхронизируются с URL query: `run_id`, `source_id`, `q`, `page` (ссылка воспроизводит выборку, работает назад/вперёд);
  - таблица: наименование (иконка, имя в 2 строки, ID товара и задача), артикул, контакты, источник, ключевые слова тегами (+N), скоринг, дата; пагинация по 50, «Показано X–Y из N», обновление;
  - экспорт **CSV/XLSX** по текущим фильтрам: `GET /items/export?run_id=&source_id=&q=&format=` (axios `responseType: 'blob'`, Bearer, имя файла из `Content-Disposition`); кнопки показывают loading и неактивны без данных;
  - состояния: `TableSkeleton`, `Spin`-оверлей при смене фильтров/страницы, `EmptyState` с кнопкой сброса, `ErrorState`.
- `ProductDrawer`: название, артикул, скоринг, ссылка на страницу источника (`target="_blank" rel="noopener noreferrer"`), источник, дата, контакты (`mailto:`/`tel:`), характеристики key/value, ключевые слова, служебные ID/задача/страница/URL. Полное описание страницы в карточке не выводится — оно хранится в backend и используется только поиском.
- **Скоринг:** backend возвращает взвешенные баллы (не проценты); UI показывает числа как `Скоринг, б.` / `Скоринг N б.` (`formatScore` без `%`).

### 3.6. SearchSettingsPage (`/search-settings`)

Доступна только авторизованному администратору (общий ProtectedRoute).

- Заголовок, бейдж «Активная версия: vN», кнопка «Обновить».
- `SearchSettingsEditor` (редактируемая форма словаря):
  - **Приоритетные фразы**: строки «фраза + вес» (добавить/удалить/изменить), подсказка про ×1.5 в названии; веса > 0;
  - **Материал** и **Продукция**: AntD Select `mode="tags"` (слова по Enter/запятой);
  - **Boost-термины**: textarea (по одному термину в строке), счётчик терминов; веса связки «материал + продукция» и одного boost-термина.
- `SearchPreview` (предпросмотр, в т.ч. для несохранённых настроек): поля «Название», «Описание», «Характеристики» (строки `Ключ: значение` или JSON), кнопка «Проверить совпадение» → `POST /search-settings/preview`; показывает `Совпадение найдено`, скоринг в баллах, теги сработавших фраз/терминов/boost или «Совпадений нет».
- Панель сохранения: поле комментария к версии, статус «Есть несохранённые изменения/Сохранено», «Отменить изменения», «Сохранить версию» (`PUT /search-settings`, нормализация конфига, проверка `hasSearchRules`). После сохранения обновляются активная версия, baseline и история.
- **История версий** (`GET /search-settings/history`): строки версий — номер, комментарий, автор, дата, бейдж активной; действия «Посмотреть» (Drawer с JSON конфига) и «Восстановить» (`POST /search-settings/{version}/restore` с Popconfirm; для активной версии недоступно). Восстановление создаёт новую версию.
- Состояния: `ContentSkeleton` при первой загрузке, `ErrorState` с повтором, скелетон истории, уведомления об ошибках/успехе.

### 3.7. SourcesPage (`/sources`)

- `SourcesTable`: сводные карточки «Всего источников», «Включено», «С авторизацией»; кнопка «Обновить» и «Добавить источник» в шапке `SourcesPage`; таблица (`GET /sources`): источник (`name` + `key`), базовый URL, режим (`Авто`/`HTTP`/`Браузер`), статус, лимиты (`max_pages`/`max_depth`/`delay_seconds`, nullable → `—`), Robots, Авторизация, «Подробнее». Клик по строке открывает Drawer.
- Drawer источника: кнопки «Редактировать» и «Удалить» (Popconfirm), статус, режим, ключ, дата обновления, базовый URL, `start_urls`, параметры обхода, `product_link_patterns`, `include_patterns`/`exclude_patterns`, `selectors` JSON, `auth` JSON.
- `SourceFormModal` (создание/редактирование): `key`, `name`, `base_url`, `start_urls` (по одному в строке), `mode`, `max_pages`, `max_depth`, `delay_seconds`, `obey_robots`, `enabled`, `include_patterns`, `exclude_patterns`, `product_link_patterns` (по одному в строке), `selectors` и `auth` (JSON-объекты). Клиентская валидация ключа/URL/JSON; `POST /sources` или `PUT /sources/{id}`; после успеха инвалидация `['sources']`, сообщение и обновление Drawer/таблицы.
- Удаление: `DELETE /sources/{id}`; если у источника уже есть страницы или найденные товары, backend отвечает 409 — показывается сообщение с предложением отключить источник; иначе список и счётчики обновляются.
- Состояния: `TableSkeleton`, `EmptyState` с подсказкой добавить источник, `ErrorState`, кнопка «Обновить».

### 3.8. CompaniesPage (`/companies`)

- `CompaniesExplorer`: поиск по названию/ИНН/сайту (debounce 320 мс), чекбокс «Только с сайтом», фильтр по отрасли (селектор по дереву отраслей, включая подотрасли), обновление, таблица (`GET /companies`): компания (`name` + ИНН), ОКВЭД, регион/город, сайт, контакты (количество e-mail/телефонов), статус, «Подробнее»; пагинация по 20. Клик по строке открывает Drawer.
- Drawer компании: кнопки «Загрузить контакты из Checko» (`POST /companies/{id}/enrich` — тратит 1 запрос Checko), «Создать источник» (`POST /companies/{id}/source` из сайта компании) или «Открыть источники»; поле «Отрасль» (селектор по дереву отраслей, `PUT /companies/{id}/industry`); реквизиты (ИНН/ОГРН/ОКВЭД/регион/город/полное название), сайт, e-mail/телефоны, список источников данных, служебная информация.
- Компонент переиспользуется в карточке задачи `company_search` с фильтром `run_id`.

### 3.9. IndustriesPage (`/industries`)

- Заголовок «Отрасли», кнопка «Добавить отрасль» (создание корневого узла), обновление.
- `IndustriesTree`: древовидное представление отраслей (`GET /industries`) с раскрытием/сворачиванием и вложенностью любой глубины: корневая отрасль → подотрасли (подкатегории) → их подкатегории. У каждого узла действия: «Добавить подотрасль», «Редактировать», «Удалить»; показываются название, описание (если есть) и количество дочерних узлов/компаний (если отдаётся).
- `IndustryFormModal`: создание корня, создание подотрасли (`parent_id` выбранного узла) и редактирование (название, родитель/отрасль, описание, порядок сортировки); валидация названия; после успеха инвалидация `['industries']`, обновление дерева и сообщение.
- Удаление: Popconfirm → `DELETE /industries/{id}`; удалить можно только лист без привязанных компаний; при `409` показывается сообщение с причиной (есть подотрасли/компании), дерево не меняется.
- Состояния: скелетон загрузки, пустое состояние с кнопкой «Добавить отрасль», ошибка с повтором, уведомления об ошибках/успехе.

### 3.10. NotFoundPage

- `a-result status="404"`, кнопка возврата на `/tasks`.

### 3.11. Лоадеры

- `PageLoader` (`shared/ui`), `TableSkeleton`, `ContentSkeleton`, AntD `Skeleton`/`Spin`/`Progress`.
- Скелетоны повторяют структуру контента; при обновлении — аккуратный Spin-оверлей; анимации учитывают `prefers-reduced-motion`, цвета — из темы.

---

## 4. Архитектура

FSD-слои: `app → pages → widgets → features → entities → shared`. Слой импортирует только слои ниже;
`shared` не импортирует верхние слои; циклические импорты запрещены.

```
src/
  app/
    router.ts                 # маршруты + guard авторизации + document.title
    layouts/AppLayout.vue     # сайдбар, шапка, тема, пользователь, выход
    styles/                   # _variables, _mixins, _themes, global.scss
  pages/
    LoginPage/LoginPage.vue
    TasksPage/TasksPage.vue
    TaskDetailPage/TaskDetailPage.vue
    CompaniesPage/CompaniesPage.vue
    IndustriesPage/IndustriesPage.vue
    ProductsPage/ProductsPage.vue
    SourcesPage/SourcesPage.vue
    SearchSettingsPage/SearchSettingsPage.vue
    NotFoundPage/NotFoundPage.vue
  widgets/
    TasksTable/TasksTable.vue         # таблица задач + пагинация
    TaskProgress/TaskProgress.vue     # прогресс/этап/метрики задачи
    LogConsole/LogConsole.vue         # live-логи (не используется в карточке задачи)
    CompaniesExplorer/CompaniesExplorer.vue # компании + фильтры + drawer + контакты/источник
    IndustriesTree/IndustriesTree.vue # дерево отраслей/подотраслей + действия над узлами
    IndustryFormModal/IndustryFormModal.vue # модалка добавления/редактирования отрасли
    ProductsExplorer/ProductsExplorer.vue  # фильтры+таблица+URL sync+экспорт+drawer
    ProductDrawer/ProductDrawer.vue   # карточка товара
    SourcesTable/SourcesTable.vue     # источники + drawer + удаление
    SourceFormModal/SourceFormModal.vue # модалка добавления/редактирования источника
    SearchSettingsEditor/SearchSettingsEditor.vue # редактор словаря (фразы/материал/продукция/boost)
    SearchPreview/SearchPreview.vue   # предпросмотр совпадений по примеру текста
  features/
    auth/authStore.ts         # login/logout, user, token в sessionStorage
    theme/themeStore.ts, ThemeToggle.vue
    task-monitor/useTaskMonitor.ts    # WebSocket-подписка, snapshot, события, инвалидация
  entities/
    run/                      # model (статусы/триггеры, model.spec.ts), ui/StatusBadge.vue
    product/                  # model (тон скоринга, имя товара), ui/ScoreBadge.vue
    source/                   # model (режим источника, наличие авторизации)
  shared/
    api/
      client.ts               # axios instance, Bearer, ApiError, 401, событие pf:unauthorized
      auth.ts, runs.ts, items.ts, sources.ts, companies.ts, industries.ts, exports.ts,
      searchSettings.ts, types.ts, index.ts
    ws/
      protocol.ts             # типы WS-сообщений backend
      runSocket.ts            # NativeRunSocket: reconnect/backoff, 4401/4404
      index.ts                # createRunSocket -> NativeRunSocket
    ui/                       # PageHeader, ErrorState, EmptyState,
                              # PageLoader, TableSkeleton, ContentSkeleton
    lib/                      # format.ts, format.spec.ts, download.ts,
                              # sourceForm.ts, sourceForm.spec.ts,
                              # searchConfig.ts (normalize/clone/hasRules)
    config/env.ts             # VITE_API_URL, VITE_WS_URL
  App.vue                     # ConfigProvider (ru_RU, тема)
  main.ts                     # Pinia, Router, Antd, VueQueryPlugin, обработчик pf:unauthorized
  env.d.ts
```

---

## 5. Интеграция с backend

Базовый URL API: `http://127.0.0.1:8000/api/v1` (`VITE_API_URL`), WebSocket: `ws://127.0.0.1:8000` (`VITE_WS_URL`).
CORS backend разрешает `http://localhost:5173`; Vite dev-сервер запускается на `localhost:5173` (без прокси).

### Авторизация

- `POST /auth/login` `{username, password}` → `{access_token, token_type}`; `GET /auth/me` с `Authorization: Bearer`.
- Токен хранится в `sessionStorage` (`pf_token`) + Pinia; request interceptor добавляет Bearer.
- Response interceptor: ошибки → `ApiError(status, detail, payload)`; при 401 (кроме `/auth/login`) удаляет токен и шлёт `window` событие `pf:unauthorized` → logout + редирект на `/login`.
- Router guard: защищённые маршруты требуют токен; при наличии токена вызывает `auth.ensureUser()` (`GET /auth/me`) с обработкой ошибок.

### Задачи и запуск

- `POST /runs` с `{}` (обход всех включённых источников); `GET /runs?limit=20&offset=`; `GET /runs/{id}`; `POST /runs/{id}/cancel`; `GET /runs/{id}/logs?limit=200`; `GET /runs/{id}/items`.
- Запуск/отмена — через REST; live-состояние — через WebSocket.

### Товары и экспорт

- `GET /items?run_id=&source_id=&q=&limit=50&offset=`.
- `GET /items/export?run_id=&source_id=&q=&format=csv|xlsx` — экспорт по текущим фильтрам.
- `GET /runs/{id}/export?format=csv|xlsx` — экспорт задачи.
- Blob-скачивание: `responseType: 'blob'`, имя файла из `Content-Disposition` (fallback `products.<ext>`/`run_<id>.<ext>`), object URL + клик.

### Настройки поиска

- `GET /search-settings` — активный словарь (`config`, `version`, `comment`, `created_by`, `created_at`, `is_active`).
- `PUT /search-settings` — `{config, comment?}` → новая активная версия (валидация Pydantic; должны быть заданы фразы, либо материал+продукция, либо legacy terms).
- `GET /search-settings/history?limit&offset` → `{items, total}`.
- `POST /search-settings/{version}/restore` — создать новую версию из указанной.
- `POST /search-settings/preview` — `{name, description, characteristics, config?}` → `{keywords, score, matched}` (если `config` не передан — активный словарь).
- `POST /runs` принимает опциональный `search_config` — снимок словаря только для этого запуска; backend сохраняет его в `params` и воркер использует именно снимок.

### WebSocket

- `ws://127.0.0.1:8000/ws/runs/{id}?token=<JWT>`.
- `snapshot` → `{run, logs}`; далее события `status`, `result`, `stage`, `progress`, `log`, `error`, `command`.
- `NativeRunSocket`: reconnect с backoff (1 с → … ≤ 15 с + jitter); `4401` → `pf:unauthorized`; `4404` → статус ошибки без reconnect.
- `useTaskMonitor`: применяет snapshot, обновляет `liveRun`/логи (буфер 1000), отслеживает текущий источник/этап; после терминального статуса инвалидирует `['task', id]`, `['task', id, 'logs']`, `['task', id, 'items']`, `['tasks']`, `['products']`.

---

## 6. Стили, тема, шрифт

- **SCSS (Dart Sass)**: в SFC `<style scoped lang="scss">`, в глобальных файлах `@use`/`@forward` (без `@import`).
- `app/styles/_variables.scss` — брейкпоинты/размеры; `_mixins.scss` — миксины; `_themes.scss` — CSS-переменные светлой/тёмной темы; `global.scss` — база, утилиты, скроллбары, AntD-переопределения.
- **Тема:** `ConfigProvider` c `theme.defaultAlgorithm`/`theme.darkAlgorithm` и токенами (primary, поверхности, таблицы, drawer, modal); переключатель `ThemeToggle` в шапке и на `/login`; режим в Pinia; сохраняется в `localStorage` (`pf-theme`), при первом входе — `prefers-color-scheme`; на `<html>` выставляется `data-theme="light|dark"`.
- **Шрифт:** Inter (`@fontsource-variable/inter`), подключён в `main.ts`; `fontFamily` в токенах AntD и `body`.
- Адаптивность: сайдбар превращается в off-canvas < 900px; таблицы имеют горизонтальный скролл; тулбары/карточки переносятся.

---

## 7. TS и качество

- `strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `vue-tsc --noEmit`.
- `no-explicit-any: error`; `unknown` + сужение; `import type`; без `@ts-ignore`; ESM-only.
- `async/await`; ошибки типизируются через `ApiError`/`getErrorMessage`; promise-ошибки обрабатываются в mutation/query.
- Автотесты Vitest (jsdom) — **31 тест в 10 файлах**:
  - **unit** (`shared/lib/*.spec.ts`, `entities/run/model.spec.ts`): форматирование дат/длительности/скоринга, `filenameFromDisposition`, нормализация/валидация/клонирование словаря, разбор строк и JSON формы источника, подписи статусов/триггеров задач;
  - **компонентные** (`*.spec.ts` рядом с Vue-компонентами, `@vue/test-utils`): `LoginPage` (валидация и вызов входа), `TasksTable` (клик по строке/ячейке эмитит `open`), `SourceFormModal` (валидация, парсинг полей, payload для `POST/PUT`), `SourcesTable` (создание/редактирование/удаление через модалку и Drawer, ошибки), `CompaniesExplorer` (загрузка списка, enrich контактов, создание источника), `SearchSettingsPage` (сохранение версии, история, просмотр JSON, восстановление), `IndustriesTree` (дерево отраслей/подотраслей, создание/редактирование/удаление, ошибки 409). API-модули и AntD-компоненты в компонентных тестах мокаются/стабаются; проверяется поведение компонента без браузера.
- ESLint flat config + Prettier (`singleQuote`, `semi`, `trailingComma: all`, `printWidth: 100`).
- Проверки: `npm test` (Vitest, все unit + компонентные), `npm run typecheck`, `npm run lint`, `npm run build` — команды качества; запуск линтера/сборки frontend выполняется по запросу.
- E2E-тесты (Playwright) и CI пока не подключены; всё проверяется локально.

---

## 8. Конфигурация и запуск

`.env.example`:
```
VITE_API_URL=http://127.0.0.1:8000/api/v1
VITE_WS_URL=ws://127.0.0.1:8000
```

- Vite dev: `npm run dev` → `http://localhost:5173`.
- Для работы нужен запущенный backend (`uvicorn` :8000 + ARQ worker + PostgreSQL :5433 + Redis :6379) и выполненный `alembic upgrade head`.
- Скрипты: `dev`, `build`, `preview`, `typecheck`, `lint`, `format`, `test`, `test:watch`, `api:types` (генерация типов из OpenAPI backend при необходимости).

---

## 9. Git и организация

- Ветка разработки: `feature/frontend-mvp`; ветка `dev` создана от начального коммита.
- Автор: `kavrenuk <klavrenuk@yandex.ru>` (локальный конфиг репозитория).
- Коммиты — локально; **push — только по явной команде пользователя**.
- `.gitignore`: `node_modules`, `dist`, `.env*` (кроме `.env.example`), кэши, покрытие, IDE/OS, логи.
- `SPEC.md` обновляется по явной команде пользователя.

---

## 10. Ограничения и дальнейшие шаги

- Поиск переориентирован на алюминиевую тематику СТД (приоритетные фразы «алюминиевая лента», «алюминиевая лента АД31» и др.); словарь редактируется в разделе «Настройки поиска» (глобально, с историей версий) или задаётся индивидуально при запуске («Со своими словами»). Стартовый `config/sources.yaml` содержит Метапром, КУМЗ, РУСАЛ, Металлсервис (mc.ru), РЕАЛИТ и Алюмет; источники управляются через страницу «Источники» (CRUD). Старые СИБУР, Neftegaz.RU и ChemPort.Ru отключены; для точного извлечения товаров нужны селекторы под конкретные сайты.
- Товар vs новость: HTML-фолбэк может сохранять новостные страницы как «товар»; нужны селекторы/адаптеры и правила классификации.
- Не реализованы: RAG-карточки, Битрикс24, рассылка, планировщик, роли пользователей, CI/e2e.
- Скоринг отображается в баллах (взвешенная сумма от backend), не в процентах.
