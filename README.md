# Placeholder Blog

Тестовое задание: блог на **Next.js 16.5 (App Router, TypeScript)** с данными из [JSONPlaceholder](https://jsonplaceholder.typicode.com/).

| URL                    | Что там                                                    |
| ---------------------- | ---------------------------------------------------------- |
| `/`                    | 12 постов со сниппетами, кнопка **Show More** (+12)        |
| `/post-{id}`           | Полный текст поста, кнопка перехода к комментариям         |
| `/post-{id}-comments`  | Комментарии + форма; новый комментарий сразу появляется    |

Используемые эндпоинты: `GET /posts`, `GET /posts/{id}`, `GET /posts/{id}/comments`, `POST /posts/{id}/comments`.
Сверх ТЗ: `GET /users`, `GET /users/{id}`, `GET /posts?userId={id}` — для авторов.

## Запуск

```bash
# Docker
docker build -t placeholder-blog .
docker run --rm -p 3000:3000 placeholder-blog
# или
docker compose up --build

# Локально (Node.js 24.15+)
npm ci
npm run dev                # http://localhost:3000
npm run build && npm run start:standalone   # продакшен-сборка, как в Docker
```

## Тесты и CI

```bash
npm run lint
npm run typecheck          # next typegen + tsc
npm test                   # юнит-тесты (Vitest)
npm run build && npm run test:e2e   # e2e (Playwright) против продакшен-сборки
```

- **Vitest** ([`*.test.ts`](src)) — разбор и построение URL, логика Proxy (через
  `next/experimental/testing/server`: matcher, rewrite, 404, 308, защита от цикла), Server Action
  (валидация, ошибки API, уникальные ключи), localStorage-хранилище (персистентность, битые данные,
  лимит, синхронизация вкладок), скрипт темы (совпадает с логикой выбора, не падает без localStorage).
- **Playwright** ([`e2e/`](e2e)) — коды ответов всех маршрутов, canonical и sitemap, Show More,
  навигация лента → пост → комментарии → «Назад», отправка комментария, сохранение после перезагрузки,
  удаление, синхронизация между вкладками, тема без вспышки, авторы, skip-link, автоподгрузка ленты.
  Два проекта: десктоп и мобильный. Локаторы `getByRole`,
  потому что Cache Components держат прошлые страницы в DOM скрытыми (`<Activity>`).
  Чтобы использовать установленный браузер вместо скачанного: `E2E_BROWSER_CHANNEL=msedge`.
- **GitHub Actions** ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) — три параллельных job:
  lint + typecheck + unit; build + e2e (отчёт Playwright — артефактом); сборка Docker-образа и
  smoke-тест контейнера (`/post-1` → 200, `/post-101` → 404, `/posts/1` → 308).

Переменные окружения (необязательные):

- `API_URL` — базовый адрес API (по умолчанию `https://jsonplaceholder.typicode.com`);
- `SITE_URL` — публичный адрес сайта для `sitemap.xml` и canonical (в Docker: `--build-arg SITE_URL=https://example.com`).

## Нестандартный роутинг

Динамический сегмент App Router занимает сегмент **целиком**: `app/post-[id]/page.tsx` — это статический
сегмент с буквальным именем `post-[id]`, а не параметр. Поэтому:

1. Страницы лежат по внутренним путям `app/posts/[id]/page.tsx` и `app/posts/[id]/comments/page.tsx`.
2. [`src/proxy.ts`](src/proxy.ts) (Proxy — бывший Middleware в Next.js 16) разбирает `/post-{id}` и
   `/post-{id}-comments` регуляркой и делает **rewrite** на внутренний путь — URL в браузере не меняется.
3. Все ссылки строятся одной функцией ([`src/lib/routes.ts`](src/lib/routes.ts)), формат URL описан в одном месте.

Почему Proxy, а не `rewrites` в `next.config`:

- **Честный 404.** С Cache Components ответ начинает стримиться со статусом 200 до того, как страница вызовет
  `notFound()`. Поэтому существование поста проверяется в Proxy *до* рендера: `/post-999` → **404**,
  а не «мягкий 404» с кодом 200. Список id кэшируется в памяти процесса (TTL 1 час), так что проверка
  не ходит в API на каждый запрос; если API недоступен — проверка пропускается (fail-open).
- **Один канонический адрес.** Прямой заход на внутренний `/posts/42` → `308` на `/post-42`
  (плюс `<link rel="canonical">`). Через `redirects` в `next.config` это зацикливается: Next.js повторно
  прогоняет переписанный путь через роутинг. Proxy тоже вызывается повторно, поэтому свой rewrite он
  помечает заголовком и пропускает.

