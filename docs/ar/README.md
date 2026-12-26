<h1 align="center">
  <img src="../ecu-overview.svg" width="100%" alt="ECU لمحرك Unreal Engine — تطوير بلغة C++ وفحص للقراءة فقط وإنشاء مخططات Actor Blueprint وتعديلها بعد الموافقة" />
</h1>

<p align="center" lang="ar"><strong>خطّط مع وكيل البرمجة بالذكاء الاصطناعي لبناء إضافات Unreal Engine 5.9 ومنطق اللعب بلغة C++، ثم اختبر الشفرة وراجعها. شخّص مخططات Blueprint الموجودة في وضع القراءة فقط افتراضيًا. بناءً على طلب صريح وبعد المعاينة والموافقة، يمكنك إنشاء مخطط Actor Blueprint واحد أو تعديل نطاق واحد من مخطط موجود. يدعم ECU 22 عميلاً.</strong></p>

<p align="center">
  <a href="../../README.md" lang="en">English</a> ·
  <a href="../zh-CN/README.md" lang="zh-CN">简体中文</a> ·
  <a href="../zh-TW/README.md" lang="zh-TW">繁體中文</a> ·
  <a href="../ja-JP/README.md" lang="ja-JP">日本語</a> ·
  <a href="../vi-VN/README.md" lang="vi-VN">Tiếng&nbsp;Việt</a> ·
  <strong lang="ar">العربية</strong> ·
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
  <a href="../uk-UA/README.md" lang="uk-UA">Українська</a>
</p>

<p align="center">
  <a href="https://discord.gg/p5sjzMGJkx"><img src="https://img.shields.io/badge/Discord-ECU-5865F2?logo=discord&amp;logoColor=white" alt="Discord" /></a>
  <a href="https://www.npmjs.com/package/@mrbusysky/ecu"><img src="https://img.shields.io/npm/v/@mrbusysky/ecu" alt="ECU · npm" /></a>
  <a href="https://www.npmjs.com/package/@mrbusysky/ecu"><img src="https://img.shields.io/npm/dw/@mrbusysky/ecu?label=ECU&amp;logo=npm" alt="npm · ECU / 7d" /></a>
  <a href="#support"><img src="https://img.shields.io/badge/Support-ECU-F0A133?logo=githubsponsors&amp;logoColor=white" alt="دعم ECU" /></a>
</p>

<a name="start"></a>

## البدء السريع

تحتاج إلى Node.js بالإصدار 22 أو أحدث وإلى npm. لبناء شفرة C++ ثبّت أدوات البناء المتوافقة مع إصدار Unreal على Windows أو macOS أو Linux. يمكنك معاينة التثبيت والمحرر مغلق.

```sh
npx @mrbusysky/ecu@latest setup
```

اختر التطبيقات التي تستخدمها وراجع مسارات التثبيت قبل التأكيد. اتبع خطوات التسجيل التي تعرضها أداة التثبيت، ثم أعد تشغيل العميل وتحقق من الإصدار وأي مشكلات تظهر في التقرير.

```sh
npx @mrbusysky/ecu@latest status --offline
```

[المرجع الإنجليزي](../../README.md) · [التثبيت](../installation.md) · [التوافق](../../COMPATIBILITY.md) · [دليل استكشاف الأخطاء](../troubleshooting.md)

<a name="support"></a>

## الشركاء والرعاة

تموّل الرعاية اختبارات التوافق على مشاريع Unreal فعلية. إذا أردت مشاركة مشروع نموذجي أو المساعدة في الاختبار، فأخبرنا عبر Discord بالمنصة وإصدار المحرك والعميل الذي تستخدمه.

