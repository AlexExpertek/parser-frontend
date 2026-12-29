# Спецификация frontend-проекта Parser Frontend

**Дата обновления:** 29.12.2026  
**Репозиторий:** `parser-frontend` (ветка `feature/frontend-mvp`)  
**Статус:** SPA-админка реализована, интегрирована с реальным backend (`parser-backend`: FastAPI + PostgreSQL + Redis/ARQ + WebSocket). Моковые данные из фронтенда удалены. Реализованы контакты в карточке задачи (фильтры, сферы, экспорт), рассылки через Битрикс24 (получатели — найденные контакты и/или `klavrenuk@yandex.ru`, редактор текста письма TipTap с вставкой изображений, вложения drag&drop), роли `admin`/`superadmin`, refresh-авторизация и страница мониторинга для суперадмина.

**Роли:** `admin` — пользователь системы (рабочий доступ: задачи, контакты, рассылки); `superadmin` — разработчик-администратор (дополнительно доступны логи задач и страница «Мониторинг»).

> Backend — источник истины по API, схемам и поведению (`../parser-backend/SPEC.md`).
> Изменения backend — только по отдельной договорённости.

---

## 1. Назначение

Рабочее место администратора для веб-парсера Ступинского Торгового дома (СТД):
запуск обхода сайтов, наблюдение за задачами в реальном времени, просмотр найденных
товаров/страниц с контактами и характеристиками, источники, компании, сферы, рассылки,
экспорт CSV/XLSX. Суперадмин дополнительно видит логи задач в карточке и страницу «Мониторинг».

---

## 2. Стек (фактически установленный)

- **Vue 3** (`3.5.x`), **Vite 8**, **TypeScript** (`5.9.x`, strict)
- **Vue Router 5**, **Pinia 4**, **@tanstack/vue-query 5**
- **Ant Design Vue 4** (`ru_RU`), `@ant-design/icons-vue`, `dayjs`
- **TipTap 3** (`@tiptap/vue-3`, `@tiptap/starter-kit`, `@tiptap/extension-image`) — редактор текста письма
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
| `/login` | LoginPage | публичная | Вход по `username/password`, галочка «Сохранить вход» (refresh-cookie), редирект на `/tasks` или `redirect` |
| `/` | — | защищённый | Редирект на `/tasks` |
| `/tasks` | TasksPage | защищённая | Список задач (обход, поиск компаний, полный сбор), статусы, запуск полного сбора по кнопке «Запустить» (модалка «Запуск сбора» с проверкой словаря), пагинация |
| `/tasks/:id` | TaskDetailPage | защищённая | Карточка задачи: статус/прогресс/этап, отмена, контакты задачи («Контактов: N», фильтры, таблица, экспорт CSV/XLSX); вкладка «Логи» (история + live WebSocket) — только для `superadmin` |
| `/industries` | IndustriesPage | защищённая | Сферы: дерево «сфера → подкатегории» и товары выбранной сферы (с учётом подкатегорий), создание/редактирование/удаление |
| `/mailings` | MailingsPage | защищённая | Список рассылок: поиск, фильтры (статус, автор, даты), сортировка по колонкам, пагинация, создание рассылки |
| `/mailings/:id` | MailingDetailPage | защищённая | Карточка рассылки: заголовок, получатели, предпросмотр письма в корпоративном шаблоне / исходный HTML, вложения, логи (только superadmin); редактирование/удаление только черновиков |
| `/sources` | SourcesPage | защищённая | Источники: список, добавление, редактирование, удаление, параметры |
| `/search-settings` | SearchSettingsPage | защищённая | Глобальный словарь поиска: фразы/веса, материал, продукция, boost-термины, предпросмотр, история версий |
| `/monitoring` | MonitoringPage | защищённая, только `superadmin` | Мониторинг: статус системы/очереди, активные задачи, статистика за 24ч/7д, ошибки из логов, объёмы данных, источники без товаров; ручное обновление |
| `*` | NotFoundPage | публичная | 404 со ссылкой на `/tasks` |

Все защищённые страницы обёрнуты в `AppLayout` (сайдбар, шапка, пользователь, тема, выход). Маршруты `/companies` и `/products` удалены из роутера и меню; одноимённые страницы/компоненты остаются в коде как неиспользуемые.

### 3.1. AppLayout

- Меню: **Задачи** (`/tasks`), **Сферы** (`/industries`), **Рассылки** (`/mailings`), **Источники** (`/sources`), **Настройки поиска** (`/search-settings`), **Мониторинг** (`/monitoring`) — в самом низу меню и только для `superadmin`.
- Шапка: название раздела, переключатель темы, пользователь (`GET /auth/me`: `username`, `role` — подпись «разработчик-администратор» для `superadmin` / «пользователь» для `admin`), выход (`auth.logout()` вызывает `POST /auth/logout`, очищает состояние и ведёт на `/login`).
- Мобильный режим: сайдбар открывается кнопкой-меню, закрывается по оверлею/переходу.
- Будущие разделы (RAG, полная интеграция с Битрикс24, планировщик) и health-индикатор не добавляются.

### 3.2. LoginPage (`/login`)

- Карточка входа с формой `username`/`password` (Ant Design Vue Form, валидация, состояние загрузки), переключатель темы, сообщение об успешном входе — «Добро пожаловать».
- Галочка **«Сохранить вход»** под полем пароля (выровнена по левому краю). `POST /auth/login` отправляет `{username, password, remember}`.
- Access-JWT сохраняется в `sessionStorage` (`pf_token`) через Pinia auth-store; затем `GET /auth/me` (получает `role`).
- При `remember=true` backend выставляет HttpOnly-cookie `pf_refresh_token`; фронт ставит только флаг `pf_remember_session=1` в `localStorage` для попытки восстановления сессии. Пароль/логин в `localStorage` не хранятся; старый ключ `pf_remembered_login` принудительно удаляется при запуске приложения.
- При `remember=false` refresh-cookie и флаг очищаются — сессия живёт только в `sessionStorage` вкладки.
- Переход на `redirect` из query (если безопасный локальный путь) или на `/tasks`; ошибка 401 выводится в `a-alert`.
- Если пользователь уже авторизован (или сессия восстановлена через refresh-cookie) — редирект на `/tasks`.

### 3.3. TasksPage (`/tasks`)

