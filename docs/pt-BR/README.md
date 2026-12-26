<h1 align="center">
  <img src="../ecu-overview.svg" width="100%" alt="ECU para a Unreal Engine — Desenvolvimento em C++, inspeção de Blueprints em modo somente leitura e edição e criação de Actor Blueprints com aprovação" />
</h1>

<p align="center" lang="pt-BR"><strong>O ECU prioriza o desenvolvimento em C++ para a Unreal Engine 5.9. Use seu agente de programação com IA para planejar, compilar, testar e revisar plugins e código de jogo. Por padrão, o ECU diagnostica Blueprints de jogabilidade existentes em modo somente leitura. Mediante um pedido explícito e separado, após a aprovação da prévia, pode editar um único trecho de um Actor Blueprint existente ou criar um único Actor Blueprint. O ECU é compatível com 22 clientes.</strong></p>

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
  <strong lang="pt-BR">Português&nbsp;(Brasil)</strong> ·
  <a href="../ru/README.md" lang="ru">Русский</a> ·
  <a href="../tr/README.md" lang="tr">Türkçe</a> ·
  <a href="../uk-UA/README.md" lang="uk-UA">Українська</a>
</p>

<p align="center">
  <a href="https://discord.gg/p5sjzMGJkx"><img src="https://img.shields.io/badge/Discord-ECU-5865F2?logo=discord&amp;logoColor=white" alt="Discord" /></a>
  <a href="https://www.npmjs.com/package/@mrbusysky/ecu"><img src="https://img.shields.io/npm/v/@mrbusysky/ecu" alt="ECU · npm" /></a>
  <a href="https://www.npmjs.com/package/@mrbusysky/ecu"><img src="https://img.shields.io/npm/dw/@mrbusysky/ecu?label=ECU&amp;logo=npm" alt="npm · ECU / 7d" /></a>
  <a href="#support"><img src="https://img.shields.io/badge/Support-ECU-F0A133?logo=githubsponsors&amp;logoColor=white" alt="Apoie o ECU" /></a>
</p>

<a name="start"></a>

## Início rápido

Use o Node.js 22 ou superior e o npm. Para compilar C++, instale as ferramentas de desenvolvimento exigidas pela sua versão da Unreal Engine no Windows, macOS ou Linux. Você pode conferir uma prévia da instalação com o editor fechado.

```sh
npx @mrbusysky/ecu@latest setup
```

Escolha os clientes e verifique as pastas de destino antes de confirmar. Siga as instruções de registro exibidas pelo instalador, reinicie o cliente e confira a versão e os problemas apontados.

```sh
npx @mrbusysky/ecu@latest status --offline
```

[Referência em inglês](../../README.md) · [Instalação](../installation.md) · [Compatibilidade](../../COMPATIBILITY.md) · [Guia de solução de problemas](../troubleshooting.md)

<a name="support"></a>

## Parceiros e patrocinadores

O patrocínio financia testes de compatibilidade em projetos reais da Unreal Engine. Para compartilhar um projeto de exemplo ou ajudar nos testes, diga no Discord qual plataforma, versão da engine e cliente você usa.

