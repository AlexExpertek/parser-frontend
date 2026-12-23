# Parser Frontend

Админ-панель веб-парсера по сайтам нефтехимической отрасли России. SPA на Vue 3 + Vite + TypeScript (strict).

Сейчас проект работает в **демо-режиме на моковых данных**: REST-запросы обслуживает MSW, live-события задач — mock-адаптер WebSocket. Реальный backend (`parser-backend`) подключается позже через `VITE_USE_MOCKS=false`.

## Требования

- Node.js 26 LTS (проверено на 26.12.1), npm 11+
- Для реального backend: `parser-backend` на `http://127.0.0.1:8000` (PostgreSQL/Redis/ARQ worker)

## Запуск

```bash
npm install
npm run dev
```

Приложение: <http://localhost:5173>

**Демо-доступ:** логин `admin`, пароль `admin`.

## Скрипты

```bash
npm run dev         # dev-сервер Vite (http://localhost:5173)
npm run build       # проверка типов + production-сборка
npm run preview     # предпросмотр production-сборки
npm run typecheck   # vue-tsc --noEmit
npm run lint        # ESLint
npm run format      # Prettier
npm test            # Vitest
npm run api:types   # генерация типов из OpenAPI backend (когда backend запущен)
```

## Переменные окружения

Скопируйте `.env.example` в `.env` при необходимости:

```
VITE_API_URL=http://127.0.0.1:8000/api/v1
VITE_WS_URL=ws://127.0.0.1:8000
VITE_USE_MOCKS=true
```

- `VITE_USE_MOCKS=true` — моковые данные (MSW + mock WebSocket), backend не нужен.
- `VITE_USE_MOCKS=false` — запросы идут на реальный backend; для dev-origin `http://localhost:5173` уже разрешён CORS на backend.

## Структура

Архитектура — FSD-слои `app → pages → widgets → features → shared`.

```
src/
  app/        # роутер, layout, стили, точка входа
  pages/      # LoginPage, TasksPage, TaskDetailPage, ProductsPage, SourcesPage, NotFoundPage
  widgets/    # TasksTable, TaskProgress, LogConsole, ProductsExplorer, ProductDrawer, SourcesTable
  features/   # auth, theme, task-monitor
  shared/     # api (axios), ws, mocks (MSW), ui, lib, config
```

## Страницы

- `/login` — вход (мок: `admin` / `admin`)
- `/tasks` — список задач парсинга и запуск парсера (обход всех включённых источников)
- `/tasks/:id` — карточка задачи: прогресс, live-логи, отмена, товары задачи, экспорт CSV/XLSX
- `/products` — результаты парсинга: фильтры (синхронизируются с URL), поиск, пагинация, drawer товара, экспорт CSV/XLSX
- `/sources` — источники и их параметры (read-only)

Подробности — в `SPEC.md`. Тема — светлая/тёмная, переключатель в шапке и на странице входа.