- Заголовок, кнопки «Обновить» и **«Запустить»** (кнопки «Найти компании» и «Со своими словами» удалены).
- **«Запустить»**: открывает модалку `Запуск сбора` (`width 960`), предзаполненную текущим глобальным конфигом (через `GET /search-settings`). В модалке только `SearchSettingsEditor` с `collapse-weights` (без `SearchPreview` и без информационного `a-alert`): приоритетные фразы, материал, продукция, boost-термины; веса связки и boost-термина скрыты в сворачиваемом блоке **«Дополнительно»**. Кнопка **«Запуск»** нормализует словарь (`normalizeSearchConfig`), проверяет `hasSearchRules` (иначе предупреждение «Укажите хотя бы одну приоритетную фразу или заполните материал и продукцию») и вызывает `POST /runs` с `{kind: "full", search_config: <снимок>}`: одна задача — обход всех включённых источников и затем поиск компаний по всем провайдерам (Checko, ProductCenter, Производитель.рф, Google; параметры поиска компаний — дефолтные backend: ОКВЭД `24.42`/`23.99`, ключевые слова «алюминий», «теплоизоляция», «утеплитель», «минеральная вата», все регионы, только действующие). Глобальный словарь не меняется; при успехе — сообщение «Задача #N создана — запущен полный сбор» и переход на `/tasks/{id}`, при ошибке — уведомление.
- Отдельного UI-запуска `company_search` (модалка «Найти компании» и `localStorage pf-company-search-last`) больше нет; API `POST /runs` с `kind: "company_search"` продолжает поддерживаться backend.
- При наличии `queued`/`running` — плашка «список обновляется автоматически каждые 4 секунды», `refetchInterval` 4 с; иначе автоопрос выключен.
- `TasksTable`: ID, тип задачи (`Обход` / `Компании` / `Полный сбор`), статус (бейдж, у полного сбора зелёный), триггер, создана, длительность, прогресс (для обхода — страницы/найд./ошибки, для поиска компаний — запросы/комп./ошибки, для полного сбора — стр./найд./ошибки); клик по всей строке открывает задачу; пагинация по 20, «Всего задач»; пустое состояние предлагает нажать «Запустить».
- Состояния: `TableSkeleton`, `EmptyState`, `ErrorState` с повтором.

### 3.4. TaskDetailPage (`/tasks/:id`)

- Ссылка «К списку задач», заголовок `Задача #ID`, дата создания, `StatusBadge`, кнопка обновления, **«Отменить»** (Popconfirm; `POST /runs/{id}/cancel`, активна для `queued`/`running` и если отмена ещё не запрошена). Eyebrow: «Поиск компаний» для `company_search`, «Полный сбор» для `full`, «Задача парсинга» для `crawl`. Экспортных кнопок в шапке нет — экспорт контактов находится в блоке контактов.
- `TaskProgress`: этап/текущий источник (из WS `stage`), progress bar, 4 показателя (для `crawl`: страницы, «Найдено записей», ошибки, время; для `company_search`: шаги поиска, «Компаний найдено», ошибки, время; для `full`: «Страниц и шагов», «Найдено записей», ошибки, время), метаданные (создана/запущена/завершена/триггер/запрошена отмена), `a-alert` при `error_message`. Для `company_search` этап показывает провайдеров из `run.params.providers` (Чекко, ProductCenter, Производитель.рф, Google), а не всегда «в Чекко». Для `full`: во время обхода показывается текущий этап/источник, при переходе к компаниям WS-событие `stage` с `source_key="company_search"` отображается как «Поиск компаний», после завершения — «Полный сбор завершён».
- **Логи (только `superadmin`):** вкладки «Логи» (активна по умолчанию) и «Контакты»; вкладка «Логи» показывает `LogConsole` со счётчиком, историю из `GET /runs/{id}/logs?limit=200` (`logsQuery` включён только при `isSuperadmin`) и live-обновления из WebSocket. Кнопка обновления дополнительно перезапрашивает логи и инвалидирует кэш контактов. Обычный `admin` вкладок не видит: отображается только блок контактов, запрос `/runs/{id}/logs` с фронта не выполняется.
- Результаты вместо товаров/компаний — `ContactsExplorer` с `run_id = id`: блок «Контактов: N» (один запрос `GET /contacts?run_id&limit=1`, счётчик компаний убран), таблица контактов (E-mail, Телефон, Компания, «Источник» — тег Товар/Сайт компании/Checko/Каталог, «Сферы» — теги сфер, «Где найден» — контекст и ссылка на URL, дата), поиск по e-mail/домену/компании (debounce 320 мс), фильтр источника, фильтр сферы (select из `GET /industries` с иерархией; при ошибке загрузки сфер показывается `a-alert` «Не удалось загрузить сферы»), чекбокс «Только e-mail», пагинация по 20, обновление, экспорт CSV/XLSX с учётом текущих фильтров (включая `industry_id`; кнопки экспорта неактивны при пустой выборке, `GET /contacts/export`). При переходе задачи в терминальный статус кэш контактов инвалидируется.
- WebSocket `ws://127.0.0.1:8000/ws/runs/{id}?token=<JWT>`: `snapshot` при подключении, `status`/`result`/`stage`/`progress`/`error`/`log`; reconnect с экспоненциальным backoff; коды `4401` (выход на логин) и `4404` (ошибка, без бесконечного reconnect); после терминального статуса — инвалидация кэша задач/товаров/контактов. Backend не фильтрует логи по роли в WebSocket — скрытие логов для `admin` реализовано только в UI.
- Состояния: `ContentSkeleton`, 404 («Задача не найдена»), ошибка сети, пустые контакты («Контакты не найдены»).

### 3.5. ProductsPage (`/products`)

- `ProductsExplorer` с `sync-url`:
  - фильтры: задача (`run_id`, select из `GET /runs`), источник (`source_id`, select из `GET /sources`), поиск `q` (debounce 320 мс; backend ищет по name/description/article/email/url), «Сбросить»;
  - фильтры, сортировка и страница синхронизируются с URL query: `run_id`, `source_id`, `q`, `sort_by`, `sort_order`, `page` (ссылка воспроизводит выборку, работает назад/вперёд); при отсутствии сортировки параметры `sort_by`/`sort_order` в URL не пишутся;
  - **сортировка:** все 7 колонок (наименование, артикул, контакты, источник, ключевые слова, сферы, дата) сортируются серверно по клику на заголовок; 3 состояния по кругу: `asc` (↑) → `desc` (↓) → `none` (без стрелки, порядок по умолчанию backend) → `asc`. Активна только одна колонка; смена сортировки сбрасывает страницу на 1-ю; «Сбросить» сбрасывает и сортировку;
  - таблица: наименование (иконка, имя в 2 строки, ID товара и задача), артикул, контакты, источник, ключевые слова тегами (+N), **сферы** тегами (+N), дата; пагинация по 50, «Показано X–Y из N», обновление;
  - экспорт **CSV/XLSX** по текущим фильтрам и сортировке: `GET /items/export?run_id=&source_id=&q=&industry_id=&sort_by=&sort_order=&format=`, имя файла `Товары_ДД_ММ_ГГГГ.csv` / `Товары_ДД_ММ_ГГГГ.xlsx` (axios `responseType: 'blob'`, Bearer, имя из `Content-Disposition`); кнопки показывают loading и неактивны без данных;
  - prop `industryId` (используется на странице «Сферы»): фиксирует фильтр по сфере, сбрасывает страницу при смене сферы, меняет пустое состояние на «У сферы пока нет товаров» (если нет активных фильтров), на странице сфер фильтр задач скрыт (`showRunFilter=false`);
  - состояния: `TableSkeleton`, `Spin`-оверлей при смене фильтров/страницы, `EmptyState` с кнопкой сброса, `ErrorState`. Кнопка «Сбросить» активна и при активной только сортировке (сбрасывает сортировку).
