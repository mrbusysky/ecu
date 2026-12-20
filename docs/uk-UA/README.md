<h1 align="center">
  <img src="../ecu-overview.svg" width="100%" alt="ECU для Unreal Engine — розробка на C++, аналіз Blueprint лише для читання та погоджені правки однієї області Actor Blueprint" />
</h1>

<p align="center" lang="uk-UA"><strong>Плануйте, збирайте, тестуйте та перевіряйте плагіни й ігрову логіку на C++ для Unreal Engine 5.9 разом із ШІ-агентом. За замовчуванням діагностуйте наявні Blueprint лише для читання, а за явним запитом після попереднього перегляду та підтвердження редагуйте одну область наявного Actor Blueprint. ECU підтримує 22 клієнти.</strong></p>

<p align="center">
  <a href="../../README.md" lang="en">English</a> ·
  <a href="../zh-CN/README.md" lang="zh-CN">简体中文</a> ·
  <a href="../zh-TW/README.md" lang="zh-TW">繁體中文</a> ·
  <a href="../ja-JP/README.md" lang="ja-JP">日本語</a> ·
  <a href="../vi-VN/README.md" lang="vi-VN">Tiếng&nbsp;Việt</a> ·
  <a href="../ar/README.md" lang="ar">العربية</a> ·
  <a href="../bn/README.md" lang="bn">বাংলা</a> ·
  <a href="../ko-KR/README.md" lang="ko-KR">한국어</a> ·
  <a href="../th/README.md" lang="th">ไทย</a><br />
  <a href="../de-DE/README.md" lang="de-DE">Deutsch</a> ·
  <a href="../es/README.md" lang="es">Español</a> ·
  <a href="../fr-FR/README.md" lang="fr-FR">Français</a> ·
  <a href="../it-IT/README.md" lang="it-IT">Italiano</a> ·
  <a href="../pl/README.md" lang="pl">Polski</a> ·
  <a href="../pt-BR/README.md" lang="pt-BR">Português&nbsp;(Brasil)</a> ·
  <a href="../ru/README.md" lang="ru">Русский</a> ·
  <a href="../tr/README.md" lang="tr">Türkçe</a> ·
  <strong lang="uk-UA">Українська</strong>
</p>

<p align="center">
  <a href="https://discord.gg/p5sjzMGJkx"><img src="https://img.shields.io/badge/Discord-ECU-5865F2?logo=discord&amp;logoColor=white" alt="Discord" /></a>
  <a href="https://www.npmjs.com/package/@mrbusysky/ecu"><img src="https://img.shields.io/npm/v/@mrbusysky/ecu" alt="ECU · npm" /></a>
  <a href="https://www.npmjs.com/package/@mrbusysky/ecu"><img src="https://img.shields.io/npm/dw/@mrbusysky/ecu?label=ECU&amp;logo=npm" alt="npm · ECU / 7d" /></a>
  <a href="#support"><img src="https://img.shields.io/badge/Support-ECU-F0A133?logo=githubsponsors&amp;logoColor=white" alt="Підтримати ECU" /></a>
</p>

<a name="start"></a>

## Швидкий старт

Встановіть Node.js версії 22 або новішої та npm. Для компіляції C++ знадобиться набір інструментів розробки для Windows, macOS або Linux, сумісний із вашою версією Unreal Engine. Переглянути план встановлення можна із закритим редактором.

```sh
npx @mrbusysky/ecu@latest setup
```

Виберіть клієнти та перевірте шляхи встановлення перед підтвердженням. Виконайте кроки реєстрації, які покаже інсталятор, перезапустіть клієнт і перевірте версію та перелік виявлених проблем.

```sh
npx @mrbusysky/ecu@latest status --offline
```

[Документація англійською](../../README.md) · [Встановлення](../installation.md) · [Сумісність](../../COMPATIBILITY.md) · [Посібник з усунення несправностей](../troubleshooting.md)

<a name="support"></a>

## Партнери та спонсори

Завдяки спонсорській підтримці ми перевіряємо сумісність ECU на реальних проєктах Unreal Engine. Щоб поділитися прикладом проєкту або допомогти з тестуванням, укажіть у Discord свою платформу, версію рушія та клієнт.