[Apoie o ECU](../../SPONSORING.md) · [Patreon](https://www.patreon.com/cw/mrbusysky) · [Buy Me a Coffee](https://buymeacoffee.com/mrsky) · [Discord](https://discord.gg/p5sjzMGJkx)

[Clientes compatíveis](#clients) · [Instalação e atualizações](#installation) · [Editor e Unreal MCP](#mcp) · [Seu primeiro plugin](#first-plugin) · [Fluxos de trabalho](#workflows) · [Compilar um projeto ou plugin](#build) · [Agentes e convenções da Unreal Engine](#agents) · [Hooks e segurança](#hooks) · [Configurações e ferramentas](#settings) · [Solução de problemas](#troubleshooting) · [Perguntas frequentes](#faq) · [Contribuições e suporte](#contribute)

<a name="clients"></a>

## Clientes compatíveis

| Integração | Clientes e IDs de destino |
| --- | --- |
| Plugins gerenciados | Claude Code (`claude`), Codex (`codex`), Antigravity (`antigravity`) |
| Pacotes opcionais | Kimi Code (`kimi`), Gemini CLI (`gemini`), CodeBuddy (`codebuddy`), Qoder (`qoder`) |
| Hooks opcionais | Grok Build editor / Cursor (`cursor`), OpenCode (`opencode`), GitHub Copilot (`copilot`), Grok Build terminal (`grok`), Qwen Code (`qwen`), Mistral Vibe (`mistral-vibe`), Hermes Agent (`hermes`), OpenClaw (`openclaw`), Kiro (`kiro`), Pi Coding Agent (`pi`) |
| Apenas skills | Zed (shared Agent Skills) (`zed`), JoyCode (`joycode`), AdaL (`adal`), Trae (`trae`), DeepSeek Harness (`deepseek`) |

Escolha um único método de instalação por cliente. O assistente de instalação substitui a seleção anterior. Para adicionar clientes sem perder os atuais, simule a instalação a partir da raiz do projeto com o comando abaixo.

```sh
npx @mrbusysky/ecu@latest install --target cursor,opencode --project . --dry-run
```

Remova `--dry-run` apenas depois de conferir a prévia. Omita `--project .` para instalar na sua conta de usuário. Use `--target all` para selecionar os três plugins gerenciados e `--target portable` para os 19 destinos portáteis. Ative `--native` somente para clientes compatíveis em um projeto confiável.

<a name="installation"></a>

## Instalação e atualizações

Para uma instalação gerenciada a partir do código-fonte, mantenha a cópia local do repositório em uma pasta permanente. Confira a prévia antes de executar o último comando.

```sh
git clone https://github.com/mrbusysky/ecu.git
cd ecu
node cli/ecu.mjs doctor --offline
node cli/ecu.mjs setup --target all --offline --dry-run
```

```sh
node cli/ecu.mjs setup
```

Se usar o pacote de uma versão publicada, compare o hash do arquivo com o valor em `SHA256SUMS` antes de instalar. No registro manual, use o marketplace `ecu-local`. O instalador gerenciado usa `ecu-managed`. Siga as instruções do seu cliente.

A verificação automática de atualizações vem desativada. Confira a prévia da atualização, preserve as alterações locais e siga as instruções para atualizar o cliente. Se ainda aparecerem skills antigas, verifique se há uma segunda instalação.

[GitHub Releases](../installation.md#install-from-a-github-release) · [ecu-managed](../installation.md#update-a-managed-installation) · [ecu-local](../../README.md#manual-checkout) · [Skills portáteis](../installation.md#portable-skills) · [DeepSeek Harness](../installation.md#deepseek-harness) · [DeepSeek + OpenCode](../../README.md#deepseek-with-opencode)

Na pasta do ECU, confira a prévia da instalação das [skills do projeto Unreal](../installation.md#unreal-project-skills) em `Skills/ECU/`. Remova `--dry-run` só depois de verificar os caminhos. A instalação do cliente é independente.

```sh
node cli/ecu.mjs install --unreal --project "path/to/project" --offline --dry-run
```

<a name="mcp"></a>

## Editor e Unreal MCP

Ative o Unreal MCP e os conjuntos de ferramentas necessários no editor. All Toolsets é opcional. No Unreal Assistant, selecione um cliente atualizado. O painel conecta o cliente ao editor automaticamente. O servidor MCP escuta em 127.0.0.1 sem autenticação. Não exponha a porta à rede. Só a sessão principal deve fazer chamadas MCP, uma por vez. Reutilize os resultados da descoberta enquanto a conexão estiver ativa.

Use primeiro as ferramentas disponíveis diretamente. No modo de busca, chame `list_toolsets` apenas quando necessário. O editor pode estar aberto mesmo que a ferramenta não apareça.

- **Edit → Plugins → Unreal MCP**
- **Edit → Editor Preferences → Unreal Assistant**

Se usar um terminal, inicie o agente na pasta que contém o arquivo `.uproject`. Antes disso, configure a conexão uma vez por projeto. Para Claude Code ou Codex, execute o comando correspondente no console do editor.

| Cliente | Unreal Engine |
| --- | --- |
| Claude Code | `ModelContextProtocol.GenerateClientConfig ClaudeCode` → `.mcp.json` |
| Codex | `ModelContextProtocol.GenerateClientConfig Codex` → `.codex/config.toml` |
| Antigravity | Manage MCP Servers → View raw config |

O Codex só cria `.codex/config.toml` se o arquivo ainda não existir. Preserve as configurações atuais. No Antigravity, abra a configuração em formato de texto e adicione a entrada abaixo em `mcpServers`.

```text
"unreal-mcp": { "serverUrl": "http://127.0.0.1:8000/mcp" }
```

### Verifique a configuração

| Cliente | Diagnóstico | Planejamento |
| --- | --- | --- |
| Claude Code | `/ecu:doctor` | `/ecu:plan` |
| Codex | `$ecu:doctor` | `$ecu:plan` |
| Antigravity | `/ecu-doctor` | `/ecu-plan` |
| Skills portáteis | `ecu-doctor` | `ecu-plan` |

Se o cliente usar skills portáteis, peça a ele que execute a skill pelo nome. O diagnóstico verifica o projeto, a engine, as ferramentas de compilação e o MCP. No Codex, revise os hooks em `/hooks` e instale os agentes com `$ecu:install-agents`. No Claude Code, use `/ecu:install-rules` para instalar as regras.

<a name="first-plugin"></a>

## Seu primeiro plugin

**Exemplo de solicitação**

> `/ecu:new-editor-plugin OrbitCheck` Adicione ao menu Ferramentas uma opção que liste as texturas que nenhum material usa. Mostre quais arquivos você pretende alterar e quais testes vai fazer. Aguarde minha aprovação antes de editar.

Confira a estrutura dos módulos, as dependências e os possíveis conflitos de nomes. Após aprovar o plano, comece com um teste automatizado que falhe. Implemente o recurso e verifique se o plugin é carregado, se o menu funciona e se os testes passam. Revise as alterações antes de fazer o commit.

<a name="workflows"></a>

## Fluxos de trabalho

Estes 42 fluxos de trabalho usam a sintaxe do Claude Code. Substitua `/ecu:` por `$ecu:` no Codex, por `/ecu-` no Antigravity e por `ecu-` nas skills portáteis. Solicite explicitamente a compilação, o empacotamento do jogo e a inspeção de materiais.

| Comando | Função |
| --- | --- |
| `/ecu:doctor [folder]` | Verifica o Node.js, o projeto, a engine, as ferramentas de compilação, o Unreal MCP, o clang-format e o .gitignore. Sugere correções. |
| `/ecu:plan <what>` | Confirma o objetivo, examina o projeto, planeja os módulos e as etapas, salva o plano e aguarda sua aprovação. |
| `/ecu:new-editor-plugin <Name> [what]` | Mostra a estrutura de um plugin do tipo Editor, Runtime ou misto. Após a aprovação, cria o plugin, compila, testa e revisa o código. |
| `/ecu:add-module <plugin> <Name> [Type] [LoadingPhase]` | Mostra as alterações, adiciona um módulo do tipo Editor ou Runtime e atualiza o descritor do plugin. |
| `/ecu:add-menu-button <where> <label>` | Adiciona uma ação ao menu Ferramentas, à barra de ferramentas ou ao menu do Navegador de Conteúdo. |
| `/ecu:add-editor-tab <Name>` | Cria uma aba acoplável com um painel do Slate e uma opção de menu para abri-la. |
| `/ecu:add-details-customization <Type>` | Personaliza o painel Detalhes após verificar se os metadados de UPROPERTY são suficientes. |
| `/ecu:add-settings-page <what>` | Adiciona preferências pessoais em Editor Preferences ou valores padrão compartilhados em Project Settings. |
| `/ecu:add-asset-type <Name>` | Cria um tipo de ativo com classe, definição, fábrica e prefixo de nome. |
| `/ecu:add-commandlet <Name>` | Cria uma tarefa em lote sem interface gráfica. Por padrão, simula a execução. |
| `/ecu:add-mcp-toolset <what>` | Permite que agentes usem os recursos do plugin pelo Unreal MCP. |
| `/ecu:add-replicated-feature <what>` | Replica propriedades ou componentes ou adiciona RPCs de servidor. Valida cada solicitação no servidor e testa com vários jogadores. |
| `/ecu:add-online-service <feature> [service]` | Integra serviços como login, sessões e salvamento em nuvem pelo Online Subsystem. Pede autorização antes de adicionar qualquer serviço. |
| `/ecu:add-dedicated-server [platform]` | Verifica o suporte à compilação de um servidor dedicado, planeja o alvo Server e isola o código para Windows e Linux. |
| `/ecu:add-backend-service <feature> [provider]` | Define qual sistema controla os dados persistentes, compara provedores, isola a integração e planeja testes offline. |
| `/ecu:editor-script <task> [folder]` | Mostra uma prévia do processamento em lote com Python no editor, identifica conflitos e verifica as alterações aprovadas. |
| `/ecu:blueprint [object-path] <question>` | Por padrão, diagnostica Blueprints existentes em modo somente leitura. Após um pedido explícito e separado, com a prévia aprovada, edita um único trecho de um Actor Blueprint existente ou cria um único Actor Blueprint na pasta verificada. Usa exatamente o nome aprovado com o prefixo `BP_`, sem sobrescrever ativos. Por padrão, usa C++ para a lógica do jogo e não expõe novas APIs de C++ aos Blueprints. |
| `/ecu:review-blueprint-creation <question>` | Revisa o nome, o destino e as condições para salvar um Blueprint de ator com base nos dados fornecidos. |
| `/ecu:trace-blueprint-branches <question>` | Rastreia as ramificações do Blueprint e compara os valores das instâncias com base nos dados fornecidos. |
| `/ecu:review-blueprint-undo-redo <question>` | Verifica os resultados de desfazer e refazer no Blueprint antes e depois da compilação, usando apenas os registros fornecidos, sem alterar o estado do editor. |
| `/ecu:diagnose-missing-assets [asset path] <question>` | Rastreia um recurso ausente ou carregado incorretamente desde a referência de origem até o uso em tempo de execução, sem alterar o projeto. |
| `/ecu:review-game-features <question>` | Verifica as dependências dos plugins opcionais de Game Feature e como os componentes são adicionados aos atores e removidos deles, usando apenas os registros fornecidos, sem alterar o projeto. |
| `/ecu:review-level-switches <question>` | Compara os valores atuais com os salvos e indica quais alterações não salvas podem ser perdidas ao trocar de nível, recarregá-lo ou criar um novo. Mantém o estado do editor intacto. |
| `/ecu:trace-ability <question>` | Analisa os registros existentes para identificar problemas na concessão e ativação de habilidades, nos custos, nos tempos de recarga e na predição do cliente no GAS, sem ativar habilidades nem alterar o estado do jogo. |
| `/ecu:trace-mass-smart-objects <question>` | Analisa as atualizações feitas pelos processadores do Mass Entity, a sincronização de dados do Mass para os atores e a reserva de slots dos Smart Objects usando apenas os registros fornecidos, sem alterar o projeto. |
| `/ecu:trace-pcg <question>` | Usa apenas os registros fornecidos para investigar por que o grafo PCG do Unreal Engine não produz resultados em algumas células, gera resultados inconsistentes ou demora demais. Não regenera o conteúdo. |
| `/ecu:check-generated-layout <question>` | Avalia separadamente se a geração do nível é reproduzível e se é possível chegar a todas as saídas obrigatórias. Usa apenas os registros fornecidos e não repete a geração. |
| `/ecu:trace-animation <question>` | Usa apenas os grafos e registros de poses fornecidos para investigar por que os ossos esperados não se movem durante a reprodução de uma montagem de animação. Não consulta o editor nem exporta grafos. |
| `/ecu:inspect-material-shaders <question>` | Mediante solicitação explícita, verifica as atribuições de materiais, os parâmetros sobrescritos e as conexões do grafo usando apenas os registros fornecidos. Distingue as estatísticas dos shaders do tempo de execução medido na GPU. Não altera o editor nem as prévias não salvas. |
| `/ecu:trace-gameplay-ui <question>` | Investiga o foco, o encaminhamento de entradas, a execução repetida de callbacks e os valores incorretos exibidos em UMG, Slate e CommonUI sem alterar o jogo nem o editor. |
| `/ecu:fab <question>` | Busca produtos e vendedores no Fab e consulta sua biblioteca. Compara preços por licença e compatibilidade e explica o estado da importação com base nos registros, sem baixar arquivos. Se você solicitar a importação de um conteúdo específico, o ECU mostrará os detalhes e aguardará sua aprovação antes de baixar os arquivos. |
| `/ecu:fix-crash <symptom or report>` | Confere se o relatório de falha corresponde à compilação, reproduz o problema e verifica uma correção pontual. |
| `/ecu:profile <scenario and metric>` | Compara medições reproduzíveis e indica quando os resultados são inconclusivos. |
| `/ecu:upgrade-engine <current> to <target>` | Avalia a compatibilidade, os alvos de compilação e as opções de recuperação. A primeira análise não altera o projeto. |
| `/ecu:build [--project <path>] [--target <name>] [--plugin <name>] [--mode <operation>] [--package] [--no-reopen]` | Seleciona o projeto e o alvo, compila ou prepara um script para execução posterior e, se solicitado, empacota o plugin a partir de uma cópia isolada. |
| `/ecu:validate-content <scope>` | Executa os validadores de C++ existentes nos ativos indicados e aponta lacunas na cobertura. |
| `/ecu:package-game Win64 Development [--smoke <map>]` | Empacota o jogo em uma nova pasta e permite verificar o mapa inicial. |
| `/ecu:test [filter]` | Executa testes automatizados no editor ou sem interface gráfica e relata cada resultado. No modo sem interface, pode conferir a lista exata de testes esperados. |
| `/ecu:review [base or files]` | Revisa as alterações de forma independente, classifica os problemas por gravidade e repete a revisão até resolver os de gravidade crítica ou alta. |
| `/ecu:fix-bug <what goes wrong>` | Reproduz o erro com um teste que falha, aplica a menor correção possível e verifica o resultado. |
| `/ecu:refactor <what>` | Reorganiza o código sem mudar o comportamento, com testes a cada etapa e CoreRedirects para as renomeações. |
| `/ecu:refactor-clean [scope]` | Identifica código sem uso e arquivos obsoletos, justifica as conclusões e remove apenas o que você aprovar. |

<a name="build"></a>

## Compilar um projeto ou plugin

O Live Coding permite aplicar algumas alterações no corpo das funções. Feche o editor para alterar cabeçalhos, o sistema de reflexão, `Build.cs` ou `.uplugin`, ou para adicionar módulos ou plugins. Antes de compilar uma atualização do plugin, confira `Version` e `VersionName`.

Fechar o editor encerra a sessão do painel. Salve seu trabalho, confira o alvo de compilação, feche o editor por conta própria e execute o script preparado. Reabra o projeto para verificar o resultado. A preparação do script não inicia a compilação.

| OS | `Saved/ECU/` |
| --- | --- |
| Windows | `ECUBuild.bat` |
| macOS | `ECUBuild.command` |
| Linux | `ECUBuild.sh` |

Se usar o terminal, confirme antes de fechar o editor. Use `--no-reopen` para mantê-lo fechado. Substitua o alvo e os caminhos dos exemplos pelos do seu projeto.

| Função | Comando |
| --- | --- |
| Gerar novamente os arquivos da IDE sem compilar | `/ecu:build --mode regenerate` |
| Gerar os arquivos e compilar | `/ecu:build --target PilotEditor --mode regenerate-build` |

### Verificar uma compilação após abrir o editor pela primeira vez

Execute este comando a partir da raiz da cópia local do ECU com as opções de compilação originais. A consulta de status não compila nem grava arquivos em `Saved/ECU/`. Se o resultado for `stale`, examine as diferenças antes de iniciar uma compilação incremental.

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot" --status
```

### Empacotamento

Por padrão, o pacote do plugin inclui o código-fonte. O segundo comando gera um pacote pré-compilado para a plataforma de desktop atual. Teste-o em um projeto novo com a mesma compilação da engine. Mantenha o pacote completo, incluindo `Source/` com os cabeçalhos públicos e as regras dos módulos e `Intermediate/` com os arquivos usados pelo linker.

```text
/ecu:build --plugin OrbitCheck --package
/ecu:build --plugin OrbitCheck --package --binary-only
```

O empacotamento do jogo é uma etapa separada. Substitua o mapa do exemplo pelo mapa inicial do seu jogo.

```text
/ecu:package-game Win64 Development --smoke /Game/Maps/Entry
```

[UE 5.9](../../COMPATIBILITY.md#repeat-the-unreal-check) · [--binary-only](../../skills/unreal-standards/references/plugin-packaging.md#binary-only-distribution)

<a name="agents"></a>

## Agentes e convenções da Unreal Engine

| ECU | Função |
| --- | --- |
| `ecu:ue-planner` | Planeja os módulos, suas responsabilidades e os testes |
| `ecu:ue-test-writer` | Escreve testes automatizados antes da implementação |
| `ecu:ue-build-resolver` | Resolve falhas de compilação com alterações mínimas |
| `ecu:ue-cpp-reviewer` | Revisa o código C++ de forma independente, sem editar os arquivos |

Os clientes com skills portáteis recebem guias para cada função. As skills compartilhadas `unreal-standards` e `unreal-mcp` abrangem as convenções e a integração com o editor. Mantenha a lógica do jogo em C++, use Python apenas no editor e preserve as referências dos Blueprints ao renomear símbolos.

<a name="hooks"></a>

## Hooks e segurança

Os hooks autorizados verificam o contexto da sessão, protegem arquivos gerados e pastas da engine e podem formatar o código C++ com `clang-format`. Por padrão, as skills portáteis vêm sem hooks. Revise as integrações nativas antes de ativá-las.

Faça um backup. Para recuperar um plugin com código-fonte no Windows x64, confira a prévia da operação. A operação deve se limitar à pasta Intermediate/Build/Win64/x64 desse plugin. A limpeza de um alvo de compilação pode afetar outros módulos. Não exclua as pastas `Binaries`, `Intermediate` ou `Saved` do projeto para pular etapas.

[Hooks opcionais](../installation.md#native-client-matrix) · [Win64 x64](../troubleshooting.md#recover-one-plugin-on-windows-x64)

<a name="settings"></a>

## Configurações e ferramentas

| ECU | Função |
| --- | --- |
| `UE_ENGINE_DIR` | Pasta raiz da instalação que contém `Engine/`. Se alterar o caminho, abra outro terminal e repita o diagnóstico. |
| `ECU_IN_EDITOR=1` / `0` | Forçar ou desativar o modo de editor |
| `ECU_OFFLINE=1` | Desativar a consulta remota de atualizações |

Na raiz do repositório, confira a prévia da compilação antes de preparar o script de execução. Consulte a lista de scripts para criar estruturas iniciais, verificar versões, analisar módulos e executar testes sem interface gráfica.

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot"
```

[Scripts](../../README.md#helper-scripts) · [Compatibilidade](../../COMPATIBILITY.md)

<a name="troubleshooting"></a>

## Solução de problemas

Se faltarem skills, verifique se a instalação foi feita para o usuário ou para o projeto, reinicie o cliente e confira as permissões dos hooks. Se o servidor MCP não responder, verifique o editor, os plugins e a configuração. Reconecte o cliente após reiniciar o editor. Se houver uma aprovação pendente, confira a ação solicitada antes de tentar novamente.

[Guia de solução de problemas](../troubleshooting.md) · [Unreal MCP](../../README.md#connect-the-unreal-mcp)

<a name="faq"></a>

## Perguntas frequentes

**O ECU cria Blueprints?**

Sim. Para criar um único Actor Blueprint, faça um pedido explícito, separado do diagnóstico. Confira a pasta, o nome, a classe pai e o grafo na prévia e aprove a criação. O ECU verifica se a pasta existe e permite gravação. Usa exatamente o nome aprovado com o prefixo `BP_` e interrompe a criação em caso de conflito, sem sobrescrever ativos. Por padrão, `/ecu:blueprint` faz o diagnóstico em modo somente leitura. Editar um único trecho de um Actor Blueprint existente também exige pedido separado, prévia e aprovação. O ECU preserva as referências existentes, usa C++ por padrão para a lógica do jogo e não expõe novas APIs de C++ aos Blueprints.

**Qual destino devo escolher para o Grok Build?**

Use `cursor` para o editor do Grok Build ou para o Cursor e `grok` para o terminal.

**Onde ficam os resultados da compilação?**

Mantenha `Saved/ECU/BuildResult.json` até que a próxima sessão verifique os arquivos de entrada e saída. A prévia padrão da compilação não gera resultados nem scripts de execução.

<a name="contribute"></a>

## Contribuições e suporte

Envie correções de tradução para a branch `dev`. Mantenha os comandos e identificadores intactos. Informe o cliente usado e as etapas testadas. Remova caminhos privados e dados do projeto antes de compartilhar relatórios. Comunique problemas de segurança em particular.

[Como contribuir](../../CONTRIBUTING.md#your-first-pull-request) · [Relatar uma vulnerabilidade](../../SECURITY.md) · [GitHub Issues](https://github.com/mrbusysky/ecu/issues/new/choose)

Projeto independente sob a licença MIT, sem vínculo com a Epic Games ou a Anthropic. [MIT](../../LICENSE)