- `ProductDrawer`: название, артикул, ссылка на страницу источника (`target="_blank" rel="noopener noreferrer"`), источник, дата, **блок «Сферы»** — мультивыбор сфер (плоские пути `Родитель / Ребёнок`), сохранение изменений через `PUT /items/{id}/industries` с очередью последовательных запросов (быстрые изменения не теряются), уведомления об успехе/ошибке; при ошибке загрузки сфер — `a-alert` «Не удалось загрузить сферы»; контакты (`mailto:`/`tel:`), характеристики key/value, ключевые слова, служебные ID/задача/страница/URL. Полное описание страницы в карточке не выводится — оно хранится в backend и используется только поиском. Ширина drawer'а — `min(580px, 100vw)`.
- **Скоринг:** backend по-прежнему возвращает `score` (взвешенные баллы, не процент) и отдаёт его в API/экспорте, но в UI скоринг не отображается: удалён из таблицы товаров, карточки товара, выбора товаров для рассылки и предпросмотра настроек поиска (`ScoreBadge` в интерфейсе не используется).

### 3.6. SearchSettingsPage (`/search-settings`)

Доступна только авторизованному администратору (общий ProtectedRoute).

- Заголовок, бейдж «Активная версия: vN», кнопка «Обновить»: при отсутствии несохранённых изменений перезагружает активный конфиг и применяет его в редактор; при наличии несохранённых правок оставляет их и показывает уведомление.
- `SearchSettingsEditor` (редактируемая форма словаря):
  - **Приоритетные фразы**: строки «фраза + вес» (добавить/удалить/изменить), подсказка про ×1.5 в названии; веса > 0;
  - **Материал** и **Продукция**: AntD Select `mode="tags"` (слова по Enter/запятой);
  - **Boost-термины**: textarea (по одному термину в строке), счётчик терминов; веса связки «материал + продукция» и одного boost-термина. Prop `collapseWeights` (используется в модалке «Запуск сбора» на `/tasks`) прячет веса в сворачиваемый блок «Дополнительно» (по умолчанию свёрнут); на странице настроек веса отображаются как раньше.
- `SearchPreview` (предпросмотр, в т.ч. для несохранённых настроек; используется только на `/search-settings`, в модалку запуска не входит): поля «Название», «Описание», «Характеристики» (строки `Ключ: значение` или JSON), кнопка «Проверить совпадение» → `POST /search-settings/preview`; показывает `Совпадение найдено`, теги сработавших фраз/терминов/boost или «Совпадений нет» (скоринг в UI не выводится).
- Панель сохранения: поле комментария к версии, статус «Есть несохранённые изменения/Сохранено», «Отменить изменения», «Сохранить версию» (`PUT /search-settings`, нормализация конфига, проверка `hasSearchRules`). После сохранения обновляются активная версия, baseline и история.
- **История версий** (`GET /search-settings/history`): строки версий — номер, комментарий, автор, дата, бейдж активной; действия «Посмотреть» (Drawer с JSON конфига) и «Восстановить» (`POST /search-settings/{version}/restore` с Popconfirm; для активной версии недоступно). Восстановление создаёт новую версию.
- Состояния: `ContentSkeleton` при первой загрузке, `ErrorState` с повтором, скелетон истории, уведомления об ошибках/успехе.

### 3.7. SourcesPage (`/sources`)

- `SourcesTable`: сводные карточки «Всего источников», «Включено», «С авторизацией»; кнопка «Обновить» и «Добавить источник» в шапке `SourcesPage`; таблица (`GET /sources`): источник (`name` + `key`), базовый URL, режим (`Авто`/`HTTP`/`Браузер`), статус, лимиты (`max_pages`/`max_depth`/`delay_seconds`, nullable → `—`), Robots, Авторизация, «Подробнее». Клик по строке открывает Drawer.
- Drawer источника: кнопки «Редактировать» и «Удалить» (Popconfirm), статус, режим, ключ, дата обновления, базовый URL, `start_urls`, параметры обхода, `product_link_patterns`, `include_patterns`/`exclude_patterns`, `selectors` JSON, `auth` JSON.
- `SourceFormModal` (создание/редактирование): basic-поля `name`, `base_url`, `mode`, `obey_robots`, `enabled`; остальные (`start_urls` по одному в строке, `max_pages`, `max_depth`, `delay_seconds`, `include_patterns`, `exclude_patterns`, `product_link_patterns`, `selectors` и `auth` JSON) скрыты в раскрывающемся блоке **«Дополнительно»** (по умолчанию свёрнут). Поля `key` в форме нет — ключ источника генерируется на backend автоматически при создании (из домена `base_url`, иначе транслитом из названия, с суффиксом при совпадении), а при редактировании сохраняется без изменений (в payload `key` не отправляется). Клиентская валидация названия/URL/JSON; `POST /sources` или `PUT /sources/{id}`; после успеха инвалидация `['sources']`, сообщение и обновление Drawer/таблицы.
- Удаление: `DELETE /sources/{id}`; если у источника уже есть страницы или найденные товары, backend отвечает 409 — показывается сообщение с предложением отключить источник; иначе список и счётчики обновляются.
- Состояния: `TableSkeleton`, `EmptyState` с подсказкой добавить источник, `ErrorState`, кнопка «Обновить».

### 3.8. CompaniesPage (`/companies`)

- `CompaniesExplorer`: поиск по названию/ИНН/сайту (debounce 320 мс), чекбокс «Только с сайтом», обновление, таблица (`GET /companies`): компания (`name` + ИНН), ОКВЭД, регион/город, сайт, контакты (количество e-mail/телефонов), статус, «Подробнее»; пагинация по 20. Клик по строке открывает Drawer. Подписи провайдеров: Чекко, ProductCenter, Производитель.рф, Google. Фильтр/привязка по отрасли для компаний пока не реализованы (backend не отдаёт `industry_id`).
- Drawer компании: кнопки «Загрузить контакты из Checko» (`POST /companies/{id}/enrich` — тратит 1 запрос Checko), «Создать источник» (`POST /companies/{id}/source` из сайта компании; после успеха инвалидируются `['companies']` и `['sources']`) или «Открыть источники»; реквизиты (ИНН/ОГРН/ОКВЭД/регион/город/полное название), сайт, e-mail/телефоны, список источников данных, служебная информация. Ширина drawer'а — `min(620px, 100vw)`.
- Компонент переиспользуется в карточке задачи `company_search` с фильтром `run_id`.

### 3.9. IndustriesPage (`/industries`, раздел «Сферы»)

