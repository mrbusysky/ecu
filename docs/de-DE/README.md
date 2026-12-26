<h1 align="center">
  <img src="../ecu-overview.svg" width="100%" alt="ECU für Unreal Engine – C++-Entwicklung, schreibgeschützte Blueprint-Prüfung sowie Erstellen und Bearbeiten von Actor-Blueprints nach Freigabe" />
</h1>

<p align="center" lang="de-DE"><strong>Bei ECU steht die Entwicklung in C++ für Unreal Engine 5.9 im Mittelpunkt. Plane, kompiliere, teste und prüfe mit deinem KI-Programmieragenten Plugins und Gameplay-Code. Die Blueprint-Diagnose ist standardmäßig schreibgeschützt. Auf ausdrücklichen Wunsch erstellt ECU nach Vorschau und Freigabe einen Actor-Blueprint oder bearbeitet einen einzelnen Bereich eines vorhandenen Actor-Blueprints. ECU unterstützt 22 Clients.</strong></p>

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
  <strong lang="de-DE">Deutsch</strong> ·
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
  <a href="#support"><img src="https://img.shields.io/badge/Support-ECU-F0A133?logo=githubsponsors&amp;logoColor=white" alt="ECU unterstützen" /></a>
</p>

<a name="start"></a>

## Schnellstart

Du brauchst Node.js 22 oder neuer und npm. Zum Kompilieren von C++ benötigst du die für deine Unreal-Version passende Toolchain unter Windows, macOS oder Linux. Für die Installationsvorschau kann der Editor geschlossen bleiben.

```sh
npx @mrbusysky/ecu@latest setup
```

Wähle deine Clients aus und prüfe die Zielpfade, bevor du bestätigst. Folge den angezeigten Schritten zur Registrierung, starte deinen Client neu und prüfe die Version und mögliche Fehlermeldungen.

```sh
npx @mrbusysky/ecu@latest status --offline
```

[Englische Referenz](../../README.md) · [Installation](../installation.md) · [Kompatibilität](../../COMPATIBILITY.md) · [Hilfe zur Fehlerbehebung](../troubleshooting.md)

<a name="support"></a>

## Partner und Sponsoren

Sponsoring finanziert Kompatibilitätstests mit realen Unreal-Projekten. Wenn du ein Beispielprojekt beisteuern oder beim Testen helfen möchtest, nenne uns auf Discord deine Plattform, die Engine-Version und deinen Client.

