# lazyscan

![lazyscan: код, который ассистент не дописал](docs/cover.svg)

**Ассистент написал «готово», а где-то в диффе вместо вашего кода стоит `// ... остальной код без изменений`.**

[English version](README.md)

lazyscan находит недоделки, которые оставляют после себя ИИ-ассистенты: код, заменённый комментарием, функции с выдуманным результатом, придуманные ключи и пользователей, ошибки, которые проглотил пустой `catch`.

```console
$ npx github:cacawaca/lazyscan
src/users.ts:3  error  placeholder-value
    const API_KEY = 'your-api-key-here';
    A made-up value is used as a real one. Read it from configuration.

src/users.ts:26  warning  placeholder-return
    return true; // placeholder
    Returns a made-up value instead of computing it.

src/users.ts:29  error  elided-code
    // ... rest of the code remains unchanged ...
    Code was replaced by a comment. Restore the original lines.
...
5 errors, 4 warnings in 1 file (1 file checked)
```

Без зависимостей, без сети и без обращений к модели. Нужен Node.js 20 или новее.

## Как пользоваться

```bash
npx github:cacawaca/lazyscan src              # папка или файлы, по умолчанию текущая папка
npx github:cacawaca/lazyscan --diff           # только незакоммиченные строки
npx github:cacawaca/lazyscan --diff main      # только строки, добавленные после ответвления от main
```

Для ежедневной работы и CI удобнее всего `--diff`: о старых проблемах он молчит, а новые не пропускает.

## Что он находит

| Правило | Уровень | Примеры |
| :- | :- | :- |
| `elided-code` | ошибка | `// ... existing code ...`, `// остальной код без изменений` |
| `deferred` | ошибка | `// TODO: реализовать проверку`, `// your logic goes here` |
| `not-implemented` | ошибка | функция, которая только бросает «Not implemented», `NotImplementedException`, `todo!()` |
| `placeholder-value` | ошибка | `"your-api-key"`, `"changeme"`, `"https://api.example.com/v1"` |
| `simplified` | предупреждение | `// В реальном приложении тут будет запрос`, `// for demo purposes` |
| `placeholder-return` | предупреждение | `return true; // заглушка` |
| `mock-data` | предупреждение | `const mockUsers = [`, текст «Lorem ipsum» |
| `empty-catch` | предупреждение | `catch (e) {}`, `except Exception: pass`, `.catch(() => {})` |
| `commented-code` | предупреждение | четыре и больше строк закомментированного кода |
| `disabled-lint` | предупреждение | `eslint-disable` или `# noqa` без имени правила и без причины |

Комментарии понимает на русском и английском. Языки: JavaScript, TypeScript, JSX, Vue, Svelte, Python, C#, Java, Go, Rust, Kotlin, Swift, Dart, PHP, Ruby, C и C++. Для shell, SQL, Lua, CSS и HTML проверяются только комментарии.

## О чём он молчит

- О тексте внутри строк: комментарием считается только настоящий комментарий.
- О `NotImplementedError` в методе класса Python: так пишут абстрактные методы.
- О пустом `catch` с комментарием, с именем вроде `ignored` или для одного конкретного типа исключения.
- О `placeholder="you@example.com"` и сравнениях вида `key === "your-api-key"`.
- В папках с тестами, примерами и документацией - обо всём, кроме `elided-code` и `deferred`.
- О Markdown, YAML, сгенерированных и минифицированных файлах, `node_modules`, `dist` и подобных папках.

Для проверки lazyscan запускали на коде, который поддерживают много лет. В стандартной библиотеке Python (1837 файлов) он отметил меньше 60 строк, в основном `except Exception: pass` и `# type: ignore` без пояснений.

## Параметры

| Параметр | Что делает |
| :- | :- |
| `--errors` | показывает только ошибки |
| `--only a,b` / `--skip a,b` | выбирает правила |
| `--json` | вывод для скриптов |
| `// lazyscan: ignore` | в комментарии: пропустить эту и следующую строку, можно указать имена правил |
| `// lazyscan: ignore-file` | пропустить файл |