- Заголовок «Сферы», кнопки «Обновить» и «Добавить сферу» (создание корневого узла). Двухколоночная раскладка: слева дерево сфер, справа товары выбранной сферы; на ширине ≤960px колонки складываются в одну.
- `IndustriesTree`: дерево сфер (`GET /industries`) с поиском по названию, раскрытием/сворачиванием, вложенностью любой глубины; корни раскрываются по умолчанию; для выбранной сферы из URL (`?industry_id=`) автоматически раскрываются все родители; если `industry_id` не найден, выбор сбрасывается. Узел показывает название, описание (если есть) и `items_count` (число товаров в поддереве); действия: «Добавить подкатегорию», «Редактировать», «Удалить» (Popconfirm). Доступность: `aria-label` и `aria-expanded` на кнопках.
- Выбор сферы синхронизируется с URL query `industry_id` (`router.replace`). Если сфера не выбрана — справа `EmptyState` «Выберите сферу». Если выбрана — заголовок «Товары сферы» с названием и `ProductsExplorer` с `industry-id`, `show-run-filter=false` (товары с учётом подкатегорий, поиск/источник/экспорт).
- `IndustryFormModal`: создание корня, создание подкатегории (`parent_id` выбранного узла) и редактирование (название, родительская сфера, описание, ключевые слова по одному слову/фразе на строку). В селекте родителя исключаются сама сфера и её потомки. Валидация названия (обязательно, ≤255); `POST /industries` / `PUT /industries/{id}`; ключевые слова нормализуются (trim, уникальные без учёта регистра). После успеха инвалидируются `['industries']`, `['products']`, `['task']` (backend пересчитывает товары при изменении `keywords`/`parent_id`), обновляется дерево, показывается сообщение.
- Удаление: Popconfirm → `DELETE /industries/{id}`; удалить можно только лист (без подкатегорий); при `409` показывается сообщение с причиной, дерево не меняется; при успехе инвалидируются `['industries']` и `['products']`, если удалена выбранная сфера — выбор сбрасывается.
- Состояния: `a-skeleton` при загрузке, пустое состояние с кнопкой «Добавить сферу», «Ничего не найдено» при поиске, `ErrorState` с повтором, уведомления об ошибках/успехе.

### 3.10. Рассылки (`/mailings`, `/mailings/:id`)

- `MailingsPage`: список рассылок с поиском по названию/заголовку (`q`), фильтрами по статусу, автору, датам «с/по»; сортировка кликом по колонкам Рассылка, Статус, Получатели, Автор, Создана (3 состояния по кругу `asc` → `desc` → `none`, активна одна колонка, по умолчанию без сортировки — порядок backend `created_at desc`); кнопка «Сбросить» прижата вправо (активна и при активной только сортировке); фильтры/сортировка/страница синхронизируются с URL; пагинация. Колонки: Рассылка (название + заголовок), Статус («Черновик»/«Отправлено»/«Ошибка»), Получатели (`sent/recipients`), Автор, Создана (колонка ID убрана); клик по строке открывает `/mailings/:id`; кнопки «Обновить», **«Экспорт XLSX»** (скачивает все рассылки по текущим фильтрам/сортировке, имя файла `Рассылки_ДД_ММ_ГГГГ.xlsx`, кнопка неактивна при пустом списке) и «Создать рассылку». Фильтр и колонка «Контент» (товары/компании) удалены; подзаголовок — «История рассылок: получатели, вложения и результаты отправки».
- `MailingFormModal` (создание/редактирование, отдельная страница не используется): поля `title` («Название»), `subject` («Заголовок»; идёт в тему письма и крупный заголовок HTML-письма), `body` — редактор TipTap (`@tiptap/vue-3` + `@tiptap/starter-kit` + `@tiptap/extension-image`, `Image.configure({ inline: false, allowBase64: false })`): панель Жирный/Курсив/Подчёркнутый, маркированный/нумерованный список, ссылка (поповер рядом с кнопкой: поле URL, «Применить»/«Убрать»; проверка схемы `http/https/mailto/tel`, без схемы добавляется `https://`), изображение, отмена/повтор; у иконочных кнопок есть `aria-label`; в письмо уходит HTML (`editor.getHTML()`, пустой редактор → `null`); при редактировании подставляется сохранённый `body`. Кнопка **«Изображение»** открывает модалку: вставка по публичному URL (`http/https`) или загрузка файла PNG/JPG/GIF/WEBP до 5 МБ через `POST /mailings/images` (base64 из `FileReader`), затем в редактор вставляется `<img>` с полученным URL (в предпросмотре редактора `max-width:100%`). Блок **«Получатели»**: первым всегда показан `klavrenuk@yandex.ru` (отправитель `info@tdsm.ru`, отмечен по умолчанию), ниже — все найденные e-mail-контакты (постраничная загрузка `GET /contacts?email_only=true&limit=500` до `total`, без ограничения 500), дедупликация по e-mail, подпись «Источник · компания/контекст · сферы», поиск по e-mail/компании, фильтр сферы на всю ширину (select из `GET /industries`; при ошибке загрузки сфер — `a-alert` «Не удалось загрузить сферы»), чекбокс «Выбрать всех» (по отфильтрованным; недоступен в режиме «Только выбранные»), чекбокс «Только выбранные» (фильтр списка получателей), счётчик «Выбрано получателей: N». Выбранные получатели, скрытые текущим фильтром сферы или поиском, показываются тегами «Выбраны вне фильтра» (можно снять) и сохраняют привязку к контакту через кэш `contactCache`; при ошибке загрузки контактов список получателей остаётся доступен (включая фиксированный адрес). Блоков «Товары в рассылке»/«Компании в рассылке» и пикеров больше нет (удалены вместе с `MailingProductsPicker`/`MailingCompaniesPicker`); при редактировании старых черновиков сохранённые `item_ids`/`company_ids` передаются обратно без затирания. Payload: `contact_ids` — id выбранных контактов, `emails` — выбранные адреса, не привязанные к контакту. Блок **«Вложение»**: `a-upload-dragger` (drag&drop или клик, несколько файлов, до 10 файлов, каждый до 10 МБ, `beforeUpload` не загружает сразу и отклоняет файлы > 10 МБ через `Upload.LIST_IGNORE`), кастомный список файлов (иконка-скрепка, имя с обрезкой, размер, кнопка удаления); стили с hover-эффектами; при загрузке нового файла в карточке показывается прогресс-бар и статус «Загрузка… N%» / «Загружено» / «Ошибка загрузки» (прогресс по файлу через `onUploadProgress`); в модалке изображения также показывается прогресс загрузки. При редактировании черновика подставляются сохранённые вложения (`existing-<id>`), при сохранении они остаются в `attachment_ids`; новые файлы читаются в base64 (`FileReader`) и загружаются через `POST /mailings/attachments` перед созданием/обновлением (размеры проверяются до начала загрузки). При ошибке сохранения/отправки только что загруженные вложения удаляются через `DELETE /mailings/attachments/{id}`. Действия: «Сохранить черновик» (`action: draft`) и «Отправить» (`action: send`; требует хотя бы одного получателя); при success — сообщение «Черновик сохранён» / «Рассылка отправлена» и обновление списка/переход; при ошибке Битрикса (`502`) — сообщение с текстом ошибки. При редактировании подставляются сохранённые получатели; валидация пустого заголовка — «Укажите заголовок».
- `MailingDetailPage` (`/mailings/:id`): заголовок (название + заголовок), `StatusBadge`/статус, действия «Редактировать» и «Удалить» (с подтверждением; только для черновика, иначе кнопок нет; кнопки «Обновить» нет); метаданные (автор, создана, завершена); блок статистики с ошибками убран; блоки по порядку: **«Получатели (N)»** сразу под метаданными — карточки с аватаром-буквой, именем, e-mail ссылкой, статусом-тегом, датой отправки и текстом ошибки (если есть), сводка «Отправлено X из Y»; **«Текст письма»** — iframe (`sandbox="allow-same-origin"`) с HTML из `GET /mailings/{id}/preview` (полный корпоративный шаблон с шапкой, заголовком, текстом, вложениями и подвалом, высота по содержимому; при ошибке — предупреждение и санитизированный fallback); «Вложения» (если есть: имя файла и размер в КБ); «Логи» — только для `superadmin` (`auth.isSuperadmin`). После редактирования состояние страницы и превью обновляется; удаление ведёт на `/mailings`.
- Отправка идёт через backend в Битрикс24 (`crm.activity.add`) по каждому получателю отдельно: статус `completed` отображается как «Отправлено», `failed` — «Ошибка»; частичная ошибка приходит как `completed` с `error_count > 0` и `error_message` (показывается в `a-alert` карточки), полная ошибка возвращается API как `502` и показывается уведомлением, а рассылка сохраняется со статусом `failed` (у черновика — остаётся `draft`).

