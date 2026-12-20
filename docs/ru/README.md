<h1 align="center">
  <img src="../ecu-overview.svg" width="100%" alt="ECU для Unreal Engine — разработка на C++, анализ Blueprint только для чтения и одобренные правки одной области Actor Blueprint" />
</h1>

<p align="center" lang="ru"><strong>Планируйте, собирайте, тестируйте и проверяйте плагины и игровую логику на C++ для Unreal Engine 5.9 вместе с ИИ-агентом. По умолчанию диагностируйте существующие Blueprint только для чтения, а по явному запросу и после предпросмотра и одобрения вносите правки в одну область существующего Actor Blueprint. ECU поддерживает 22 клиента.</strong></p>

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
  <strong lang="ru">Русский</strong> ·
  <a href="../tr/README.md" lang="tr">Türkçe</a> ·
  <a href="../uk-UA/README.md" lang="uk-UA">Українська</a>
</p>

<p align="center">
  <a href="https://discord.gg/p5sjzMGJkx"><img src="https://img.shields.io/badge/Discord-ECU-5865F2?logo=discord&amp;logoColor=white" alt="Discord" /></a>
  <a href="https://www.npmjs.com/package/@mrbusysky/ecu"><img src="https://img.shields.io/npm/v/@mrbusysky/ecu" alt="ECU · npm" /></a>
  <a href="https://www.npmjs.com/package/@mrbusysky/ecu"><img src="https://img.shields.io/npm/dw/@mrbusysky/ecu?label=ECU&amp;logo=npm" alt="npm · ECU / 7d" /></a>
  <a href="#support"><img src="https://img.shields.io/badge/Support-ECU-F0A133?logo=githubsponsors&amp;logoColor=white" alt="Поддержать ECU" /></a>
</p>

<a name="start"></a>

## Быстрый старт

Установите Node.js версии 22 или новее и npm. Для сборки C++ понадобятся инструменты разработки под Windows, macOS или Linux, совместимые с вашей версией Unreal Engine. Просмотреть план установки можно при закрытом редакторе.

```sh
npx @mrbusysky/ecu@latest setup
```

Выберите клиенты и проверьте пути установки перед подтверждением. Выполните шаги регистрации, которые покажет установщик, перезапустите клиент и проверьте версию и список обнаруженных проблем.

```sh
npx @mrbusysky/ecu@latest status --offline
```

[Документация на английском](../../README.md) · [Установка](../installation.md) · [Совместимость](../../COMPATIBILITY.md) · [Руководство по устранению неполадок](../troubleshooting.md)

<a name="support"></a>

## Партнёры и спонсоры

Спонсорская поддержка помогает проверять совместимость ECU на реальных проектах Unreal Engine. Чтобы поделиться примером проекта или помочь с тестированием, укажите в Discord свою платформу, версию движка и клиент.