[دعم ECU](../../SPONSORING.md) · [Patreon](https://www.patreon.com/cw/mrbusysky) · [Buy Me a Coffee](https://buymeacoffee.com/mrsky) · [Discord](https://discord.gg/p5sjzMGJkx)

[العملاء المدعومون](#clients) · [التثبيت والتحديث](#installation) · [المحرر وUnreal MCP](#mcp) · [إضافتك الأولى](#first-plugin) · [مسارات العمل](#workflows) · [بناء مشروع أو إضافة](#build) · [الوكلاء وقواعد Unreal](#agents) · [الخطافات وإجراءات الأمان](#hooks) · [الإعدادات والأدوات](#settings) · [استكشاف الأخطاء وإصلاحها](#troubleshooting) · [الأسئلة الشائعة](#faq) · [المساهمة والدعم](#contribute)

<a name="clients"></a>

## العملاء المدعومون

| نوع التكامل | العملاء ومعرّفات التثبيت |
| --- | --- |
| إضافات مُدارة | Claude Code (`claude`), Codex (`codex`), Antigravity (`antigravity`) |
| حزم اختيارية | Kimi Code (`kimi`), Gemini CLI (`gemini`), CodeBuddy (`codebuddy`), Qoder (`qoder`) |
| خطافات اختيارية | Grok Build editor / Cursor (`cursor`), OpenCode (`opencode`), GitHub Copilot (`copilot`), Grok Build terminal (`grok`), Qwen Code (`qwen`), Mistral Vibe (`mistral-vibe`), Hermes Agent (`hermes`), OpenClaw (`openclaw`), Kiro (`kiro`), Pi Coding Agent (`pi`) |
| مهارات فقط | Zed (shared Agent Skills) (`zed`), JoyCode (`joycode`), AdaL (`adal`), Trae (`trae`), DeepSeek Harness (`deepseek`) |

اختر طريقة تثبيت واحدة لكل عميل. يستبدل معالج التثبيت القائمة الحالية باختياراتك الجديدة. لإضافة عملاء مع الاحتفاظ باختياراتك الحالية، شغّل أمر المعاينة التالي من المجلد الرئيسي للمشروع.

```sh
npx @mrbusysky/ecu@latest install --target cursor,opencode --project . --dry-run
```

لا تحذف `--dry-run` إلا بعد مراجعة المعاينة. احذف `--project .` للتثبيت على مستوى حساب المستخدم. يحدد `--target all` الإضافات الثلاث المُدارة، ويحدد `--target portable` جميع العملاء التسعة عشر الذين يدعمون المهارات المحمولة. لا تفعّل `--native` إلا لعميل مدعوم في مشروع موثوق.

<a name="installation"></a>

## التثبيت والتحديث

إذا اخترت إدارة التثبيت من نسخة محلية للمستودع، فاحتفظ بها في مسار ثابت. راجع المعاينة قبل تنفيذ الأمر الأخير.

```sh
git clone https://github.com/mrbusysky/ecu.git
cd ecu
node cli/ecu.mjs doctor --offline
node cli/ecu.mjs setup --target all --offline --dry-run
```

```sh
node cli/ecu.mjs setup
```

عند التثبيت من أرشيف إصدار، قارن قيمة التحقق بالمدوّنة في `SHA256SUMS` قبل التثبيت. للتسجيل اليدوي استخدم `ecu-local` بدلاً من متجر الإضافات المُدار `ecu-managed`. اتبع تعليمات عميلك.

البحث التلقائي عن التحديثات معطّل افتراضياً. عاين التحديث واحفظ تعديلاتك المحلية واتبع خطوات إعادة تحميل الإضافات في العميل. إذا بقيت المهارات القديمة ظاهرة، فتحقق من وجود نسخة أخرى.

[GitHub Releases](../installation.md#install-from-a-github-release) · [ecu-managed](../installation.md#update-a-managed-installation) · [ecu-local](../../README.md#manual-checkout) · [المهارات المحمولة](../installation.md#portable-skills) · [DeepSeek Harness](../installation.md#deepseek-harness) · [DeepSeek + OpenCode](../../README.md#deepseek-with-opencode)

من مجلد ECU، عاين تثبيت [مهارات مشروع Unreal](../installation.md#unreal-project-skills) في `Skills/ECU/`. راجع المسارات قبل إزالة `--dry-run`. يبقى تثبيت العميل منفصلاً.

```sh
node cli/ecu.mjs install --unreal --project "path/to/project" --offline --dry-run
```

<a name="mcp"></a>

## المحرر وUnreal MCP

فعّل Unreal MCP ومجموعات الأدوات المطلوبة فقط. حزمة All Toolsets اختيارية. اختر عميلاً محدّثاً في Unreal Assistant لتوصيله بالمحرر تلقائياً. لا يطلب خادم MCP مصادقة، فأبقِه محلياً على 127.0.0.1 ولا تفتح منفذه للشبكة. أرسل طلباً واحداً في كل مرة وأعد استخدام نتائج اكتشاف الأدوات ما دام الاتصال قائماً.

استخدم الأدوات المتاحة مباشرةً أولًا. في وضع البحث، استدعِ `list_toolsets` عند الحاجة فقط. غياب هذه الأداة لا يعني أن المحرر مغلق.

- **Edit → Plugins → Unreal MCP**
- **Edit → Editor Preferences → Unreal Assistant**

إذا كنت تعمل من الطرفية، فشغّل الوكيل من المجلد الذي يحتوي على ملف `.uproject`. اضبط الاتصال مرة واحدة لكل مشروع قبل التشغيل. مع Claude Code أو Codex، نفّذ الأمر المناسب في وحدة تحكم المحرر.

| العميل | Unreal Engine |
| --- | --- |
| Claude Code | `ModelContextProtocol.GenerateClientConfig ClaudeCode` → `.mcp.json` |
| Codex | `ModelContextProtocol.GenerateClientConfig Codex` → `.codex/config.toml` |
| Antigravity | Manage MCP Servers → View raw config |

ينشئ Codex ملف `.codex/config.toml` فقط إذا لم يكن موجوداً. احتفظ بالإعدادات الحالية. في Antigravity افتح نص الإعدادات وأضف المدخل التالي ضمن `mcpServers`.

```text
"unreal-mcp": { "serverUrl": "http://127.0.0.1:8000/mcp" }
```

### التحقق من الإعداد

| العميل | التشخيص | التخطيط |
| --- | --- | --- |
| Claude Code | `/ecu:doctor` | `/ecu:plan` |
| Codex | `$ecu:doctor` | `$ecu:plan` |
| Antigravity | `/ecu-doctor` | `/ecu-plan` |
| المهارات المحمولة | `ecu-doctor` | `ecu-plan` |

اطلب من العميل تشغيل المهارة باسمها. يشمل التشخيص المشروع والمحرك وأدوات البناء واتصال MCP. في Codex راجع الخطافات في `/hooks` واستخدم `$ecu:install-agents` لتثبيت الوكلاء. يتيح Claude Code الأمر `/ecu:install-rules` لتثبيت القواعد.

<a name="first-plugin"></a>

## إضافتك الأولى

**مثال على طلب**

> `/ecu:new-editor-plugin OrbitCheck` أضف إلى قائمة Tools خياراً يعرض الأنسجة التي لا تستخدمها أي مادة. اعرض الملفات التي تقترح تعديلها والاختبارات التي ستجريها وانتظر موافقتي قبل التعديل.

تحقق من بنية الوحدات والتبعيات وتعارض الأسماء. بعد الموافقة اكتب اختباراً آلياً يفشل قبل تنفيذ الميزة، ثم نفّذها وتأكد من تحميل الإضافة وعمل القائمة ونجاح الاختبارات. راجع الفروق قبل تسجيل التغييرات في Git.

<a name="workflows"></a>

## مسارات العمل

يعرض الجدول مسارات العمل البالغ عددها 42 بصيغة Claude Code. استبدل البادئة `/ecu:` بالبادئة `$ecu:` في Codex أو `/ecu-` في Antigravity أو `ecu-` للمهارات المحمولة. اطلب البناء وتحزيم اللعبة وفحص المواد صراحةً.

| الأمر | الوظيفة |
| --- | --- |
| `/ecu:doctor [folder]` | فحص بيئة العمل واقتراح حلول للمشكلات |
| `/ecu:plan <what>` | تخطيط الوحدات والاختبارات وانتظار الموافقة |
| `/ecu:new-editor-plugin <Name> [what]` | معاينة إضافة للمحرر أو لوقت التشغيل أو لكليهما ثم إنشاؤها |
| `/ecu:add-module <plugin> <Name> [Type] [LoadingPhase]` | إضافة وحدة وتحديث ملف الوصف |
| `/ecu:add-menu-button <where> <label>` | إضافة إجراء إلى قائمة أو شريط أدوات |
| `/ecu:add-editor-tab <Name>` | إنشاء علامة تبويب Slate قابلة للإرساء |
| `/ecu:add-details-customization <Type>` | تخصيص لوحة Details |
| `/ecu:add-settings-page <what>` | الإعدادات الشخصية في Editor Preferences والقيم الافتراضية المشتركة في Project Settings |
| `/ecu:add-asset-type <Name>` | تعريف نوع أصل ومصنع لإنشائه وبادئة لتسميته |
| `/ecu:add-commandlet <Name>` | معاينة معالجة دفعة من المهام دون واجهة رسومية |
| `/ecu:add-mcp-toolset <what>` | إتاحة عمليات الإضافة عبر Unreal MCP |
| `/ecu:add-replicated-feature <what>` | مزامنة البيانات عبر الشبكة والتحقق من الطلبات على الخادم |
| `/ecu:add-online-service <feature> [service]` | دمج تسجيل الدخول أو الجلسات أو الإنجازات |
| `/ecu:add-dedicated-server [platform]` | التحقق من دعم الخادم المخصص وعزل شفرته |
| `/ecu:add-backend-service <feature> [provider]` | اختيار مزوّد خدمة وتخطيط اختبارات دون اتصال |
| `/ecu:editor-script <task> [folder]` | معاينة معالجة دفعة من المهام بلغة Python داخل المحرر فقط |
| `/ecu:blueprint [object-path] <question>` | يتتبّع التنفيذ وتدفّق البيانات في وضع القراءة فقط افتراضيًا. بطلب صريح منفصل وبعد المعاينة والموافقة، يعدّل نطاقًا واحدًا من مخطط Actor Blueprint موجود أو ينشئ مخططًا واحدًا في مجلد تم التحقق منه، بالاسم المعتمد حرفيًا مع البادئة `BP_` ومن دون الكتابة فوق أي أصل موجود. |
| `/ecu:review-blueprint-creation <question>` | يراجع اسم Actor Blueprint ووجهته وشروط الحفظ من السجلات المقدمة فقط. |
| `/ecu:trace-blueprint-branches <question>` | يتتبع فروع Blueprint ويقارن قيم النسخ من السجلات المقدمة فقط. |
| `/ecu:review-blueprint-undo-redo <question>` | يراجع نتائج التراجع والإعادة في Blueprint قبل التجميع وبعده استنادًا إلى السجلات المقدمة فقط، من دون تغيير حالة المحرر. |
| `/ecu:diagnose-missing-assets [asset path] <question>` | يتتبّع الأصل المفقود أو المحمّل بشكل غير صحيح من مرجعه في المصدر إلى موضع استخدامه وقت التشغيل دون تعديل المشروع. |
| `/ecu:review-game-features <question>` | يراجع تبعيات إضافات Game Feature الاختيارية وكيفية إضافة المكوّنات وإزالتها استنادًا إلى السجلات المقدمة فقط، من دون تغيير المشروع. |
| `/ecu:review-level-switches <question>` | يقارن القيم الحالية في المحرّر بالقيم المحفوظة، ويوضّح ما قد يضيع من تعديلات غير محفوظة عند تبديل المستوى أو إعادة تحميله أو إنشاء مستوى جديد، من دون تغيير حالة المحرّر. |
| `/ecu:trace-ability <question>` | يستند إلى السجلات الموجودة لتشخيص مشكلات منح القدرات وتفعيلها وتكلفتها وفترات الانتظار والتنبؤ من جانب العميل في نظام GAS، من دون تفعيل أي قدرة أو تغيير حالة اللعبة. |
| `/ecu:trace-mass-smart-objects <question>` | يفحص التحديثات التي تُجريها معالجات Mass Entity ومزامنة البيانات من Mass إلى Actor وحجز خانات Smart Object بالاعتماد على السجلات المقدمة فقط، من دون تغيير المشروع. |
| `/ecu:trace-pcg <question>` | يعتمد فقط على السجلات التي توفّرها لتشخيص أسباب غياب مخرجات مخطط PCG في Unreal أو اختلافها أو بطء توليدها عبر الخلايا. لا يعيد توليد المحتوى. |
| `/ecu:check-generated-layout <question>` | يفحص من السجلات التي توفّرها فقط إمكان تكرار توليد المستوى بالتخطيط نفسه، ويتحقق بشكل مستقل من إمكانية الوصول إلى المخارج المطلوبة. لا يعيد تشغيل المولّد. |
| `/ecu:trace-animation <question>` | يعتمد فقط على المخططات أو سجلات وضعيات العظام التي توفّرها لتشخيص سبب عدم تحرّك العظام المعنيّة رغم تشغيل المونتاج. لا يستعلم من المحرّر ولا يصدّر منه أي مخطط. |
| `/ecu:inspect-material-shaders <question>` | يفحص ربط المواد بالمجسّمات وتوصيلات المخطط ويحدّد أيّ قيم موروثة استُبدلت بقيم محلية، اعتمادًا على السجلات التي توفّرها فقط. يميّز بين إحصاءات المظلّلات وزمن التنفيذ المقاس على وحدة معالجة الرسومات (GPU). لا يغيّر حالة المحرّر أو المعاينة. |
| `/ecu:trace-gameplay-ui <question>` | يتتبّع التركيز وتوجيه الإدخال وتكرار استدعاء دوال ردّ النداء والقيم المعروضة بشكل خاطئ في واجهات اللعب المبنية باستخدام UMG وSlate وCommonUI، من دون تغيير اللعبة أو المحرّر. |
| `/ecu:fab <question>` | يبحث عن المنتجات والبائعين في Fab وعن الأصول في مكتبتك. يقارن أسعار التراخيص ومدى التوافق ويشرح حالة الاستيراد المسجّلة دون تنزيل أي ملفات. عند طلب استيراد محتوى محدد، يعرض التفاصيل أولًا وينتظر موافقتك قبل التنزيل. |
| `/ecu:fix-crash <symptom or report>` | مطابقة بيانات الانهيار مع النسخة المبنية وإعادة إنتاج العطل |
| `/ecu:profile <scenario and metric>` | مقارنة قياسات أداء قابلة للتكرار |
| `/ecu:upgrade-engine <current> to <target>` | فحص التوافق والتخطيط لترقية آمنة للمحرك |
| `/ecu:build [--project <path>] [--target <name>] [--plugin <name>] [--mode <operation>] [--package] [--no-reopen]` | تحديد الهدف وبناؤه أو إعداد ملف التشغيل |
| `/ecu:validate-content <scope>` | تشغيل أدوات التحقق الحالية المكتوبة بلغة C++ على الأصول |
| `/ecu:package-game Win64 Development [--smoke <map>]` | إنشاء أرشيف للعبة مع خيار اختبار خريطة بدء التشغيل |
| `/ecu:test [filter]` | تشغيل الاختبارات الآلية في المحرر أو دون واجهة رسومية |
| `/ecu:review [base or files]` | مراجعة التغييرات بشكل مستقل وترتيب الملاحظات حسب الخطورة |
| `/ecu:fix-bug <what goes wrong>` | إعادة إنتاج الخلل باختبار والتحقق من الإصلاح |
| `/ecu:refactor <what>` | إعادة تنظيم الشفرة مع الحفاظ على السلوك |
| `/ecu:refactor-clean [scope]` | حذف الشفرة التي تأكد عدم استخدامها بعد الموافقة فقط |

<a name="build"></a>

## بناء مشروع أو إضافة

يمكن استخدام Live Coding لبعض التعديلات داخل أجسام الدوال. أغلق المحرر عند تغيير ملفات الترويسة أو بيانات الانعكاس أو `Build.cs` أو `.uplugin` أو إضافة وحدات أو إضافات جديدة. تحقق من `Version` و`VersionName` قبل بناء تحديث الإضافة.

تنتهي جلسة لوحة المساعد عند إغلاق المحرر. احفظ عملك وراجع الهدف ثم أغلق المحرر بنفسك وشغّل ملف التشغيل المُعدّ. افتح المشروع مجدداً للتحقق من النتيجة. إعداد ملف التشغيل وحده لا يُجري عملية بناء.

| OS | `Saved/ECU/` |
| --- | --- |
| Windows | `ECUBuild.bat` |
| macOS | `ECUBuild.command` |
| Linux | `ECUBuild.sh` |

عند العمل من الطرفية، أكّد الإجراء قبل إغلاق المحرر. استخدم `--no-reopen` لإبقائه مغلقاً. استبدل الهدف والمسارات في الأمثلة بما يطابق مشروعك.

| الوظيفة | الأمر |
| --- | --- |
| إعادة توليد ملفات بيئة التطوير دون بناء | `/ecu:build --mode regenerate` |
| إعادة توليد الملفات ثم البناء | `/ecu:build --target PilotEditor --mode regenerate-build` |

### التحقق من البناء بعد أول تشغيل

نفّذ الأمر من المجلد الرئيسي لمستودع ECU باستخدام خيارات البناء الأصلية. لا يعيد فحص الحالة بناء المشروع ولا يكتب في `Saved/ECU/`. إذا ظهرت نتيجة `stale`، راجع الفروق قبل إجراء بناء تزايدي.

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot" --status
```

### تحزيم الإضافات والألعاب

تتضمن حزمة الإضافة الشفرة المصدرية افتراضياً. ينشئ الأمر الثاني حزمة مسبقة البناء لمنصة سطح المكتب الحالية. اختبرها في مشروع جديد يستخدم نسخة المحرك نفسها. احتفظ بكامل الحزمة، بما فيها `Source/` للترويسات العامة وقواعد الوحدات و`Intermediate/` لمدخلات أداة الربط.

```text
/ecu:build --plugin OrbitCheck --package
/ecu:build --plugin OrbitCheck --package --binary-only
```

تحزيم اللعبة عملية مستقلة. استبدل خريطة المثال بخريطة بدء تشغيل لعبتك.

```text
/ecu:package-game Win64 Development --smoke /Game/Maps/Entry
```

[UE 5.9](../../COMPATIBILITY.md#repeat-the-unreal-check) · [--binary-only](../../skills/unreal-standards/references/plugin-packaging.md#binary-only-distribution)

<a name="agents"></a>

## الوكلاء وقواعد Unreal

| ECU | الوظيفة |
| --- | --- |
| `ecu:ue-planner` | تصميم الوحدات وتحديد المسؤوليات والاختبارات |
| `ecu:ue-test-writer` | كتابة الاختبارات الآلية قبل التنفيذ |
| `ecu:ue-build-resolver` | معالجة أخطاء البناء بأقل تغيير ممكن |
| `ecu:ue-cpp-reviewer` | مراجعة شفرة C++ بشكل مستقل دون تعديلها |

يحصل مستخدمو المهارات المحمولة على أدلة للأدوار. تشرح المهارتان المشتركتان `unreal-standards` و`unreal-mcp` قواعد العمل والتكامل مع المحرر. اكتب منطق اللعب بلغة C++، واقصر استخدام Python على المحرر، وحافظ على مراجع Blueprint عند تغيير أسماء الرموز.

<a name="hooks"></a>

## الخطافات وإجراءات الأمان

تفحص الخطافات الموثوقة سياق الجلسة وتحمي الملفات المولّدة ومجلدات المحرك، ويمكنها تنسيق شفرة C++ باستخدام `clang-format`. لا تفعّل المهارات المحمولة الخطافات تلقائياً. راجع التكاملات الخاصة بالعميل قبل تفعيلها.

احتفظ بنسخة احتياطية. لاستعادة إضافة واحدة من مصدرها على Windows x64، راجع معاينة الاستعادة لتلك الإضافة وحدها. قد يؤثر تنظيف هدف البناء في وحدات أخرى. تجنّب حذف مجلدات المشروع `Binaries` أو `Intermediate` أو `Saved` كحل سريع.

[خطافات اختيارية](../installation.md#native-client-matrix) · [Win64 x64](../troubleshooting.md#recover-one-plugin-on-windows-x64)

<a name="settings"></a>

## الإعدادات والأدوات

| ECU | الوظيفة |
| --- | --- |
| `UE_ENGINE_DIR` | المجلد الجذر للمحرك الذي يحتوي على `Engine/` |
| `ECU_IN_EDITOR=1` / `0` | تجاوز الكشف التلقائي عن العمل داخل المحرر |
| `ECU_OFFLINE=1` | تعطيل البحث عن تحديثات عن بُعد |

عاين البناء من المجلد الرئيسي للمستودع قبل إعداد ملف التشغيل. راجع قائمة البرامج النصية لإنشاء الهيكل الأولي وفحص الإصدارات وتحليل الوحدات وتشغيل الاختبارات دون واجهة رسومية.

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot"
```

[البرامج النصية](../../README.md#helper-scripts) · [التوافق](../../COMPATIBILITY.md)

<a name="troubleshooting"></a>

## استكشاف الأخطاء وإصلاحها

إذا لم تظهر المهارات، فتحقق من نطاق التثبيت وأعد تشغيل العميل وراجع أذونات الخطافات. إذا تعذر الوصول إلى MCP، فتحقق من المحرر والإضافات والإعدادات ثم أعد الاتصال بعد إعادة التشغيل. إذا بقي طلب موافقة معلقاً، فراجع الإجراء المطلوب بدقة قبل المحاولة مجدداً.

[دليل استكشاف الأخطاء](../troubleshooting.md) · [Unreal MCP](../../README.md#connect-the-unreal-mcp)

<a name="faq"></a>

## الأسئلة الشائعة

**هل ينشئ ECU مخططات Blueprint؟**

نعم. يفحص `/ecu:blueprint` المخططات الموجودة في وضع القراءة فقط افتراضيًا. يمكنك تقديم طلب صريح منفصل لإنشاء مخطط Actor Blueprint واحد أو لتعديل نطاق واحد من مخطط موجود. تتطلب كل عملية معاينة وموافقة قبل الكتابة. عند الإنشاء، يتحقق ECU من وجود المجلد وإمكانية الكتابة فيه ويستخدم الاسم المعتمد بالضبط، بدءًا بالبادئة `BP_`. إذا كان الاسم مستخدمًا، يتوقف من دون الكتابة فوق الأصل الموجود. يحافظ ECU على المراجع الحالية ويستخدم C++ افتراضيًا لمنطق اللعب ولا يتيح أي عناصر C++ إضافية لمخططات Blueprint.

**ما الهدف المناسب عند استخدام Grok Build؟**

استخدم `cursor` للمحرر أو لتطبيق Cursor و`grok` للطرفية.

**أين تحفظ نتائج البناء؟**

احتفظ بملف `Saved/ECU/BuildResult.json` حتى تتحقق الجلسة التالية من المدخلات والمخرجات. لا تنشئ المعاينة الافتراضية نتيجة بناء أو ملف تشغيل.

<a name="contribute"></a>

## المساهمة والدعم

أرسل تصحيحات الترجمة إلى فرع `dev`. أبقِ الأوامر والمعرّفات كما هي واذكر العميل والخطوات التي اختبرتها. احذف المسارات الخاصة وبيانات المشروع من التقارير وأبلغ عن المشكلات الأمنية بشكل خاص.

[المساهمة](../../CONTRIBUTING.md#your-first-pull-request) · [الإبلاغ عن ثغرة](../../SECURITY.md) · [GitHub Issues](https://github.com/mrbusysky/ecu/issues/new/choose)

مشروع مستقل بترخيص MIT لا يتبع Epic Games أو Anthropic. [MIT](../../LICENSE)