### 3.11. NotFoundPage

- `a-result status="404"`, кнопка возврата на `/tasks`.

### 3.12. Лоадеры

- `PageLoader` (`shared/ui`), `TableSkeleton`, `ContentSkeleton`, AntD `Skeleton`/`Spin`/`Progress`.
- Скелетоны повторяют структуру контента; при обновлении — аккуратный Spin-оверлей; анимации учитывают `prefers-reduced-motion`, цвета — из темы.

### 3.13. MonitoringPage (`/monitoring`, только `superadmin`)

- Пункт меню «Мониторинг» расположен в самом низу меню и добавляется только при `auth.isSuperadmin`; маршрут имеет `meta.superadminOnly`, обычного `admin` guard перенаправляет на `/tasks`.
- `PageHeader` («Супер админ» / «Мониторинг»), кнопка «Обновить» с loading; **автообновления нет** — `useQuery` без `refetchInterval`.
- Секции по `GET /monitoring/overview`:
  - **Состояние системы**: карточки проверок API, PostgreSQL, Redis, ARQ worker (статус/детали) + «Очередь ARQ» (`queue_size`), общий статус «Система в норме» / «Есть проблемы», время генерации;
  - **Статистика** за 24 часа и 7 дней: успешные/с ошибкой/отменённые/активные запуски, страницы, найдено, ошибки парсинга, среднее время;
  - **Активные задачи**: таблица `queued`/`running` (ID, тип, статус, создана, длительность, прогресс, последний лог) с меткой `stale` «Нет активности» (>15 мин без лога) и переходом в карточку задачи по клику;
  - **Последние ошибки и предупреждения** из логов: уровень, сообщение, время, ссылка на задачу;
  - **Объёмы данных**: товары, компании (всего/+24ч/+7д), рассылки (всего/черновики/отправлено/с ошибками);
  - **Источники**: включено из всего, список включённых источников без новых товаров за 7 дней (название, ключ, всего товаров, последний товар).
- Состояния: `ContentSkeleton` при первой загрузке, `ErrorState` с повтором, `EmptyState` для пустых активных задач/ошибок/источников; адаптивная сетка (2 колонки → 1 на ≤1080px).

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
    MailingsPage/MailingsPage.vue
    MailingDetailPage/MailingDetailPage.vue
    ProductsPage/ProductsPage.vue
    SourcesPage/SourcesPage.vue
    SearchSettingsPage/SearchSettingsPage.vue
    MonitoringPage/MonitoringPage.vue
    NotFoundPage/NotFoundPage.vue
  widgets/
    TasksTable/TasksTable.vue         # таблица задач + пагинация
    TaskProgress/TaskProgress.vue     # прогресс/этап/метрики задачи
    LogConsole/LogConsole.vue         # live-логи (вкладка «Логи» в карточке задачи для superadmin)
    CompaniesExplorer/CompaniesExplorer.vue # компании + фильтры + drawer + контакты/источник
    MailingFormModal/MailingFormModal.vue # модалка создания/редактирования рассылки (TipTap + изображения, получатели из контактов, вложения)
    ContactsExplorer/ContactsExplorer.vue # контакты задачи: счётчики, фильтры, таблица, экспорт
    IndustriesTree/IndustriesTree.vue # дерево сфер + поиск + модалка + удаление
    IndustriesTree/IndustryTreeItem.vue # рекурсивный узел дерева сфер (действия, счётчик)
    IndustryFormModal/IndustryFormModal.vue # модалка создания/редактирования сферы
    ProductsExplorer/ProductsExplorer.vue  # фильтры+таблица+URL sync+3-состояния сортировки+экспорт+drawer (+industryId)
    ProductDrawer/ProductDrawer.vue   # карточка товара + выбор сфер
    SourcesTable/SourcesTable.vue     # источники + drawer + удаление
    SourceFormModal/SourceFormModal.vue # модалка добавления/редактирования источника
    SearchSettingsEditor/SearchSettingsEditor.vue # редактор словаря (фразы/материал/продукция/boost; collapseWeights для модалки запуска)
    SearchPreview/SearchPreview.vue   # предпросмотр совпадений по примеру текста (только SearchSettingsPage)
  features/
    auth/authStore.ts         # login/refresh/logout, user+role, token в sessionStorage, isSuperadmin
    theme/themeStore.ts, ThemeToggle.vue
    task-monitor/useTaskMonitor.ts    # WebSocket-подписка, snapshot, события, логи, инвалидация
  entities/
    run/                      # model (статусы/триггеры, model.spec.ts), ui/StatusBadge.vue
    product/                  # model (тон скоринга, имя товара), ui/ScoreBadge.vue (в UI не используется)
    source/                   # model (режим источника, наличие авторизации)
  shared/
    api/
      client.ts               # axios instance (withCredentials), Bearer, refresh-retry, ApiError, pf:unauthorized
      auth.ts, runs.ts, items.ts, contacts.ts, sources.ts, companies.ts, industries.ts,
      mailings.ts, monitoring.ts, exports.ts, searchSettings.ts, types.ts, index.ts
    ws/
      protocol.ts             # типы WS-сообщений backend
      runSocket.ts            # NativeRunSocket: reconnect/backoff, 4401/4404
      index.ts                # createRunSocket -> NativeRunSocket
    ui/                       # PageHeader, ErrorState, EmptyState,
                              # PageLoader, TableSkeleton, ContentSkeleton
    lib/                      # format.ts, format.spec.ts, download.ts,
                              # contacts.ts (подписи/цвета источников контактов) + spec,
                              # sourceForm.ts, sourceForm.spec.ts,
                              # searchConfig.ts (normalize/clone/hasRules),
                              # industries.ts (flatten/find/path/parseKeywords) + spec
    config/env.ts             # VITE_API_URL (по умолчанию localhost:8000), VITE_WS_URL
  App.vue                     # ConfigProvider (ru_RU, тема)
  main.ts                     # Pinia, Router, Antd, VueQueryPlugin, очистка pf_remembered_login, pf:unauthorized
  env.d.ts
```

---

## 5. Интеграция с backend

Базовый URL API: `http://localhost:8000/api/v1` (`VITE_API_URL`, по умолчанию в `env.ts` и `.env.example`), WebSocket: `ws://127.0.0.1:8000` (`VITE_WS_URL`).
CORS backend разрешает `http://localhost:5173` с credentials; Vite dev-сервер запускается на `localhost:5173` (без прокси). Использование `localhost` для API делает frontend и backend same-site, чтобы браузер отправлял HttpOnly refresh-cookie (`SameSite=Lax`); axios создаётся с `withCredentials: true`.

