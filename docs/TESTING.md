# Тестування ToLOVERunner

> Актуальність: 1 січня 2027 року. Команди звірені з `package.json` на гілці `main`.

## Вимоги

- Node.js 22 (проєкт задає `engines: >=22 <23`).
- npm.
- Браузер із підтримкою WebGL для ручної перевірки гри.
- Для E2E — Playwright і Chromium.

Встановлення залежностей:

```bash
npm ci
```

## Основні перевірки

Запускати з кореня репозиторію:

```bash
npm run type-check
npm run lint
npm test
npm run build
```

Окремі команди:

| Команда | Призначення |
|---|---|
| `npm run type-check` | Перевірка TypeScript без генерації файлів |
| `npm run lint` | ESLint |
| `npm test` | Усі Vitest unit та integration тести |
| `npm run test:integration` | Integration-тести |
| `npm run test:coverage` | Тести з coverage |
| `npm run build` | Production build через Vite |
| `npm run test:e2e` | Playwright E2E |
| `npm run security:audit` | npm audit із порогом high |

## Playwright E2E

Якщо браузер ще не встановлений:

```bash
npx playwright install --with-deps chromium
```

Звичайний E2E запуск:

```bash
npm run test:e2e
```

Для тестів, що перевіряють production build, спочатку створити QA-збірку з тестовим доступом до стану:

```bash
VITE_VQA_EXPOSE_STORE=1 npm run build
E2E_USE_DIST=1 npm run test:e2e
```

Окрема перевірка повної дистанції:

```bash
E2E_USE_DIST=1 E2E_FULL_DISTANCE=1 npm run test:e2e -- tests/e2e/full-distance.spec.ts
```

QA-прапорець `VITE_VQA_EXPOSE_STORE` не повинен бути присутнім у публічній production-збірці. Після QA-запуску зробити звичайний `npm run build` перед локальним preview або публікацією.

У PowerShell змінні середовища задаються так:

```powershell
$env:VITE_VQA_EXPOSE_STORE = '1'
npm run build
$env:E2E_USE_DIST = '1'
npm run test:e2e
Remove-Item Env:VITE_VQA_EXPOSE_STORE
Remove-Item Env:E2E_USE_DIST
```

## Що саме доводять тести

- Unit та integration тести перевіряють логіку й інтеграцію окремих систем у тестовому середовищі.
- Playwright перевіряє браузерні сценарії в Chromium.
- Тест повної дистанції перевіряє проходження згенерованого маршруту до 3 км, але не замінює ручну гру на випадкових трасах.
- Емуляція мобільного viewport у Chromium не є перевіркою фізичного iPhone або Safari.

## Ручна перевірка релізу

На реальному пристрої перевірити:
1. Старт і перехід до активного забігу.
2. Свайпи вліво/вправо, стрибок, підкат і ривок.
3. Підбір монет, генів і бонусів.
4. Зіткнення, втрату життя, захист і відновлення.
5. Паузу, згортання браузера та повернення до гри.
6. Поразку, повторний старт і фінал на 3 км.
7. Орієнтацію екрана та читабельність HUD.

Для мобільної перевірки окремо записати модель пристрою, версію ОС/браузера, проблеми керування та виміряний FPS. Не заявляти про підтримку пристрою лише на підставі емуляції.

## Відомі межі

- Для гри потрібен WebGL.
- Прогрес зберігається локально в браузері; очищення даних сайту може його скинути.
- CI та програмний WebGL не вимірюють реальну швидкодію на iPhone.
- Старі інструкції з `__TOLOVERUNNER_MONITOR`, `test-runner.html` та ручним `eval` не є частиною актуального стандартного workflow і не повинні використовуватися як обов'язкова перевірка.