[Поддержать ECU](../../SPONSORING.md) · [Patreon](https://www.patreon.com/cw/mrbusysky) · [Buy Me a Coffee](https://buymeacoffee.com/mrsky) · [Discord](https://discord.gg/p5sjzMGJkx)

[Поддерживаемые клиенты](#clients) · [Установка и обновления](#installation) · [Редактор и Unreal MCP](#mcp) · [Первый плагин](#first-plugin) · [Рабочие процессы](#workflows) · [Сборка проекта или плагина](#build) · [Агенты и соглашения Unreal Engine](#agents) · [Хуки и безопасность](#hooks) · [Настройки и инструменты](#settings) · [Устранение неполадок](#troubleshooting) · [Частые вопросы](#faq) · [Участие в проекте и поддержка](#contribute)

<a name="clients"></a>

## Поддерживаемые клиенты

| Тип интеграции | Клиенты и их идентификаторы |
| --- | --- |
| Плагины под управлением установщика | Claude Code (`claude`), Codex (`codex`), Antigravity (`antigravity`) |
| Дополнительные пакеты | Kimi Code (`kimi`), Gemini CLI (`gemini`), CodeBuddy (`codebuddy`), Qoder (`qoder`) |
| Дополнительные хуки | Grok Build editor / Cursor (`cursor`), OpenCode (`opencode`), GitHub Copilot (`copilot`), Grok Build terminal (`grok`), Qwen Code (`qwen`), Mistral Vibe (`mistral-vibe`), Hermes Agent (`hermes`), OpenClaw (`openclaw`), Kiro (`kiro`), Pi Coding Agent (`pi`) |
| Только навыки | Zed (shared Agent Skills) (`zed`), JoyCode (`joycode`), AdaL (`adal`), Trae (`trae`), DeepSeek Harness (`deepseek`) |

Для каждого клиента выберите один способ установки. Мастер установки заменяет текущий список клиентов. Чтобы добавить клиенты и сохранить уже выбранные, выполните следующую команду в корне проекта и просмотрите план изменений.

```sh
npx @mrbusysky/ecu@latest install --target cursor,opencode --project . --dry-run
```

Уберите `--dry-run` только после проверки. Для установки на уровне пользователя опустите `--project .`. Параметр `--target all` выбирает три управляемых плагина, а `--target portable` все 19 клиентов с поддержкой переносимых навыков. Применяйте `--native` только в доверенном проекте и для клиентов, поддерживающих эту возможность.

<a name="installation"></a>

## Установка и обновления

Если вы используете установщик из локальной копии репозитория, храните её в постоянном каталоге. Перед выполнением последней команды проверьте план изменений.

```sh
git clone https://github.com/mrbusysky/ecu.git
cd ecu
node cli/ecu.mjs doctor --offline
node cli/ecu.mjs setup --target all --offline --dry-run
```

```sh
node cli/ecu.mjs setup
```

Перед установкой из архива релиза сравните его контрольную сумму с записью в `SHA256SUMS`. Для ручной регистрации используйте каталог плагинов `ecu-local` вместо управляемого каталога `ecu-managed`. Следуйте инструкциям для своего клиента.

Автоматическая проверка обновлений по умолчанию отключена. Просмотрите план обновления, сохраните локальные правки и выполните инструкции по обновлению данных в клиенте. Если вы по-прежнему видите старые навыки, проверьте, нет ли второй копии ECU.

[GitHub Releases](../installation.md#install-from-a-github-release) · [ecu-managed](../installation.md#update-a-managed-installation) · [ecu-local](../../README.md#manual-checkout) · [Переносимые навыки](../installation.md#portable-skills) · [DeepSeek Harness](../installation.md#deepseek-harness) · [DeepSeek + OpenCode](../../README.md#deepseek-with-opencode)

В каталоге ECU проверьте, какие [навыки проекта Unreal](../installation.md#unreal-project-skills) будут установлены в `Skills/ECU/`. Уберите `--dry-run` только после проверки путей. Установка для клиента выполняется отдельно.

```sh
node cli/ecu.mjs install --unreal --project "path/to/project" --offline --dry-run
```

<a name="mcp"></a>

## Редактор и Unreal MCP

Включите в редакторе Unreal MCP и нужные наборы инструментов. All Toolsets включать необязательно. В Unreal Assistant выберите клиент актуальной версии. Панель автоматически подключит его к редактору. В Unreal MCP нет аутентификации. Оставьте сервер на локальном адресе 127.0.0.1 и не открывайте порт для внешних подключений. Вызывайте инструменты по одному. Пока соединение активно, используйте уже полученный список инструментов.

Сначала используйте инструменты, доступные напрямую. В режиме поиска вызывайте `list_toolsets` только при необходимости. Даже если этого инструмента нет, редактор может быть запущен.

- **Edit → Plugins → Unreal MCP**
- **Edit → Editor Preferences → Unreal Assistant**

При работе из терминала запускайте агента в каталоге с файлом `.uproject`. Предварительно настройте подключение один раз для каждого проекта. Для Claude Code или Codex выполните соответствующую команду в консоли редактора.

| Клиент | Unreal Engine |
| --- | --- |
| Claude Code | `ModelContextProtocol.GenerateClientConfig ClaudeCode` → `.mcp.json` |
| Codex | `ModelContextProtocol.GenerateClientConfig Codex` → `.codex/config.toml` |
| Antigravity | Manage MCP Servers → View raw config |

Codex создаёт `.codex/config.toml`, только если файла ещё нет. Сохраните существующие настройки. В Antigravity откройте исходный текст конфигурации и добавьте следующую запись в раздел `mcpServers`.

```text
"unreal-mcp": { "serverUrl": "http://127.0.0.1:8000/mcp" }
```

### Проверка настройки

| Клиент | Диагностика | Планирование |
| --- | --- | --- |
| Claude Code | `/ecu:doctor` | `/ecu:plan` |
| Codex | `$ecu:doctor` | `$ecu:plan` |
| Antigravity | `/ecu-doctor` | `/ecu-plan` |
| Переносимые навыки | `ecu-doctor` | `ecu-plan` |

Для переносимых навыков укажите клиенту имя навыка, который нужно запустить. Диагностика проверяет проект, движок, инструменты сборки и MCP. В Codex проверьте хуки через `/hooks` и установите агентов командой `$ecu:install-agents`. В Claude Code есть команда `/ecu:install-rules`.

<a name="first-plugin"></a>

## Первый плагин

**Пример запроса**

> `/ecu:new-editor-plugin OrbitCheck` Добавь в меню Tools команду, которая выводит список текстур, не используемых ни в одном материале. Покажи, какие файлы предлагаешь изменить и какие тесты добавить. Перед правками дождись моего согласия.

Проверьте структуру модулей, зависимости и возможные конфликты имён. После согласования добавьте автоматический тест, который пока не проходит. Реализуйте функцию и убедитесь, что плагин загружается, меню работает и тесты проходят. Перед коммитом просмотрите изменения.

<a name="workflows"></a>

## Рабочие процессы

В таблице приведены 40 команд в синтаксисе Claude Code. Замените префикс `/ecu:` на `$ecu:` в Codex, на `/ecu-` в Antigravity или на `ecu-` для переносимых навыков. Команды сборки, упаковки игры и проверки материалов вызывайте явно.

| Команда | Назначение |
| --- | --- |
| `/ecu:doctor [folder]` | Проверяет окружение и предлагает исправления |
| `/ecu:plan <what>` | Планирует модули и тесты, затем ждёт подтверждения |
| `/ecu:new-editor-plugin <Name> [what]` | Показывает структуру и создаёт плагин с модулями Editor, Runtime или обоих типов |
| `/ecu:add-module <plugin> <Name> [Type] [LoadingPhase]` | Добавляет модуль и обновляет дескриптор плагина |
| `/ecu:add-menu-button <where> <label>` | Добавляет команду в меню или на панель инструментов |
| `/ecu:add-editor-tab <Name>` | Создаёт закрепляемую вкладку Slate |
| `/ecu:add-details-customization <Type>` | Настраивает панель Details |
| `/ecu:add-settings-page <what>` | Добавляет личные настройки в Editor Preferences или общие значения по умолчанию в Project Settings. |
| `/ecu:add-asset-type <Name>` | Определяет тип ресурса, фабрику и префикс имени |
| `/ecu:add-commandlet <Name>` | Показывает план пакетной обработки без графического интерфейса |
| `/ecu:add-mcp-toolset <what>` | Открывает доступ к функциям плагина через Unreal MCP |
| `/ecu:add-replicated-feature <what>` | Реализует репликацию и проверку запросов на сервере |
| `/ecu:add-online-service <feature> [service]` | Подключает авторизацию, сеансы или достижения |
| `/ecu:add-dedicated-server [platform]` | Проверяет поддержку выделенного сервера и изолирует его код |
| `/ecu:add-backend-service <feature> [provider]` | Выбирает поставщика услуг и планирует автономные тесты |
| `/ecu:editor-script <task> [folder]` | Показывает план пакетной обработки на Python только для редактора |
| `/ecu:blueprint [object-path] <question>` | По умолчанию анализирует выполнение и поток данных в существующем Blueprint только для чтения, а по явному запросу после предпросмотра и одобрения вносит правку в одну область существующего Actor Blueprint. |
| `/ecu:review-blueprint-undo-redo <question>` | Проверяет результаты отмены и повтора действий в Blueprint до и после компиляции только по предоставленным записям. Состояние редактора не меняется. |
| `/ecu:diagnose-missing-assets [asset path] <question>` | Прослеживает путь отсутствующего или неверно загруженного ассета от исходной ссылки до места использования во время выполнения, не изменяя проект. |
| `/ecu:review-game-features <question>` | Только по предоставленным записям проверяет зависимости необязательных плагинов Game Feature, а также добавление и удаление компонентов акторов, не изменяя проект. |
| `/ecu:review-level-switches <question>` | Сравнивает текущие значения с сохранёнными и указывает, какие несохранённые изменения можно потерять при смене, повторной загрузке или создании уровня. Не меняет состояние редактора. |
| `/ecu:trace-ability <question>` | По имеющимся журналам проверяет выдачу и активацию способностей в GAS, затраты ресурсов, время перезарядки и предсказание на стороне клиента. Не активирует способности и не меняет состояние игры. |
| `/ecu:trace-mass-smart-objects <question>` | Только по предоставленным записям проверяет изменения, внесённые процессорами Mass Entity, синхронизацию данных из Mass с акторами и резервирование слотов Smart Object. Не изменяет проект. |
| `/ecu:trace-pcg <question>` | Только по предоставленным данным выясняет, почему в отдельных ячейках граф PCG в Unreal Engine не выдаёт результатов, даёт противоречивые результаты или работает слишком медленно. Не запускает генерацию повторно. |
| `/ecu:check-generated-layout <question>` | Только по предоставленным данным отдельно проверяет воспроизводимость генерации уровня и доступность всех обязательных выходов. Не запускает генерацию повторно. |
| `/ecu:trace-animation <question>` | Только по предоставленным графам и записям поз выясняет, почему при воспроизведении анимационного монтажа нужные кости остаются неподвижными. Не обращается к редактору и не экспортирует графы. |
| `/ecu:inspect-material-shaders <question>` | Только по предоставленным данным проверяет привязки материалов, переопределения параметров и связи между узлами графа. Отдельно рассматривает статистику шейдеров и измеренное время работы GPU. Не меняет состояние редактора и предварительного просмотра. |
| `/ecu:trace-gameplay-ui <question>` | Проверяет фокус, маршрутизацию ввода, повторные вызовы обработчиков и неверные значения на экране в UMG, Slate и CommonUI, не меняя состояние игры и редактора. |
| `/ecu:fab <question>` | Ищет товары и продавцов на Fab и ассеты в вашей библиотеке. Сравнивает цены по типам лицензий и совместимость, объясняет состояние импорта по имеющимся записям, не скачивая файлы. |
| `/ecu:fix-crash <symptom or report>` | Сопоставляет отчёт о сбое со сборкой и воспроизводит проблему |
| `/ecu:profile <scenario and metric>` | Сравнивает результаты повторяемых измерений производительности |
| `/ecu:upgrade-engine <current> to <target>` | Проверяет совместимость и планирует безопасное обновление движка |
| `/ecu:build [--project <path>] [--target <name>] [--plugin <name>] [--mode <operation>] [--package] [--no-reopen]` | Выбирает цель и запускает сборку или готовит сценарий запуска |
| `/ecu:validate-content <scope>` | Проверяет ресурсы существующими валидаторами C++ |
| `/ecu:package-game Win64 Development [--smoke <map>]` | Создаёт архив игры и при необходимости проверяет стартовую карту |
| `/ecu:test [filter]` | Запускает автоматические тесты в редакторе или без интерфейса |
| `/ecu:review [base or files]` | Независимо проверяет изменения и оценивает серьёзность замечаний |
| `/ecu:fix-bug <what goes wrong>` | Воспроизводит ошибку в тесте и проверяет исправление |
| `/ecu:refactor <what>` | Меняет структуру кода, сохраняя его поведение |
| `/ecu:refactor-clean [scope]` | Удаляет только заведомо неиспользуемый код и только с вашего согласия |

<a name="build"></a>

## Сборка проекта или плагина

Live Coding поддерживает некоторые изменения в теле функции. При изменении заголовков, системы рефлексии, `Build.cs` или `.uplugin`, а также при добавлении модулей или плагинов закройте редактор перед сборкой. Перед сборкой обновлённого плагина проверьте `Version` и `VersionName`.

При закрытии редактора сеанс в панели завершается. Сохраните работу, проверьте цель сборки, самостоятельно закройте редактор и запустите подготовленный сценарий. Снова откройте проект и проверьте результат. Подготовка сценария сама по себе не запускает сборку.

| OS | `Saved/ECU/` |
| --- | --- |
| Windows | `ECUBuild.bat` |
| macOS | `ECUBuild.command` |
| Linux | `ECUBuild.sh` |

При работе из терминала подтвердите закрытие редактора. Параметр `--no-reopen` оставит его закрытым. Подставьте в примеры свои пути и название цели сборки.

| Назначение | Команда |
| --- | --- |
| Обновление файлов проекта для IDE без компиляции | `/ecu:build --mode regenerate` |
| Обновление файлов проекта и компиляция | `/ecu:build --target PilotEditor --mode regenerate-build` |

### Проверка существующей сборки после первого запуска

Выполните команду из корня локальной копии репозитория ECU с параметрами исходной сборки. Проверка состояния не запускает сборку и ничего не записывает в `Saved/ECU/`. При результате `stale` изучите изменения перед инкрементальной сборкой.

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot" --status
```

### Упаковка

По умолчанию пакет плагина включает исходный код. Вторая команда создаёт пакет с предварительно скомпилированным плагином для текущей настольной платформы. Проверьте его в новом проекте с той же сборкой движка. Сохраните пакет целиком, включая `Source/` с публичными заголовочными файлами и правилами сборки модулей и `Intermediate/` с входными файлами компоновщика.

```text
/ecu:build --plugin OrbitCheck --package
/ecu:build --plugin OrbitCheck --package --binary-only
```

Игра упаковывается отдельно. Замените карту из примера своей стартовой картой.

```text
/ecu:package-game Win64 Development --smoke /Game/Maps/Entry
```

[UE 5.9](../../COMPATIBILITY.md#repeat-the-unreal-check) · [--binary-only](../../skills/unreal-standards/references/plugin-packaging.md#binary-only-distribution)

<a name="agents"></a>

## Агенты и соглашения Unreal Engine

| ECU | Назначение |
| --- | --- |
| `ecu:ue-planner` | Планирует модули, распределение обязанностей и тесты |
| `ecu:ue-test-writer` | Пишет автоматические тесты до реализации функции |
| `ecu:ue-build-resolver` | Устраняет ошибки сборки минимальными изменениями |
| `ecu:ue-cpp-reviewer` | Независимо проверяет код C++ без редактирования |

Клиенты с переносимыми навыками получают инструкции для каждой роли. Общие навыки `unreal-standards` и `unreal-mcp` описывают соглашения и интеграцию с редактором. Пишите игровую логику на C++, используйте Python только в редакторе и сохраняйте ссылки из Blueprint при переименовании символов.

<a name="hooks"></a>

## Хуки и безопасность

Доверенные хуки проверяют контекст сеанса, защищают сгенерированные файлы и каталоги движка и могут форматировать C++ с помощью `clang-format`. По умолчанию переносимые навыки поставляются без хуков. Изучите встроенные интеграции клиента перед включением.

Сделайте резервную копию. Если в Windows x64 требуется восстановить один плагин с исходным кодом, убедитесь, что план восстановления затрагивает только этот плагин. Очистка цели сборки может затронуть другие модули. Не удаляйте для этого каталоги проекта `Binaries`, `Intermediate` или `Saved`.

[Дополнительные хуки](../installation.md#native-client-matrix) · [Win64 x64](../troubleshooting.md#recover-one-plugin-on-windows-x64)

<a name="settings"></a>

## Настройки и инструменты

| ECU | Назначение |
| --- | --- |
| `UE_ENGINE_DIR` | Корневой каталог движка, содержащий папку `Engine/` |
| `ECU_IN_EDITOR=1` / `0` | Ручной выбор режима работы в редакторе |
| `ECU_OFFLINE=1` | Отключение сетевых проверок обновлений |

Перед подготовкой сценария запуска просмотрите план сборки из корня репозитория. В списке скриптов есть средства создания каркаса плагина, проверки версий, анализа модулей и запуска тестов без интерфейса.

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot"
```

[Скрипты](../../README.md#helper-scripts) · [Совместимость](../../COMPATIBILITY.md)

<a name="troubleshooting"></a>

## Устранение неполадок

Если навыки не отображаются, проверьте область установки, перезапустите клиент и убедитесь, что хукам разрешено работать. Если сервер MCP недоступен, проверьте редактор, плагины и конфигурацию, а после перезапуска подключитесь заново. Если требуется подтверждение, перед повторной попыткой уточните, какое именно действие запрошено.

[Руководство по устранению неполадок](../troubleshooting.md) · [Unreal MCP](../../README.md#connect-the-unreal-mcp)

<a name="faq"></a>

## Частые вопросы

**Создаёт ли ECU новые Blueprint?**

Нет. ECU сохраняет существующие ссылки, реализует новую игровую логику на C++ и не создаёт новые Blueprint. Команда `/ecu:blueprint` по умолчанию работает только на чтение, а по явному запросу после предпросмотра и одобрения поддерживает правки одной области существующего Actor Blueprint.

**Какой идентификатор выбрать для Grok Build?**

Используйте `cursor` для редактора Grok Build или Cursor и `grok` для терминала.

**Где хранятся результаты сборки?**

Сохраните `Saved/ECU/BuildResult.json` до проверки входных и выходных данных в следующем сеансе. При обычном предварительном просмотре сборки файл результата и сценарий запуска не создаются.

<a name="contribute"></a>

## Участие в проекте и поддержка

Направляйте исправления перевода в ветку `dev`. Оставляйте команды и идентификаторы без изменений. Укажите клиент и проверенные шаги. Удалите из отчётов личные пути и данные проекта. Об уязвимостях сообщайте конфиденциально.

[Как внести вклад](../../CONTRIBUTING.md#your-first-pull-request) · [Сообщить об уязвимости](../../SECURITY.md) · [GitHub Issues](https://github.com/mrbusysky/ecu/issues/new/choose)

Независимый проект под лицензией MIT. Не связан с Epic Games или Anthropic. [MIT](../../LICENSE)