### Авторизация

- `POST /auth/login` `{username, password, remember?}` → `{access_token, token_type}`; при `remember=true` backend ставит HttpOnly refresh-cookie `pf_refresh_token` (30 дней), при `false` — удаляет. `GET /auth/me` возвращает `{id, username, role}`; `User.role` — `admin` (пользователь) / `superadmin` (разработчик-администратор), в `authStore` есть `isSuperadmin`.
- Access-token хранится в `sessionStorage` (`pf_token`) + Pinia; request interceptor добавляет `Authorization: Bearer`. Пароль в `localStorage` не хранится; в `localStorage` пишется только флаг `pf_remember_session=1` при `remember=true`, старый ключ `pf_remembered_login` удаляется в `main.ts` при запуске.
- Router guard: защищённые маршруты при отсутствии access-token пытаются восстановить сессию (`auth.restoreSession()`): если есть флаг `pf_remember_session`, вызывается `POST /auth/refresh` (с refresh-cookie), сохраняется новый access-token и загружается `/auth/me`; иначе — редирект на `/login?redirect=...`. На `/login` при отсутствии токена также пробуется восстановление; при успехе — редирект на `/tasks`. Для маршрута с `meta.superadminOnly` (`/monitoring`) после `ensureUser` проверяется `auth.isSuperadmin`, иначе редирект на `/tasks`.
- Response interceptor: ошибки → `ApiError(status, detail, payload)`. При 401 вне `/auth/login`, `/auth/refresh`, `/auth/logout` выполняется один refresh (`POST /auth/refresh`, single-flight promise для параллельных запросов), новый access-token пишется в `sessionStorage`, исходный запрос повторяется один раз (`_retry`); при неудаче токен удаляется и шлётся `window` событие `pf:unauthorized` → logout + редирект на `/login`. При 401 на самом `/auth/refresh` событие не шлётся — ошибку обрабатывает вызывающий код (`restoreSession` очищает флаг и токен).
- `auth.logout()` синхронно очищает токен, пользователя и флаг `pf_remember_session`, затем вызывает `POST /auth/logout` (ошибки запроса игнорируются).
- WebSocket 4401 по-прежнему шлёт `pf:unauthorized` (logout и переход на `/login`).

### Задачи и запуск

- `POST /runs` с `{kind: "full", search_config: {...}}` (кнопка «Запустить» → модалка «Запуск сбора»: обход всех включённых источников + поиск компаний по всем провайдерам со снимком словаря); `GET /runs?limit=20&offset=`; `GET /runs/{id}`; `POST /runs/{id}/cancel`; `GET /runs/{id}/logs?limit=200`; `GET /runs/{id}/items`.
- Запуск/отмена — через REST; live-состояние — через WebSocket.
- `GET /runs/{id}/logs` вызывается только в карточке задачи для `superadmin` (`logsQuery` c `enabled: isSuperadmin`); для `admin` запрос логов не отправляется, вкладка не рендерится.

### Товары и экспорт

- `GET /items?run_id=&source_id=&q=&industry_id=&sort_by=&sort_order=&limit=50&offset=`; `GET /runs/{id}/items?...` (в т.ч. `industry_id`, `sort_by`, `sort_order`). `sort_by`: `name`, `article`, `contacts`, `source`, `keywords`, `industries`, `created_at`, `id`; `sort_order`: `asc`/`desc`; при `none` параметры сортировки не передаются — backend отдаёт порядок по умолчанию (`id desc`).
- `GET /items/export?run_id=&source_id=&q=&industry_id=&sort_by=&sort_order=&format=csv|xlsx` — экспорт по текущим фильтрам и сортировке (включая сферу и её подкатегории).
- `GET /runs/{id}/export?format=csv|xlsx` — экспорт задачи.
- Blob-скачивание: `responseType: 'blob'`, имя файла из `Content-Disposition` (`filename*=UTF-8''...` с кириллическим именем и датой), fallback — `Товары_ДД_ММ_ГГГГ`, `Контакты_ДД_ММ_ГГГГ`, `Рассылки_ДД_ММ_ГГГГ`, `Задача_{id}_ДД_ММ_ГГГГ` (`shared/lib/download.ts`: `datedFilename`), object URL + клик.

### Сферы (отрасли)

- `GET /industries` — дерево сфер: `{id, parent_id, name, description, keywords, items_count, children, created_at, updated_at}`; сортировка по названию.
- `GET /industries/{id}` — узел с поддеревом; `POST /industries` — `{name, parent_id?, description?, keywords?}`; `PUT /industries/{id}` — те же поля; `DELETE /industries/{id}` — только лист, иначе `409`.
- `PUT /items/{id}/industries` — `{industry_ids: int[]}`: ручная замена сфер товара (`[]` очищает); `ItemResponse.industries` — список `{id, name}`.
- Ошибки `404`/`409`/`422` показываются через `getErrorMessage`.

### Компании

- `GET /companies?run_id&q&region&has_website&limit&offset`, `GET /companies/{id}`, `POST /companies/{id}/enrich`, `POST /companies/{id}/source`.
- Провайдеры `company_search`: `checko`, `productcenter`, `proizvoditel_rf`, `google` (Google требует ключевые слова и `GOOGLE_API_KEY`/`GOOGLE_CSE_CX` на backend). Отдельной UI-модалки поиска компаний больше нет; полный сбор (`POST /runs` с `{kind: "full"}`) запрашивает всех четырёх провайдеров, без ключей Checko/Google backend пропускает их с предупреждением в логе.

### Настройки поиска

- `GET /search-settings` — активный словарь (`config`, `version`, `comment`, `created_by`, `created_at`, `is_active`).
- `PUT /search-settings` — `{config, comment?}` → новая активная версия (валидация Pydantic; должны быть заданы фразы, либо материал+продукция, либо legacy terms).
- `GET /search-settings/history?limit&offset` → `{items, total}`.
- `POST /search-settings/{version}/restore` — создать новую версию из указанной.
- `POST /search-settings/preview` — `{name, description, characteristics, config?}` → `{keywords, score, matched}` (если `config` не передан — активный словарь).
- `POST /runs` принимает опциональный `search_config` — снимок словаря только для этого запуска; backend сохраняет его в `params` и воркер использует именно снимок.

### Контакты

- `GET /contacts?run_id&company_id&q&source_type&email_only&industry_id&limit&offset` — список контактов (`{items, total, limit, offset}`, элементы `ContactResponse`: `id`, `run_id`, `company_id`, `company_name`, `email`, `phone`, `source_type`, `source_url`, `context_name`, `industries: [{id, name}]`, `created_at`); `GET /contacts/export?format=csv|xlsx` с теми же фильтрами (включая `industry_id`) — файл `Контакты_ДД_ММ_ГГГГ.csv`/`Контакты_ДД_ММ_ГГГГ.xlsx`.
- `shared/api/contacts.ts`: `fetchContacts`; `shared/api/exports.ts`: `downloadContactsExport(filters, format)`; подписи источников — `shared/lib/contacts.ts` (`CONTACT_SOURCE_OPTIONS`: `product` «Товар», `company_site` «Сайт компании», `checko` «Checko», `catalog` «Каталог»; `contactSourceLabel`, `contactSourceColor`); сферы контактов в фильтре/таблице — через `fetchIndustries` и `flattenIndustryOptions`.

