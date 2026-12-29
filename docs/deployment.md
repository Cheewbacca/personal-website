# Локальна перевірка й публікація сайту

## Локальний запуск

Запустіть із кореня репозиторію за допомогою Python 3.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory site
```

Відкрийте [головну](http://127.0.0.1:8000/) або [українську версію](http://127.0.0.1:8000/ua/). Python показує власні помилки HTTP. Для локального перегляду [дизайну 404](http://127.0.0.1:8000/404.html) відкрийте файл напряму.

## Перевірка перед публікацією

З Node.js 22 або новішим виконайте команду з кореня репозиторію.

```sh
node .github/scripts/check-site.mjs
```

Скрипт перевіряє наявність обох сторінок, 404, robots.txt і sitemap.xml, синтаксис JavaScript, локальні шляхи HTML і CSS та динамічні імпорти з рядковими літералами. Також він відхиляє неочікувані типи файлів у `site/` і серверний код Cloudflare (`_worker.js`, `functions/`). Новий тип ресурсу додайте до списку у скрипті. Встановлювати залежності не потрібно.

## Cloudflare Pages

Під час налаштування нового проєкту звірте назву наявного проєкту Pages і його production-гілку. Workflow розрахований на `main`. Якщо в Cloudflare налаштовано Git integration, вимкніть дублювання автоматичних production-деплоїв для цієї гілки.

У GitHub відкрийте **Settings → Secrets and variables → Actions** і додайте параметри репозиторію.

| Тип | Назва | Значення |
| --- | --- | --- |
| Secret | `CLOUDFLARE_API_TOKEN` | API-токен для цільового акаунта з дозволом Account → Cloudflare Pages → Edit |
| Variable | `CLOUDFLARE_ACCOUNT_ID` | ID акаунта Cloudflare |
| Variable | `CLOUDFLARE_PAGES_PROJECT` | Назва проєкту Pages з панелі Cloudflare |

Інструкція Cloudflare з [налаштування Direct Upload для CI](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/).

[Workflow](../.github/workflows/deploy.yml) перевіряє pull request до `main` без публікації. Кожен push у `main` після успішної перевірки публікує каталог `site/` через Wrangler. Повторити деплой можна через **Actions → Cloudflare Pages → Run workflow**, вибравши `main`.

Після деплою перевірте `/`, `/ua/` і невідомі шляхи на домені Pages. Для `/missing/test` та `/ua/missing/test` очікується HTTP 404 зі сторінкою повернення на головну. Повторіть перевірку на власному домені після підключення DNS.