| Запрос               | Ответ                      |
| -------------------- | -------------------------- |
| `/post-1`            | 200                        |
| `/post-1-comments`   | 200                        |
| `/post-101`          | 404 (поста нет в API)      |
| `/post-abc`, `/post-0`, `/post-5-comment` | 404   |
| `/posts/5`           | 308 → `/post-5`            |
| `/posts/5/comments`  | 308 → `/post-5-comments`   |

## Что сделано сверх ТЗ

- **Cache Components / PPR.** Данные кэшируются директивой `'use cache'` + `cacheLife`/`cacheTag`.
  Все 100 постов и 100 страниц комментариев пререндерятся при сборке (`generateStaticParams`),
  у главной статический shell + стриминг ленты внутри `<Suspense>` со скелетоном.
- **Show More через URL** (`/?page=N`). Это обычная ссылка: состояние переживает перезагрузку,
  ей можно поделиться, кнопка «Назад» с поста возвращает на ту же длину ленты. Каждая страница ленты
  кэшируется отдельно — подгружаются только новые 12 постов. Индикатор загрузки — `useLinkStatus`.
- **Форма комментария на Server Action** + `useActionState` + `useOptimistic`: комментарий появляется
  мгновенно, серверная валидация с ошибками по полям, введённое не теряется при ошибке.
  JSONPlaceholder не сохраняет данные (и всегда возвращает `id: 501`), поэтому новые комментарии
  сохраняются в **localStorage** ([`src/lib/local-comments.ts`](src/lib/local-comments.ts)):
  переживают перезагрузку, синхронизируются между вкладками (событие `storage`), их можно удалить.
  Хранилище подключено через `useSyncExternalStore` — без ошибок гидрации и без `useEffect`;
  данные из хранилища валидируются, битые записи отбрасываются.
- SEO: `generateMetadata`, canonical, `sitemap.xml` и `robots.txt` с публичными URL.
- **Переключатель темы** light / dark / system без вспышки при загрузке: inline-скрипт в `<head>`
  ([`src/lib/theme.ts`](src/lib/theme.ts)) выставляет `data-theme` на `<html>` до первой отрисовки.
  Активная кнопка подсвечивается CSS по атрибуту, поэтому нет расхождений при гидрации. Режим
  system следит за сменой темы ОС, выбор синхронизируется между вкладками, смена — плавным
  кроссфейдом через View Transitions API. Без JS работает системная тема через медиазапрос.
- **Авторы**: имя автора в ленте и на странице поста, страница автора `/authors/{id}` (профиль и все
  его посты). Это обычный динамический маршрут — для контраста с нестандартным; несуществующий автор
  тоже получает честный 404 из Proxy.
- **View Transitions** (React `<ViewTransition>`): заголовок карточки «перетекает» в заголовок поста.
  Чтобы пара сложилась, карточки предзагружают статичную страницу поста целиком (`prefetch`).
- **Бесконечная прокрутка**: после первого нажатия Show More лента дальше подгружается сама при прокрутке
  (`IntersectionObserver` + `router.replace` в `useTransition`). Первую порцию по-прежнему грузит кнопка из ТЗ.
- **Доступность**: ссылка «Skip to content», `aria-pressed`, `aria-live`, `prefers-reduced-motion` отключает анимации.
- `not-found.tsx`, `error.tsx` с повтором, таймауты запросов.
- Docker: multi-stage сборка, `output: "standalone"`, непривилегированный пользователь, `HEALTHCHECK`.

## Структура

```
src/
  proxy.ts                         — нестандартный роутинг, 404, канонические редиректы
  app/
    page.tsx                       — главная (лента)
    posts/[id]/page.tsx            — пост            (публично: /post-{id})
    posts/[id]/comments/page.tsx   — комментарии     (публично: /post-{id}-comments)
    posts/[id]/comments/actions.ts — Server Action отправки комментария
    authors/[id]/page.tsx          — страница автора
    sitemap.ts, robots.ts, not-found.tsx, error.tsx, layout.tsx
  components/                      — лента, карточка, Show More, комментарии, тема, скелетоны
  lib/
    api.ts                         — клиент JSONPlaceholder ('use cache')
    routes.ts                      — построение и разбор URL
    theme.ts                       — тема: скрипт до гидрации и логика выбора
    local-comments.ts              — комментарии пользователя в localStorage
```