### Рассылки

- `GET /mailings/recipients` — захардкоженный получатель `klavrenuk@yandex.ru` (в текущей форме не запрашивается); `GET /mailings?q&status&content&created_by&date_from&date_to&sort_by&sort_order&limit&offset` — список с фильтрами/сортировкой/пагинацией (параметр `content` API поддерживает, UI его не использует); `GET /mailings/{id}` — карточка с `recipients`, `items`, `companies`, `attachments`, `logs`; `GET /mailings/{id}/preview` — `{html}` для iframe-превью письма в корпоративном шаблоне; `GET /mailings/export?q&status&date_from&date_to&sort_by&sort_order&format=xlsx` — XLSX-экспорт рассылок по текущим фильтрам/сортировке, файл `Рассылки_ДД_ММ_ГГГГ.xlsx`.
- `POST /mailings` `{title, subject, body?, contact_ids, emails, attachment_ids, item_ids, company_ids, action: 'draft'|'send'}` → 201; для `send` нужен хотя бы один получатель (`contact_ids` или `emails`), иначе 422; `body` — HTML из редактора TipTap (или `null`), в письмо backend оборачивает его в корпоративный HTML-шаблон; backend отправляет письмо через Битрикс24 каждому получателю с вложениями (`FILES`); полная ошибка отправки → `502` (у черновика при `PUT` статус остаётся `draft`), частичная — `completed` с `error_count > 0`. `PUT /mailings/{id}` — редактирование только черновика (иначе 409); `DELETE /mailings/{id}` — удаление только черновика (иначе 409).
- `POST /mailings/attachments` `{filename, content_type?, data_base64}` → 201 `MailingAttachmentInfo` (`id`, `filename`, `content_type`, `size`, `created_at`); содержимое в ответе не возвращается; лимит 10 МБ, некорректный base64 → 422. `DELETE /mailings/attachments/{id}` → 204 (только непривязанное вложение; 404/409). В `MailingDetailResponse` — `attachments: MailingAttachmentInfo[]` и `attachments_count` в `MailingResponse`.
- `POST /mailings/images` `{filename, content_type?, data_base64}` → 201 `MailingImageInfo` (`id`, `url`): PNG/JPG/GIF/WEBP до 5 МБ, формат проверяется backend по сигнатуре, `url` — абсолютный публичный адрес (`PUBLIC_BASE_URL` + `/api/v1/mailings/images/{token}` либо origin запроса). Backend отдаёт изображение публичным `GET /mailings/images/{token}` без авторизации. Для отображения картинки в письме у получателя ссылка должна быть публичной; локальный `localhost` в письме не открывается.
- Снимки товаров/компаний (`item_ids`/`company_ids`) API поддерживает, но форма их больше не отправляет; при редактировании старого черновика сохранённые id передаются обратно без затирания. Реальная отправка через Битрикс24 (статус `completed` отображается как «Отправлено», `failed` — «Ошибка»).
- `shared/api/exports.ts`: `downloadRunExport`, `downloadContactsExport`, `downloadProductsExport`, `downloadMailingsExport` (Blob + имя из `Content-Disposition`; fallback-имена с датой через `datedFilename`). `shared/api/mailings.ts`: `fetchBitrixRecipients` (экспорт сохранён, в `MailingFormModal` не используется), `fetchMailings`, `fetchMailing`, `fetchMailingPreview`, `createMailing`, `updateMailing`, `deleteMailing`, `uploadMailingAttachment`, `deleteMailingAttachment`, `uploadMailingImage`; загрузка вложений и изображений принимает необязательный `onProgress(percent)` (axios `onUploadProgress`).

### Мониторинг

- `GET /monitoring/overview` (JWT) → `{generated_at, system, active_tasks, stats_24h, stats_7d, recent_errors, volumes, sources}`; `shared/api/monitoring.ts`: `fetchMonitoringOverview`.
- Страница `/monitoring` и пункт меню «Мониторинг» доступны только `isSuperadmin`; запрос выполняется без автообновления, обновление — кнопкой «Обновить».
- `system`: `status` (`ok`/`degraded`), `checks` (`api`, `database`, `redis`, `worker`; у ошибок/worker есть `detail`), `queue_size`; `active_tasks` — до 50 `queued`/`running` с `last_log_at` и `stale`, тип задачи отображается как «Обход» / «Компании» / «Полный сбор»; `recent_errors` — последние `warning`/`error` из `run_logs`; `volumes` — товары/компании/рассылки; `sources` — всего/включено и `without_items_7d`.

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
- **Размер кнопок:** кнопки «Обновить» и «Отмена» (а также парные основные действия в шапках страниц и футерах модалок — «Запустить»/«Запуск», «Добавить сферу», «Добавить источник», «Экспорт XLSX», «Создать рассылку», «Сохранить»/«Добавить», «Сохранить черновик», «Отправить», «Редактировать», «Удалить», «Отменить», CSV/XLSX в контактах) используют `size="large"` — тот же размер (40px), что и кнопка «Запустить» на `/tasks`; в popconfirm с «Отмена» кнопки также `size: 'large'`.
- Адаптивность: сайдбар превращается в off-canvas < 900px (кнопка-меню, оверлей); таблицы имеют горизонтальный скролл; тулбары/карточки переносятся; на странице «Сферы» колонки дерева/товаров складываются в одну при ширине ≤960px; все Drawer'ы используют адаптивную ширину `min(<desktop>, 100vw)` (`ProductDrawer` 580, `CompaniesExplorer` 620, `SourcesTable` 600, история настроек 620) и на мобильных занимают всю ширину экрана; модалки AntD сжимаются по viewport.

---

## 7. TS и качество