[Підтримати ECU](../../SPONSORING.md) · [Patreon](https://www.patreon.com/cw/mrbusysky) · [Buy Me a Coffee](https://buymeacoffee.com/mrsky) · [Discord](https://discord.gg/p5sjzMGJkx)

[Підтримувані клієнти](#clients) · [Встановлення та оновлення](#installation) · [Редактор і Unreal MCP](#mcp) · [Перший плагін](#first-plugin) · [Робочі процеси](#workflows) · [Збирання проєкту або плагіна](#build) · [Агенти й правила Unreal Engine](#agents) · [Хуки та безпека](#hooks) · [Налаштування й інструменти](#settings) · [Усунення несправностей](#troubleshooting) · [Поширені запитання](#faq) · [Участь у проєкті й підтримка](#contribute)

<a name="clients"></a>

## Підтримувані клієнти

| Тип інтеграції | Клієнти та їхні ідентифікатори |
| --- | --- |
| Плагіни, якими керує інсталятор | Claude Code (`claude`), Codex (`codex`), Antigravity (`antigravity`) |
| Додаткові пакети | Kimi Code (`kimi`), Gemini CLI (`gemini`), CodeBuddy (`codebuddy`), Qoder (`qoder`) |
| Необов’язкові хуки | Grok Build editor / Cursor (`cursor`), OpenCode (`opencode`), GitHub Copilot (`copilot`), Grok Build terminal (`grok`), Qwen Code (`qwen`), Mistral Vibe (`mistral-vibe`), Hermes Agent (`hermes`), OpenClaw (`openclaw`), Kiro (`kiro`), Pi Coding Agent (`pi`) |
| Лише навички | Zed (shared Agent Skills) (`zed`), JoyCode (`joycode`), AdaL (`adal`), Trae (`trae`), DeepSeek Harness (`deepseek`) |

Виберіть один спосіб встановлення для кожного клієнта. Майстер встановлення замінює поточний перелік клієнтів. Щоб додати нові клієнти та зберегти вже вибрані, виконайте цю команду з кореневого каталогу проєкту й перегляньте план змін.

```sh
npx @mrbusysky/ecu@latest install --target cursor,opencode --project . --dry-run
```

Вилучіть `--dry-run` лише після перевірки. Щоб установити ECU для облікового запису користувача, пропустіть `--project .`. Параметр `--target all` вибирає три керовані плагіни, а `--target portable` усі 19 клієнтів із підтримкою переносних навичок. Використовуйте `--native` лише в довірених проєктах для клієнтів, які підтримують цю опцію.

<a name="installation"></a>

## Встановлення та оновлення

Якщо ви користуєтеся інсталятором із локальної копії репозиторію, зберігайте її в постійному каталозі. Перегляньте план змін, перш ніж виконати останню команду.

```sh
git clone https://github.com/mrbusysky/ecu.git
cd ecu
node cli/ecu.mjs doctor --offline
node cli/ecu.mjs setup --target all --offline --dry-run
```

```sh
node cli/ecu.mjs setup
```

Перед встановленням з архіву випуску порівняйте його контрольну суму із записом у файлі `SHA256SUMS`. Для реєстрації вручну використовуйте каталог плагінів `ecu-local` замість керованого каталогу `ecu-managed`. Дотримуйтеся інструкцій для свого клієнта.

За замовчуванням автоматичну перевірку оновлень вимкнено. Перегляньте план оновлення, збережіть локальні зміни й виконайте вказівки з оновлення даних у клієнті. Якщо досі бачите старі навички, перевірте, чи немає другої копії ECU.

[GitHub Releases](../installation.md#install-from-a-github-release) · [ecu-managed](../installation.md#update-a-managed-installation) · [ecu-local](../../README.md#manual-checkout) · [Переносні навички](../installation.md#portable-skills) · [DeepSeek Harness](../installation.md#deepseek-harness) · [DeepSeek + OpenCode](../../README.md#deepseek-with-opencode)

У каталозі ECU перегляньте, які [навички проєкту Unreal](../installation.md#unreal-project-skills) буде встановлено в `Skills/ECU/`. Вилучіть `--dry-run` лише після перевірки шляхів. Встановлення для клієнта виконується окремо.

```sh
node cli/ecu.mjs install --unreal --project "path/to/project" --offline --dry-run
```

<a name="mcp"></a>

## Редактор і Unreal MCP

Увімкніть у редакторі Unreal MCP та потрібні набори інструментів. All Toolsets вмикати необов’язково. В Unreal Assistant виберіть клієнт актуальної версії. Панель автоматично під’єднає його до редактора. Unreal MCP не вимагає автентифікації. Залиште сервер на локальній адресі 127.0.0.1 і не відкривайте порт для зовнішніх підключень. Викликайте інструменти по одному. Поки з’єднання активне, використовуйте вже отриманий список інструментів.

Спочатку використовуйте інструменти, доступні напряму. У режимі пошуку викликайте `list_toolsets` лише за потреби. Навіть якщо цього інструмента немає, редактор може працювати.

- **Edit → Plugins → Unreal MCP**
- **Edit → Editor Preferences → Unreal Assistant**

У терміналі запускайте агента з папки, що містить файл `.uproject`. Спершу налаштуйте з’єднання один раз для кожного проєкту. Для Claude Code або Codex виконайте відповідну команду в консолі редактора.

| Клієнт | Unreal Engine |
| --- | --- |
| Claude Code | `ModelContextProtocol.GenerateClientConfig ClaudeCode` → `.mcp.json` |
| Codex | `ModelContextProtocol.GenerateClientConfig Codex` → `.codex/config.toml` |
| Antigravity | Manage MCP Servers → View raw config |

Codex створює `.codex/config.toml`, лише якщо такого файлу ще немає. Збережіть наявні налаштування. В Antigravity відкрийте вихідний текст конфігурації та додайте цей запис до розділу `mcpServers`.

```text
"unreal-mcp": { "serverUrl": "http://127.0.0.1:8000/mcp" }
```

### Перевірка налаштувань

| Клієнт | Діагностика | Планування |
| --- | --- | --- |
| Claude Code | `/ecu:doctor` | `/ecu:plan` |
| Codex | `$ecu:doctor` | `$ecu:plan` |
| Antigravity | `/ecu-doctor` | `/ecu-plan` |
| Переносні навички | `ecu-doctor` | `ecu-plan` |

Якщо ви використовуєте переносні навички, укажіть клієнту назву навички для запуску. Діагностика перевіряє проєкт, рушій, інструменти збирання та MCP. У Codex перевірте хуки за допомогою `/hooks` та встановіть агентів командою `$ecu:install-agents`. У Claude Code доступна команда `/ecu:install-rules`.

<a name="first-plugin"></a>

## Перший плагін

**Приклад запиту**

> `/ecu:new-editor-plugin OrbitCheck` Додай до меню Tools команду, яка показує список текстур, що їх не використовує жоден матеріал. Покажи, які файли пропонуєш змінити та які тести додати. Перш ніж редагувати файли, дочекайся моєї згоди.

Перевірте структуру модулів, залежності та можливі конфлікти назв. Після погодження плану додайте автоматизований тест, який спершу не проходить. Реалізуйте функцію та переконайтеся, що плагін завантажується, меню працює й тести проходять. Перегляньте зміни перед комітом.

<a name="workflows"></a>

## Робочі процеси

У таблиці наведено 40 команд у синтаксисі Claude Code. Замініть префікс `/ecu:` на `$ecu:` у Codex, на `/ecu-` в Antigravity або на `ecu-` для переносних навичок. Команди збирання, пакування гри та перевірки матеріалів викликайте явно.

| Команда | Призначення |
| --- | --- |
| `/ecu:doctor [folder]` | Перевіряє середовище й пропонує виправлення |
| `/ecu:plan <what>` | Планує модулі й тести, а потім чекає на підтвердження |
| `/ecu:new-editor-plugin <Name> [what]` | Показує структуру та створює плагін із модулями Editor, Runtime або обох типів |
| `/ecu:add-module <plugin> <Name> [Type] [LoadingPhase]` | Додає модуль і оновлює дескриптор плагіна |
| `/ecu:add-menu-button <where> <label>` | Додає команду до меню або на панель інструментів |
| `/ecu:add-editor-tab <Name>` | Створює вкладку Slate, яку можна закріпити |
| `/ecu:add-details-customization <Type>` | Налаштовує панель Details |
| `/ecu:add-settings-page <what>` | Додає особисті налаштування в Editor Preferences або спільні значення за замовчуванням у Project Settings. |
| `/ecu:add-asset-type <Name>` | Визначає тип ресурсу, фабрику й префікс назви |
| `/ecu:add-commandlet <Name>` | Показує план пакетного завдання без графічного інтерфейсу |
| `/ecu:add-mcp-toolset <what>` | Надає доступ до функцій плагіна через Unreal MCP |
| `/ecu:add-replicated-feature <what>` | Реалізує реплікацію та перевірку запитів на сервері |
| `/ecu:add-online-service <feature> [service]` | Інтегрує вхід до облікового запису, сеанси або досягнення |
| `/ecu:add-dedicated-server [platform]` | Перевіряє підтримку виділеного сервера та відокремлює його код |
| `/ecu:add-backend-service <feature> [provider]` | Вибирає постачальника послуг і планує автономні тести |
| `/ecu:editor-script <task> [folder]` | Показує план пакетної обробки на Python лише в редакторі |
| `/ecu:blueprint [object-path] <question>` | За замовчуванням аналізує виконання й потік даних у наявному Blueprint лише для читання, а за явним запитом після перегляду й підтвердження вносить правку в одну область наявного Actor Blueprint. |
| `/ecu:review-blueprint-undo-redo <question>` | Перевіряє результати скасування й повторення дій у Blueprint до та після компіляції лише за наданими записами. Стан редактора не змінюється. |
| `/ecu:diagnose-missing-assets [asset path] <question>` | Простежує шлях відсутнього або неправильно завантаженого асета від початкового посилання до місця використання під час виконання, не змінюючи проєкт. |
| `/ecu:review-game-features <question>` | Лише за наданими записами перевіряє залежності необов’язкових плагінів Game Feature, а також додавання й видалення компонентів акторів, не змінюючи проєкт. |
| `/ecu:review-level-switches <question>` | Порівнює поточні значення зі збереженими й указує, які незбережені зміни можна втратити під час переходу на інший рівень, повторного завантаження рівня чи створення нового. Не змінює стан редактора. |
| `/ecu:trace-ability <question>` | За наявними журналами перевіряє надання й активацію здібностей у GAS, витрати ресурсів, час відновлення та прогнозування на боці клієнта. Не активує здібності й не змінює стан гри. |
| `/ecu:trace-mass-smart-objects <question>` | Лише за наданими записами перевіряє зміни, які вносять процесори Mass Entity, синхронізацію даних у напрямку від Mass до акторів та резервування слотів Smart Object. Не змінює проєкт. |
| `/ecu:trace-pcg <question>` | Лише за наданими даними з’ясовує, чому в окремих комірках граф PCG в Unreal Engine не дає результатів, повертає суперечливі результати або працює надто повільно. Не запускає генерацію повторно. |
| `/ecu:check-generated-layout <question>` | Лише за наданими даними окремо перевіряє відтворюваність генерації рівня й можливість дістатися всіх обов’язкових виходів. Не запускає генерацію повторно. |
| `/ecu:trace-animation <question>` | Лише за наданими графами й записами поз з’ясовує, чому під час відтворення анімаційного монтажу потрібні кістки залишаються нерухомими. Не звертається до редактора й не експортує графи. |
| `/ecu:inspect-material-shaders <question>` | Лише за наданими даними перевіряє прив’язки матеріалів, перевизначення параметрів і зв’язки між вузлами графа. Окремо розглядає статистику шейдерів і виміряний час роботи GPU. Не змінює стан редактора й попереднього перегляду. |
| `/ecu:trace-gameplay-ui <question>` | Перевіряє фокус, маршрутизацію введення, повторні виклики обробників і хибні значення на екрані в UMG, Slate і CommonUI, не змінюючи стан гри чи редактора. |
| `/ecu:fab <question>` | Шукає товари й продавців на Fab та асети у вашій бібліотеці. Порівнює ціни за типами ліцензій і сумісність, пояснює стан імпорту за наявними записами без завантаження файлів. |
| `/ecu:fix-crash <symptom or report>` | Зіставляє звіт про збій зі збіркою та відтворює проблему |
| `/ecu:profile <scenario and metric>` | Порівнює результати повторюваних вимірювань продуктивності |
| `/ecu:upgrade-engine <current> to <target>` | Перевіряє сумісність і планує безпечне оновлення рушія |
| `/ecu:build [--project <path>] [--target <name>] [--plugin <name>] [--mode <operation>] [--package] [--no-reopen]` | Вибирає ціль і запускає збирання або готує сценарій запуску |
| `/ecu:validate-content <scope>` | Перевіряє ресурси за допомогою наявних валідаторів C++ |
| `/ecu:package-game Win64 Development [--smoke <map>]` | Створює архів гри й за потреби перевіряє початкову мапу |
| `/ecu:test [filter]` | Запускає автоматизовані тести в редакторі або без інтерфейсу |
| `/ecu:review [base or files]` | Незалежно перевіряє зміни й оцінює серйозність проблем |
| `/ecu:fix-bug <what goes wrong>` | Відтворює помилку в тесті й перевіряє виправлення |
| `/ecu:refactor <what>` | Змінює структуру коду, зберігаючи його поведінку |
| `/ecu:refactor-clean [scope]` | Перевіряє, що код не використовується, і видаляє його лише за вашою згодою |

<a name="build"></a>

## Збирання проєкту або плагіна

Live Coding підтримує деякі зміни в тілах функцій. Закрийте редактор перед збиранням, якщо змінюєте заголовкові файли, механізм рефлексії, `Build.cs` чи `.uplugin` або додаєте модулі чи плагіни. Перед компіляцією оновленого плагіна перевірте `Version` і `VersionName`.

Закриття редактора завершує сеанс на панелі. Збережіть роботу, перевірте ціль збирання, самостійно закрийте редактор і запустіть підготовлений сценарій. Знову відкрийте проєкт і перевірте результат. Сама підготовка сценарію не запускає компіляцію.

| OS | `Saved/ECU/` |
| --- | --- |
| Windows | `ECUBuild.bat` |
| macOS | `ECUBuild.command` |
| Linux | `ECUBuild.sh` |

Під час роботи з термінала підтвердьте закриття редактора. Параметр `--no-reopen` залишить його закритим. Підставте у приклади фактичні шляхи та назву цілі збирання.

| Призначення | Команда |
| --- | --- |
| Оновлення файлів проєкту для IDE без компіляції | `/ecu:build --mode regenerate` |
| Оновлення файлів проєкту та компіляція | `/ecu:build --target PilotEditor --mode regenerate-build` |

### Перевірка наявної збірки після першого запуску

Виконайте команду з кореневого каталогу локальної копії репозиторію ECU з параметрами початкового збирання. Перевірка стану не запускає збирання й нічого не записує в `Saved/ECU/`. Якщо отримаєте результат `stale`, перегляньте зміни перед інкрементальним збиранням.

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot" --status
```

### Пакування

За замовчуванням пакет плагіна містить вихідний код. Друга команда створює пакет із попередньо скомпільованим плагіном для поточної настільної платформи. Перевірте його в новому проєкті з тією самою збіркою рушія. Збережіть увесь пакет, зокрема `Source/` з публічними заголовковими файлами й правилами збирання модулів та `Intermediate/` із вхідними файлами компонувальника.

```text
/ecu:build --plugin OrbitCheck --package
/ecu:build --plugin OrbitCheck --package --binary-only
```

Гру пакують окремо. Замініть мапу з прикладу своєю початковою мапою.

```text
/ecu:package-game Win64 Development --smoke /Game/Maps/Entry
```

[UE 5.9](../../COMPATIBILITY.md#repeat-the-unreal-check) · [--binary-only](../../skills/unreal-standards/references/plugin-packaging.md#binary-only-distribution)

<a name="agents"></a>

## Агенти й правила Unreal Engine

| ECU | Призначення |
| --- | --- |
| `ecu:ue-planner` | Планує модулі, розподіл обов’язків і тести |
| `ecu:ue-test-writer` | Пише автоматизовані тести до реалізації функції |
| `ecu:ue-build-resolver` | Усуває помилки збирання мінімальними змінами |
| `ecu:ue-cpp-reviewer` | Незалежно перевіряє код C++ без редагування |

Клієнти з переносними навичками отримують інструкції для кожної ролі. Спільні навички `unreal-standards` і `unreal-mcp` описують правила та інтеграцію з редактором. Пишіть ігрову логіку на C++, використовуйте Python лише в редакторі й зберігайте посилання з Blueprint під час перейменування символів.

<a name="hooks"></a>

## Хуки та безпека

Довірені хуки перевіряють контекст сеансу, захищають згенеровані файли й каталоги рушія та можуть форматувати код C++ за допомогою `clang-format`. За замовчуванням переносні навички не містять хуків. Перегляньте вбудовані інтеграції клієнта перед увімкненням.

Зробіть резервну копію. Якщо у Windows x64 потрібно відновити один плагін із вихідним кодом, перевірте, чи план відновлення стосується лише цього плагіна. Очищення цілі збирання може зачепити інші модулі. Не видаляйте для цього каталоги проєкту `Binaries`, `Intermediate` або `Saved`.

[Необов’язкові хуки](../installation.md#native-client-matrix) · [Win64 x64](../troubleshooting.md#recover-one-plugin-on-windows-x64)

<a name="settings"></a>

## Налаштування й інструменти

| ECU | Призначення |
| --- | --- |
| `UE_ENGINE_DIR` | Кореневий каталог рушія, що містить папку `Engine/` |
| `ECU_IN_EDITOR=1` / `0` | Ручний вибір режиму роботи в редакторі |
| `ECU_OFFLINE=1` | Вимкнення мережевих перевірок оновлень |

У кореневому каталозі репозиторію перегляньте план збирання, перш ніж готувати сценарій запуску. У списку скриптів є засоби для створення каркаса плагіна, перевірки версій, аналізу модулів і тестування без інтерфейсу.

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot"
```

[Скрипти](../../README.md#helper-scripts) · [Сумісність](../../COMPATIBILITY.md)

<a name="troubleshooting"></a>

## Усунення несправностей

Якщо навичок немає, перевірте область встановлення, перезапустіть клієнт і переконайтеся, що хукам дозволено працювати. Якщо сервер MCP недоступний, перевірте редактор, плагіни й конфігурацію та під’єднайтеся знову після перезапуску. Якщо потрібне підтвердження, перед повторною спробою перевірте, яку саме дію запитано.

[Посібник з усунення несправностей](../troubleshooting.md) · [Unreal MCP](../../README.md#connect-the-unreal-mcp)

<a name="faq"></a>

## Поширені запитання

**Чи створює ECU нові Blueprint?**

Ні. ECU зберігає наявні посилання, реалізує нову ігрову логіку на C++ і не створює нові Blueprint. Команда `/ecu:blueprint` за замовчуванням працює лише на читання, а за явним запитом після попереднього перегляду та підтвердження підтримує правки однієї області наявного Actor Blueprint.

**Який ідентифікатор вибрати для Grok Build?**

Використовуйте `cursor` для редактора Grok Build або Cursor і `grok` для термінала.

**Де зберігаються результати збирання?**

Зберігайте `Saved/ECU/BuildResult.json`, доки в наступному сеансі не буде перевірено вхідні й вихідні дані. Звичайний попередній перегляд збирання не створює файлу результатів чи сценарію запуску.

<a name="contribute"></a>

## Участь у проєкті й підтримка

Надсилайте виправлення перекладу до гілки `dev`. Залишайте команди й ідентифікатори без змін. Укажіть клієнт і перевірені кроки. Вилучіть зі звітів приватні шляхи й дані проєкту. Повідомляйте про вразливості конфіденційно.

[Як долучитися](../../CONTRIBUTING.md#your-first-pull-request) · [Повідомити про вразливість](../../SECURITY.md) · [GitHub Issues](https://github.com/mrbusysky/ecu/issues/new/choose)

Незалежний проєкт за ліцензією MIT. Не пов’язаний з Epic Games або Anthropic. [MIT](../../LICENSE)
