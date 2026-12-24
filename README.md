# Parser Frontend

Админ-панель веб-парсера по сайтам нефтехимической отрасли России. SPA на Vue 3 + Vite + TypeScript (strict).

Работает с реальным backend `parser-backend` по REST API и WebSocket. Для локальной разработки нужен запущенный backend на `http://127.0.0.1:8000` (PostgreSQL, Redis, ARQ worker).

## Требования

- Node.js 26 LTS (проверено на 26.12.1), npm 11+
- `parser-backend` на `http://127.0.0.1:8000` (uvicorn + ARQ worker + PostgreSQL + Redis)

## Запуск

```bash
npm install
npm run dev
```

Приложение: <http://localhost:5173>

**Доступ администратора по умолчанию:** логин `admin`, пароль `admin` (из `.env` backend).

## Скрипты

```bash
npm run dev         # dev-сервер Vite (http://localhost:5173)
npm run build       # проверка типов + production-сборка
npm run preview     # предпросмотр production-сборки
npm run typecheck   # vue-tsc --noEmit
npm run lint        # ESLint
npm run format      # Prettier
npm test            # Vitest
npm run api:types   # генерация типов из OpenAPI backend
```

## Переменные окружения

Скопируйте `.env.example` в `.env` при необходимости:

```
VITE_API_URL=http://127.0.0.1:8000/api/v1
VITE_WS_URL=ws://127.0.0.1:8000
```

Frontend ходит на API напрямую (без Vite-прокси). Dev-origin `http://localhost:5173` уже разрешён в `CORS_ORIGINS` backend. Для другого адреса добавьте его в `CORS_ORIGINS` backend.

## Структура

Архитектура — FSD-слои `app → pages → widgets → features → shared`.

```
src/
  app/        # роутер, layout, стили, точка входа
  pages/      # LoginPage, TasksPage, TaskDetailPage, ProductsPage, SourcesPage, NotFoundPage
  widgets/    # TasksTable, TaskProgress, LogConsole, ProductsExplorer, ProductDrawer, SourcesTable
  features/   # auth, theme, task-monitor
  shared/     # api (axios), ws, ui, lib, config
```

## Страницы

- `/login` — вход администратора (JWT, токен в `sessionStorage`)
- `/tasks` — список задач парсинга и запуск парсера (обход всех включённых источников)
- `/tasks/:id` — карточка задачи: прогресс, live-логи по WebSocket, отмена, товары задачи, экспорт CSV/XLSX
- `/products` — результаты парсинга: фильтры (синхронизируются с URL), поиск, пагинация, drawer товара, экспорт CSV/XLSX
- `/sources` — источники и их параметры (read-only)

Тема — светлая/тёмная, переключатель в шапке и на странице входа. Подробности — в `SPEC.md`.