Коды возврата: 0 - ничего не найдено, 1 - что-то найдено, 2 - ошибка в параметрах или файл не читается.

## Ограничения

- Он узнаёт формулировки и форму кода, а не смысл. Неверная функция без подозрительного комментария для него выглядит нормально.
- `TODO: implement ...`, написанный человеком, тоже попадёт в отчёт. В старом коде без `--diff` таких будет несколько.
- Находка - это вопрос, а не приговор: иногда пустой `catch` уместен. Объясните причину в комментарии, и предупреждение исчезнет.

## Похожие инструменты

[sloplens](https://github.com/giolabs/sloplens) проверяет TypeScript, JavaScript, Python и Rust шире: он тоже находит вырезанный код, а ещё обход типов, дубли, ставит оценку от 0 до 100 и подключается к Claude Code через хуки. Если нужна широкая проверка качества на этих языках, берите его. lazyscan уже: он ищет только недоделанное и подделанное, зато читает ещё C#, Java, Go, Kotlin, Swift, PHP и комментарии на русском.

Если нужны только пустые блоки и TODO в JavaScript, хватит правил ESLint `no-empty` и `no-warning-comments`.

<!-- family -->
## Другие инструменты

Маленькие, без зависимостей, каждый делает одно дело.

| | |
| :- | :- |
| **Экономия токенов** | [bigreads](https://github.com/cacawaca/bigreads) · [cachebreak](https://github.com/cacawaca/cachebreak) · [codeskim](https://github.com/cacawaca/codeskim) · [ctxbill](https://github.com/cacawaca/ctxbill) · [jsonslim](https://github.com/cacawaca/jsonslim) · [schemabrief](https://github.com/cacawaca/schemabrief) · [abbench](https://github.com/cacawaca/abbench) |
| **Дизайн** | [a11ypeek](https://github.com/cacawaca/a11ypeek) · [contrastfix](https://github.com/cacawaca/contrastfix) · [darkgap](https://github.com/cacawaca/darkgap) · [design-direction](https://github.com/cacawaca/design-direction) · [huekit](https://github.com/cacawaca/huekit) · [offgrid](https://github.com/cacawaca/offgrid) · [sloplook](https://github.com/cacawaca/sloplook) · [spriteproof](https://github.com/cacawaca/spriteproof) |
| **Безопасность** | [hiddenink](https://github.com/cacawaca/hiddenink) · [redactpipe](https://github.com/cacawaca/redactpipe) · [skillguard](https://github.com/cacawaca/skillguard) · [staylane](https://github.com/cacawaca/staylane) |
| **Код и агенты** | [shiftbook](https://github.com/cacawaca/shiftbook) · [agentsync](https://github.com/cacawaca/agentsync) · [diffdesk](https://github.com/cacawaca/diffdesk) · [envgap](https://github.com/cacawaca/envgap) · [ghostimport](https://github.com/cacawaca/ghostimport) · [handoff](https://github.com/cacawaca/handoff) · [realapi](https://github.com/cacawaca/realapi) · [truexit](https://github.com/cacawaca/truexit) · [winwise](https://github.com/cacawaca/winwise) |
| **Разработка ИИ-приложений** | [anytoken](https://github.com/cacawaca/anytoken) · [fakellm](https://github.com/cacawaca/fakellm) · [jsonmend](https://github.com/cacawaca/jsonmend) · [mcpcheck](https://github.com/cacawaca/mcpcheck) · [mdchunk](https://github.com/cacawaca/mdchunk) · [minieval](https://github.com/cacawaca/minieval) · [sturdyfetch](https://github.com/cacawaca/sturdyfetch) |
| **Тексты и данные** | [csvpeek](https://github.com/cacawaca/csvpeek) · [deslop](https://github.com/cacawaca/deslop) · [i18ngap](https://github.com/cacawaca/i18ngap) · [keepaccents](https://github.com/cacawaca/keepaccents) · [readmeproof](https://github.com/cacawaca/readmeproof) · [texttraps](https://github.com/cacawaca/texttraps) · [srtcheck](https://github.com/cacawaca/srtcheck) |
<!-- /family -->

Лицензия: MIT