[ECU unterstützen](../../SPONSORING.md) · [Patreon](https://www.patreon.com/cw/mrbusysky) · [Buy Me a Coffee](https://buymeacoffee.com/mrsky) · [Discord](https://discord.gg/p5sjzMGJkx)

[Unterstützte Clients](#clients) · [Installation und Updates](#installation) · [Editor und Unreal MCP](#mcp) · [Dein erstes Plugin](#first-plugin) · [Arbeitsabläufe](#workflows) · [Projekt oder Plugin kompilieren](#build) · [Agenten und Unreal-Konventionen](#agents) · [Hooks und Sicherheit](#hooks) · [Einstellungen und Werkzeuge](#settings) · [Fehlerbehebung](#troubleshooting) · [Häufige Fragen](#faq) · [Mitwirken und Hilfe](#contribute)

<a name="clients"></a>

## Unterstützte Clients

| Integration | Clients und Ziel-IDs |
| --- | --- |
| Verwaltete Plugins | Claude Code (`claude`), Codex (`codex`), Antigravity (`antigravity`) |
| Optionale Pakete | Kimi Code (`kimi`), Gemini CLI (`gemini`), CodeBuddy (`codebuddy`), Qoder (`qoder`) |
| Optionale Hooks | Grok Build editor / Cursor (`cursor`), OpenCode (`opencode`), GitHub Copilot (`copilot`), Grok Build terminal (`grok`), Qwen Code (`qwen`), Mistral Vibe (`mistral-vibe`), Hermes Agent (`hermes`), OpenClaw (`openclaw`), Kiro (`kiro`), Pi Coding Agent (`pi`) |
| Nur Skills | Zed (shared Agent Skills) (`zed`), JoyCode (`joycode`), AdaL (`adal`), Trae (`trae`), DeepSeek Harness (`deepseek`) |

Wähle für jeden Client genau eine Installationsmethode. Der Installationsassistent ersetzt die bisherige Auswahl. Wenn du weitere Clients hinzufügen und die bisherigen behalten möchtest, starte im Stammverzeichnis des Projekts diesen Probelauf.

```sh
npx @mrbusysky/ecu@latest install --target cursor,opencode --project . --dry-run
```

Entferne `--dry-run` erst nach Prüfung der Vorschau. Lass `--project .` weg, wenn die Installation für dein Benutzerkonto gelten soll. Mit `--target all` wählst du die drei verwalteten Plugins, mit `--target portable` alle 19 portablen Ziele. Aktiviere `--native` nur für unterstützte Clients in vertrauenswürdigen Projekten.

<a name="installation"></a>

## Installation und Updates

Für eine verwaltete Installation aus einer lokalen Kopie des Repositorys brauchst du einen dauerhaften Speicherort für diese Kopie. Prüfe die Vorschau, bevor du den letzten Befehl ausführst.

```sh
git clone https://github.com/mrbusysky/ecu.git
cd ecu
node cli/ecu.mjs doctor --offline
node cli/ecu.mjs setup --target all --offline --dry-run
```

```sh
node cli/ecu.mjs setup
```

Wenn du ein Release-Archiv verwendest, vergleiche seine Prüfsumme vor der Installation mit dem Eintrag in `SHA256SUMS`. Zur manuellen Registrierung dient der Marktplatz `ecu-local`, für die verwaltete Installation `ecu-managed`. Folge der Anleitung für deinen Client.

Die automatische Suche nach Updates ist standardmäßig deaktiviert. Prüfe die Update-Vorschau, sichere lokale Änderungen und folge den Schritten zur Aktualisierung des Clients. Falls weiterhin alte Skills erscheinen, prüfe, ob ECU zweimal installiert ist.

[GitHub Releases](../installation.md#install-from-a-github-release) · [ecu-managed](../installation.md#update-a-managed-installation) · [ecu-local](../../README.md#manual-checkout) · [Portable Skills](../installation.md#portable-skills) · [DeepSeek Harness](../installation.md#deepseek-harness) · [DeepSeek + OpenCode](../../README.md#deepseek-with-opencode)

Prüfe im ECU-Verzeichnis die Installation der [Unreal-Projektskills](../installation.md#unreal-project-skills) unter `Skills/ECU/`. Entferne `--dry-run` erst nach der Pfadprüfung. Die Clientinstallation bleibt getrennt.

```sh
node cli/ecu.mjs install --unreal --project "path/to/project" --offline --dry-run
```

<a name="mcp"></a>

## Editor und Unreal MCP

Aktiviere im Editor Unreal MCP und die benötigten Toolsets. All Toolsets ist optional. Wähle in Unreal Assistant einen aktuellen Client aus. Das Panel verbindet ihn automatisch mit dem Editor. Der MCP-Server lauscht ohne Authentifizierung auf 127.0.0.1. Gib den Port nicht im Netzwerk frei. Nur die Hauptsitzung sollte MCP-Aufrufe ausführen, jeweils einen nach dem anderen. Nutze die Ergebnisse der Werkzeugerkennung erneut, solange die Verbindung besteht.

Verwende zuerst die direkt verfügbaren Werkzeuge. Rufe `list_toolsets` im Suchmodus nur bei Bedarf auf. Fehlt dieses Werkzeug, kann der Editor trotzdem laufen.

- **Edit → Plugins → Unreal MCP**
- **Edit → Editor Preferences → Unreal Assistant**

Wenn du ein Terminal verwendest, starte den Agenten im Ordner mit der Datei `.uproject`. Richte die Verbindung vorher einmal pro Projekt ein. Führe für Claude Code oder Codex den jeweiligen Befehl in der Konsole des Editors aus.

| Client | Unreal Engine |
| --- | --- |
| Claude Code | `ModelContextProtocol.GenerateClientConfig ClaudeCode` → `.mcp.json` |
| Codex | `ModelContextProtocol.GenerateClientConfig Codex` → `.codex/config.toml` |
| Antigravity | Manage MCP Servers → View raw config |

Codex erstellt `.codex/config.toml` nur, wenn die Datei noch nicht existiert. Behalte vorhandene Einstellungen bei. Öffne in Antigravity die Konfiguration als Text und füge unter `mcpServers` den folgenden Eintrag hinzu.

```text
"unreal-mcp": { "serverUrl": "http://127.0.0.1:8000/mcp" }
```

### Einrichtung prüfen

| Client | Diagnose | Planung |
| --- | --- | --- |
| Claude Code | `/ecu:doctor` | `/ecu:plan` |
| Codex | `$ecu:doctor` | `$ecu:plan` |
| Antigravity | `/ecu-doctor` | `/ecu-plan` |
| Portable Skills | `ecu-doctor` | `ecu-plan` |

Bei portablen Skills gibst du dem Client den Namen des auszuführenden Skills an. Die Diagnose prüft Projekt, Engine, Toolchain und MCP. Prüfe in Codex die Hooks unter `/hooks` und installiere die Agenten mit `$ecu:install-agents`. In Claude Code kannst du die Regeln mit `/ecu:install-rules` installieren.

<a name="first-plugin"></a>

## Dein erstes Plugin

**Beispielanfrage**

> `/ecu:new-editor-plugin OrbitCheck` Füge dem Menü Tools einen Eintrag hinzu, der alle Texturen auflistet, die kein Material verwendet. Zeige mir die geplanten Dateiänderungen und Tests. Warte vor dem Bearbeiten auf meine Freigabe.

Prüfe die Modulstruktur, die Abhängigkeiten und mögliche Namenskonflikte. Beginne nach der Freigabe des Plans mit einem automatisierten Test, der zunächst fehlschlägt. Implementiere die Funktion und prüfe, ob das Plugin geladen wird, das Menü funktioniert und alle Tests bestehen. Sieh dir die Änderungen vor dem Commit an.

<a name="workflows"></a>

## Arbeitsabläufe

Die folgenden 42 Arbeitsabläufe verwenden die Syntax von Claude Code. Ersetze `/ecu:` in Codex durch `$ecu:`, in Antigravity durch `/ecu-` und bei portablen Skills durch `ecu-`. Fordere den Build, das Erstellen des Spielpakets und die Materialprüfung ausdrücklich an.

| Befehl | Funktion |
| --- | --- |
| `/ecu:doctor [folder]` | Prüft Node.js, das Projekt, die Engine, die Build-Werkzeuge, Unreal MCP, clang-format und .gitignore und schlägt Lösungen vor. |
| `/ecu:plan <what>` | Fasst die Aufgabe zusammen, prüft das Projekt, plant Module und Arbeitsschritte, speichert den Plan und wartet auf deine Freigabe. |
| `/ecu:new-editor-plugin <Name> [what]` | Zeigt die Struktur eines Editor-, Runtime- oder gemischten Plugins. Nach deiner Freigabe erstellt, kompiliert, testet und prüft ECU das Plugin. |
| `/ecu:add-module <plugin> <Name> [Type] [LoadingPhase]` | Zeigt die geplanten Änderungen, fügt ein Editor- oder Runtime-Modul hinzu und aktualisiert den Plugin-Deskriptor. |
| `/ecu:add-menu-button <where> <label>` | Ergänzt eine Aktion im Menü Tools, in der Werkzeugleiste oder im Menü des Content Browsers. |
| `/ecu:add-editor-tab <Name>` | Erstellt eine andockbare Registerkarte mit einem Slate-Panel und einem Menüeintrag zum Öffnen. |
| `/ecu:add-details-customization <Type>` | Passt das Details-Panel an und prüft zuvor, ob die Metadaten von UPROPERTY ausreichen. |
| `/ecu:add-settings-page <what>` | Legt persönliche Einstellungen in Editor Preferences oder gemeinsame Standardwerte in Project Settings an. |
| `/ecu:add-asset-type <Name>` | Definiert einen Asset-Typ mit Klasse, Asset-Definition, Factory und Namenspräfix. |
| `/ecu:add-commandlet <Name>` | Erstellt einen Stapelauftrag ohne grafische Oberfläche. Standardmäßig führt ECU einen Probelauf aus. |
| `/ecu:add-mcp-toolset <what>` | Ermöglicht es Agenten, Plugin-Funktionen über Unreal MCP aufzurufen. |
| `/ecu:add-replicated-feature <what>` | Implementiert replizierte Eigenschaften, Komponenten oder Server-RPCs. Prüft jede Anfrage auf dem Server und testet mit mehreren Spielern. |
| `/ecu:add-online-service <feature> [service]` | Bindet Dienste wie Anmeldung, Sitzungen und Cloud-Spielstände über das Online Subsystem ein. Fragt vor jeder Integration nach. |
| `/ecu:add-dedicated-server [platform]` | Prüft, ob sich ein dedizierter Server bauen lässt, plant ein Server-Target und trennt den Servercode für Windows und Linux ab. |
| `/ecu:add-backend-service <feature> [provider]` | Klärt, welches System dauerhafte Daten verwaltet, vergleicht Anbieter, kapselt die Anbindung und plant Offline-Tests. |
| `/ecu:editor-script <task> [folder]` | Zeigt eine Vorschau der Python-Stapelverarbeitung im Editor, erkennt Konflikte und prüft freigegebene Änderungen. |
| `/ecu:blueprint [object-path] <question>` | Verfolgt Ausführung und Datenfluss standardmäßig schreibgeschützt. Auf separaten ausdrücklichen Wunsch und nach Vorschau und Freigabe bearbeitet ECU einen Bereich eines bestehenden Actor-Blueprints oder erstellt genau einen Actor-Blueprint im geprüften Ordner. Der freigegebene Name mit dem Präfix `BP_` bleibt unverändert. ECU überschreibt keine Assets. |
| `/ecu:review-blueprint-creation <question>` | Prüft anhand der vorliegenden Angaben Namen, Ziel und Speichervoraussetzungen eines Actor Blueprints. |
| `/ecu:trace-blueprint-branches <question>` | Verfolgt Blueprint-Verzweigungen und vergleicht Instanzwerte anhand der bereitgestellten Daten. |
| `/ecu:review-blueprint-undo-redo <question>` | Prüft anhand der vorliegenden Aufzeichnungen die Ergebnisse von Undo und Redo im Blueprint vor und nach dem Kompilieren. Der Editor bleibt unverändert. |
| `/ecu:diagnose-missing-assets [asset path] <question>` | Verfolgt fehlende oder falsch geladene Assets von der ursprünglichen Referenz bis zur Verwendung zur Laufzeit, ohne das Projekt zu ändern. |
| `/ecu:review-game-features <question>` | Prüft ausschließlich anhand der bereitgestellten Aufzeichnungen die Abhängigkeiten optionaler Game-Feature-Plugins sowie das Hinzufügen und Entfernen von Komponenten bei Actors, ohne das Projekt zu ändern. |
| `/ecu:review-level-switches <question>` | Vergleicht aktuelle und gespeicherte Werte und zeigt, welche ungespeicherten Änderungen beim Wechseln, Neuladen oder Erstellen eines Levels verloren gehen könnten. Der Editor bleibt unverändert. |
| `/ecu:trace-ability <question>` | Prüft anhand vorhandener Protokolle die Vergabe und Aktivierung von Fähigkeiten im GAS, ihre Kosten und Abklingzeiten sowie die Vorhersage auf dem Client, ohne Fähigkeiten auszulösen oder den Spielzustand zu ändern. |
| `/ecu:trace-mass-smart-objects <question>` | Prüft nur anhand der bereitgestellten Aufzeichnungen die von Mass-Entity-Prozessoren vorgenommenen Aktualisierungen, die Synchronisierung von Mass zu Actors und die Reservierung von Smart-Object-Slots. Ändert das Projekt nicht. |
| `/ecu:trace-pcg <question>` | Untersucht nur anhand der bereitgestellten Aufzeichnungen, warum der PCG-Graph in Unreal Engine in einzelnen Zellen keine, widersprüchliche oder verspätete Ergebnisse liefert. Generiert keine Inhalte neu. |
| `/ecu:check-generated-layout <question>` | Prüft nur anhand der bereitgestellten Aufzeichnungen getrennt, ob die Levelgenerierung reproduzierbar ist und ob alle erforderlichen Ausgänge erreichbar sind. Wiederholt die Generierung nicht. |
| `/ecu:trace-animation <question>` | Untersucht nur anhand der bereitgestellten Graphen und Posendaten, warum sich die erwarteten Knochen beim Abspielen einer Animationsmontage nicht bewegen. Fragt den Editor nicht ab und exportiert keine Graphen. |
| `/ecu:inspect-material-shaders <question>` | Prüft auf ausdrückliche Anfrage Materialzuweisungen, überschriebene Parameter und Verbindungen im Graphen ausschließlich anhand der bereitgestellten Daten. Unterscheidet Shader-Statistiken von der gemessenen GPU-Zeit. Lässt den Editor und nicht gespeicherte Vorschauen unverändert. |
| `/ecu:trace-gameplay-ui <question>` | Untersucht Fokus, Eingabeweiterleitung, mehrfach ausgelöste Callbacks und falsche Anzeigewerte in UMG, Slate und CommonUI, ohne Spiel oder Editor zu verändern. |
| `/ecu:fab <question>` | Durchsucht Fab und deine Bibliothek, findet Anbieter, vergleicht Lizenzpreise und Kompatibilität und erklärt den protokollierten Importstatus, ohne etwas herunterzuladen. Auf ausdrücklichen Wunsch zeigt ECU die Importoptionen für den ausgewählten Inhalt und wartet vor dem Download auf deine Freigabe. |
| `/ecu:fix-crash <symptom or report>` | Ordnet den Absturzbericht dem richtigen Build zu, reproduziert den Fehler und testet eine gezielte Korrektur. |
| `/ecu:profile <scenario and metric>` | Vergleicht wiederholbare Leistungsmessungen und kennzeichnet nicht eindeutige Ergebnisse. |
| `/ecu:upgrade-engine <current> to <target>` | Prüft Kompatibilität, Build-Targets und Wiederherstellungsmöglichkeiten. Die erste Analyse lässt das Projekt unverändert. |
| `/ecu:build [--project <path>] [--target <name>] [--plugin <name>] [--mode <operation>] [--package] [--no-reopen]` | Wählt Projekt und Build-Target aus, startet den Build oder bereitet ein Startskript vor. Erstellt auf Wunsch ein Plugin-Paket aus einer isolierten Kopie. |
| `/ecu:validate-content <scope>` | Führt vorhandene C++-Validatoren für die angegebenen Assets aus und zeigt Lücken in der Prüfung. |
| `/ecu:package-game Win64 Development [--smoke <map>]` | Erstellt ein neues Spielarchiv und prüft auf Wunsch die Startkarte. |
| `/ecu:test [filter]` | Führt automatisierte Tests im Editor oder ohne grafische Oberfläche aus und meldet jedes Ergebnis. Im zweiten Fall kann ECU die genaue Liste erwarteter Tests abgleichen. |
| `/ecu:review [base or files]` | Prüft Änderungen unabhängig, stuft die Befunde nach Schweregrad ein und wiederholt die Prüfung, bis alle kritischen und schwerwiegenden Probleme behoben sind. |
| `/ecu:fix-bug <what goes wrong>` | Reproduziert den Fehler mit einem fehlschlagenden Test, nimmt die kleinste nötige Änderung vor und prüft die Korrektur. |
| `/ecu:refactor <what>` | Strukturiert den Code in kleinen, getesteten Schritten um und bewahrt sein Verhalten. Verwendet bei Umbenennungen CoreRedirects. |
| `/ecu:refactor-clean [scope]` | Findet ungenutzten Code und überflüssige Dateien, begründet die Auswahl und entfernt nur, was du freigibst. |

<a name="build"></a>

## Projekt oder Plugin kompilieren

Mit Live Coding lassen sich manche Änderungen im Funktionsrumpf übernehmen. Schließe den Editor bei Änderungen an Headern, am Reflexionssystem, an `Build.cs` oder `.uplugin` sowie für neue Module oder Plugins. Prüfe `Version` und `VersionName`, bevor du ein Plugin-Update kompilierst.

Beim Schließen des Editors endet die Sitzung im Panel. Speichere deine Arbeit, prüfe das Build-Target, schließe den Editor selbst und führe das vorbereitete Startskript aus. Öffne das Projekt erneut, um das Ergebnis zu prüfen. Das Vorbereiten des Skripts startet noch keinen Build.

| OS | `Saved/ECU/` |
| --- | --- |
| Windows | `ECUBuild.bat` |
| macOS | `ECUBuild.command` |
| Linux | `ECUBuild.sh` |

Bestätige beim Arbeiten im Terminal das Schließen des Editors. Mit `--no-reopen` bleibt er geschlossen. Ersetze das Build-Target und die Pfade in den Beispielen durch die Werte deines Projekts.

| Funktion | Befehl |
| --- | --- |
| IDE-Dateien ohne Kompilierung neu erzeugen | `/ecu:build --mode regenerate` |
| Dateien neu erzeugen und kompilieren | `/ecu:build --target PilotEditor --mode regenerate-build` |

### Vorhandenen Build nach dem ersten Start prüfen

Führe diesen Befehl mit den ursprünglichen Build-Optionen im Stammverzeichnis deiner lokalen ECU-Kopie aus. Die Statusprüfung startet keinen Build und schreibt nichts nach `Saved/ECU/`. Wenn sie `stale` meldet, prüfe die Unterschiede vor einem inkrementellen Build.

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot" --status
```

### Pakete erstellen

Standardmäßig enthält das Plugin-Paket den Quellcode. Der zweite Befehl erzeugt ein vorkompiliertes Plugin für die aktuelle Desktop-Plattform. Teste es in einem neuen Projekt mit demselben Engine-Build. Behalte das vollständige Paket einschließlich `Source/` für öffentliche Header und Modulregeln sowie `Intermediate/` für die Eingabedateien des Linkers.

```text
/ecu:build --plugin OrbitCheck --package
/ecu:build --plugin OrbitCheck --package --binary-only
```

Erstelle das Spielpaket separat. Ersetze die Beispielkarte durch die Startkarte deines Spiels.

```text
/ecu:package-game Win64 Development --smoke /Game/Maps/Entry
```

[UE 5.9](../../COMPATIBILITY.md#repeat-the-unreal-check) · [--binary-only](../../skills/unreal-standards/references/plugin-packaging.md#binary-only-distribution)

<a name="agents"></a>

## Agenten und Unreal-Konventionen

| ECU | Funktion |
| --- | --- |
| `ecu:ue-planner` | Plant Module, Zuständigkeiten und Tests |
| `ecu:ue-test-writer` | Schreibt automatisierte Tests vor der Implementierung |
| `ecu:ue-build-resolver` | Behebt Build-Fehler mit minimalen Änderungen |
| `ecu:ue-cpp-reviewer` | Prüft C++-Code unabhängig und ohne Dateien zu bearbeiten |

Clients mit portablen Skills erhalten Leitfäden für die einzelnen Rollen. Die gemeinsamen Skills `unreal-standards` und `unreal-mcp` behandeln Konventionen und die Editor-Integration. Schreibe die Spiellogik in C++, verwende Python nur im Editor und erhalte beim Umbenennen von Symbolen die Referenzen in Blueprints.

<a name="hooks"></a>

## Hooks und Sicherheit

Freigegebene Hooks prüfen den Sitzungskontext, schützen generierte Dateien und Engine-Verzeichnisse und können C++-Code mit `clang-format` formatieren. Portable Skills enthalten standardmäßig keine Hooks. Prüfe native Integrationen, bevor du sie aktivierst.

Erstelle eine Sicherungskopie. Wenn du unter Windows x64 ein einzelnes Plugin mit Quellcode wiederherstellen willst, prüfe die Vorschau. Der Vorgang darf nur den Ordner Intermediate/Build/Win64/x64 dieses Plugins betreffen. Eine Bereinigung des gesamten Build-Targets kann andere Module betreffen. Lösche niemals die Projektordner `Binaries`, `Intermediate` oder `Saved`, um Schritte zu überspringen.

[Optionale Hooks](../installation.md#native-client-matrix) · [Win64 x64](../troubleshooting.md#recover-one-plugin-on-windows-x64)

<a name="settings"></a>

## Einstellungen und Werkzeuge

| ECU | Funktion |
| --- | --- |
| `UE_ENGINE_DIR` | Stammverzeichnis der Engine, das `Engine/` enthält. Öffne nach einer Pfadänderung ein neues Terminal und wiederhole die Diagnose. |
| `ECU_IN_EDITOR=1` / `0` | Editor-Modus unabhängig von der automatischen Erkennung ein- oder ausschalten |
| `ECU_OFFLINE=1` | Online-Suche nach Updates deaktivieren |

Prüfe im Stammverzeichnis des Repositorys die Build-Vorschau, bevor du ein Startskript vorbereitest. Die Skriptübersicht hilft dir beim Anlegen von Projektstrukturen, bei Versionsprüfungen, der Modulanalyse und Tests ohne grafische Oberfläche.

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot"
```

[Skripte](../../README.md#helper-scripts) · [Kompatibilität](../../COMPATIBILITY.md)

<a name="troubleshooting"></a>

## Fehlerbehebung

Wenn Skills fehlen, prüfe, ob sie für dein Benutzerkonto oder das Projekt installiert wurden. Starte den Client neu und prüfe die Freigaben für Hooks. Ist der MCP-Server nicht erreichbar, kontrolliere Editor, Plugins und Konfiguration. Stelle nach einem Neustart die Verbindung wieder her. Falls eine Freigabe aussteht, prüfe vor dem nächsten Versuch die angeforderte Aktion genau.

[Hilfe zur Fehlerbehebung](../troubleshooting.md) · [Unreal MCP](../../README.md#connect-the-unreal-mcp)

<a name="faq"></a>

## Häufige Fragen

**Erstellt ECU Blueprints?**

Ja. `/ecu:blueprint` untersucht vorhandene Blueprints standardmäßig schreibgeschützt. Du kannst ausdrücklich und separat darum bitten, genau einen Actor-Blueprint zu erstellen oder einen einzelnen Bereich eines bestehenden Actor-Blueprints zu bearbeiten. Beides erfordert eine Vorschau und deine Freigabe. Vor dem Erstellen prüft ECU, ob der Ordner existiert und beschreibbar ist. ECU verwendet exakt den freigegebenen Namen mit dem Präfix `BP_` und hält bei einem Namenskonflikt an, ohne etwas zu überschreiben. ECU erhält vorhandene Referenzen, verwendet für Spiellogik standardmäßig C++ und gibt keine weiteren C++-Schnittstellen für Blueprints frei.

**Welche Ziel-ID brauche ich für Grok Build?**

Verwende `cursor` für den Grok Build Editor oder Cursor und `grok` für das Terminal.

**Wo liegen die Build-Ergebnisse?**

Behalte `Saved/ECU/BuildResult.json`, bis die nächste Sitzung die Ein- und Ausgabedateien geprüft hat. Die standardmäßige Build-Vorschau erzeugt weder eine Ergebnisdatei noch ein Startskript.

<a name="contribute"></a>

## Mitwirken und Hilfe

Reiche Übersetzungskorrekturen für den Branch `dev` ein. Lass Befehle und Bezeichner unverändert. Nenne den verwendeten Client und die getesteten Schritte. Entferne private Pfade und Projektdaten aus Berichten, bevor du sie teilst. Melde Sicherheitsprobleme vertraulich.

[Mitwirken](../../CONTRIBUTING.md#your-first-pull-request) · [Sicherheitslücke melden](../../SECURITY.md) · [GitHub Issues](https://github.com/mrbusysky/ecu/issues/new/choose)

Unabhängiges Projekt unter der MIT-Lizenz. Es besteht keine Verbindung zu Epic Games oder Anthropic. [MIT](../../LICENSE)