- `strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `vue-tsc --noEmit`.
- `no-explicit-any: error`; `unknown` + сужение; `import type`; без `@ts-ignore`; ESM-only.
- `async/await`; ошибки типизируются через `ApiError`/`getErrorMessage`; promise-ошибки обрабатываются в mutation/query.
- **Объявление функций:** во фронтенде функции объявляются через `const name = (...) => { ... }` (включая `async` и `export const`), а не через `function name(...) {}`.
- Автотесты Vitest (jsdom) — **57 тестов в 15 файлах**:
  - **unit** (`shared/lib/*.spec.ts`, `entities/run/model.spec.ts`, `shared/lib/mailings.spec.ts`): форматирование дат/длительности/скоринга, `filenameFromDisposition` и `datedFilename` (дата в имени экспорта), нормализация/валидация/клонирование словаря, разбор строк и JSON формы источника, подписи статусов/триггеров задач, подписи статусов рассылок, подписи/цвета источников контактов (`contacts.ts`); хелперы сфер (`flattenIndustryOptions` с исключением поддерева, `findIndustry`, `findIndustryPath`, `parseKeywords`); санитайзер HTML предпросмотра письма (`sanitizeEmailHtml` — сохранение форматирования/картинок, удаление скриптов/обработчиков/`javascript:`-ссылок, plain-text в абзацы);
  - **компонентные** (`*.spec.ts` рядом с Vue-компонентами, `@vue/test-utils`): `LoginPage` (валидация и вызов входа с `remember`), `TasksTable` (клик по строке/ячейке эмитит `open`), `SourceFormModal` (валидация, парсинг полей, payload для `POST/PUT`), `SourcesTable` (создание/редактирование/удаление через модалку и Drawer, ошибки), `CompaniesExplorer` (загрузка списка, enrich контактов, создание источника), `SearchSettingsPage` (сохранение версии, история, просмотр JSON, восстановление), `IndustriesTree` (дерево сфер: отображение/выбор, автораскрытие родителей выбранной сферы из URL, сброс несуществующего `industry_id`, создание корня с keywords, создание подкатегории, редактирование, удаление, ошибки 409). API-модули и AntD-компоненты в компонентных тестах мокаются/стабаются; проверяется поведение компонента без браузера. Компонентные тесты `IndustriesPage`/`ProductDrawer`/`ProductsExplorer`/`TasksPage`/`MonitoringPage`/`MailingsPage`/`MailingFormModal`/`ContactsExplorer` отсутствуют; их поведение проверялось вручную в браузере/Playwright.
- ESLint flat config + Prettier (`singleQuote`, `semi`, `trailingComma: all`, `printWidth: 100`).
- Проверки: `npm test` (Vitest, все unit + компонентные), `npm run typecheck`, `npm run lint`, `npm run build` — команды качества; линтеры, тесты и сборка запускаются только по явной просьбе пользователя.
- E2E-тесты (Playwright) и CI пока не подключены; всё проверяется локально.

---

## 8. Конфигурация и запуск

`.env.example`:
```
VITE_API_URL=http://localhost:8000/api/v1
VITE_WS_URL=ws://127.0.0.1:8000
```

- Vite dev: `npm run dev` → `http://localhost:5173`. В `vite.config.ts` включён `server.watch.usePolling` (`interval: 800`), т.к. проект на сетевом диске `U:` и нативный watcher Chokidar не работает (`file watcher error: UNKNOWN`).
- Для работы нужен запущенный backend (`uvicorn` :8000 + ARQ worker + PostgreSQL :5433 + Redis :6379) и выполненный `alembic upgrade head` (актуально — `0014_mailing_images`). После изменений backend/worker без `--reload` их нужно перезапускать. Для отображения загруженных картинок в письмах у получателей на backend должен быть задан публичный `PUBLIC_BASE_URL` (иначе ссылки указывают на локальный хост и не открываются извне).
- Для refresh-cookie в локальной среде API запрашивается по `http://localhost:8000/api/v1` (same-site с `http://localhost:5173`), backend должен разрешать CORS с credentials; в продакшене при cross-site нужны `REFRESH_COOKIE_SAMESITE=none` и `REFRESH_COOKIE_SECURE=true` на backend.
- Скрипты: `dev`, `build`, `preview`, `typecheck`, `lint`, `format`, `test`, `test:watch`, `api:types` (генерация типов из OpenAPI backend при необходимости).

---

## 9. Git и организация

- Ветка разработки: `feature/frontend-mvp`; ветка `dev` создана от начального коммита. Push выполняется только по явной команде пользователя.
- Автор: `kavrenuk <klavrenuk@yandex.ru>` (локальный конфиг репозитория).
- Коммиты — локально; **push — только по явной команде пользователя**.
- `.gitignore`: `node_modules`, `dist`, `.env*` (кроме `.env.example`), кэши, покрытие, IDE/OS, логи.
- `SPEC.md` обновляется по явной команде пользователя.

---

## 10. Ограничения и дальнейшие шаги

- Поиск переориентирован на алюминиевую тематику СТД (приоритетные фразы «алюминиевая лента», «алюминиевая лента АД31» и др.); словарь редактируется в разделе «Настройки поиска» (глобально, с историей версий) или задаётся индивидуально при запуске (модалка «Запуск сбора» по кнопке «Запустить»). Стартовый `config/sources.yaml` содержит Метапром, КУМЗ, РУСАЛ, Металлсервис (mc.ru), РЕАЛИТ и Алюмет; источники управляются через страницу «Источники» (CRUD). Старые СИБУР, Neftegaz.RU и ChemPort.Ru отключены; для точного извлечения товаров нужны селекторы под конкретные сайты.
- Товар vs новость: HTML-фолбэк может сохранять новостные страницы как «товар»; нужны селекторы/адаптеры и правила классификации.
- Сферы: привязка компаний к сферам и фильтр `/companies` по сфере не реализованы (есть только связь товаров `item_industries`, ручная привязка в карточке товара и фильтр товаров/экспорта по `industry_id`); автоклассификация и пересчёт существующих товаров выполняются на backend.
- Google-провайдер в полном сборе запрашивается вместе с остальными и требует `GOOGLE_API_KEY`/`GOOGLE_CSE_CX` в `parser-backend/.env`; если ключей нет, backend пропускает его с предупреждением (как и Checko без `CHECKO_API_KEY`). Отдельной модалки «Найти компании» в UI больше нет. Поиск через Яндекс не реализован.
- Вложения рассылки: лимит 10 файлов по 10 МБ; при редактировании черновика сохранённые вложения подставляются из `mailing.attachments`, новые файлы загружаются в base64 перед сохранением (размеры проверяются до загрузки); при ошибке сохранения/отправки только что загруженные вложения удаляются через `DELETE /mailings/attachments/{id}`, а backend дополнительно чистит непривязанные вложения старше 1 суток при загрузке новых.
- Изображения в редакторе: кнопка «Изображение» позволяет вставить публичный URL или загрузить файл PNG/JPG/GIF/WEBP до 5 МБ (`POST /mailings/images`, затем `<img>` с полученным URL); backend отдаёт изображения публичным `GET /mailings/images/{token}`. Для отображения в письме у получателя ссылка должна быть публичной (`PUBLIC_BASE_URL` на проде или внешний хостинг); в локальной среде `localhost`-ссылки в письмах не загружаются.
- Не реализованы: RAG-карточки, полная интеграция с Битрикс24 (генерация презентаций, статусы доставки, маркетинговые кампании), отдельный раздел «Контакты» и блок контактов в карточке компании (контакты пока только в карточке задачи; API `/contacts` уже есть), планировщик, управление пользователями/расширенная модель ролей (есть только `admin` и `superadmin`), CI/e2e. Отправка рассылки через Битрикс24 реализована: получатели — найденные контакты и/или `klavrenuk@yandex.ru` (по умолчанию отмечен), вложения передаются в `FILES`, фактический ящик отправки определяет портал Битрикс24.
- Скоринг остаётся в ответах backend и экспорте, но в UI не отображается (скрыт из таблиц товаров, карточки товара и предпросмотра поиска).
- Логи в карточке задачи и страница «Мониторинг» скрыты для обычного `admin` только в UI; backend API логов/WebSocket и `/monitoring/overview` не проверяют роль, поэтому при прямом запросе с токеном `admin` данные доступны. Для полной защиты нужна проверка роли на backend.
- Refresh-токен хранится в HttpOnly-cookie и не читается JS; access-token остаётся в `sessionStorage` вкладки, поэтому при закрытии вкладки без галочки «Сохранить вход» требуется повторный вход. В локальной среде cookie работает с `Secure=false` (HTTP); для продакшена нужен HTTPS и `REFRESH_COOKIE_SECURE=true`.
