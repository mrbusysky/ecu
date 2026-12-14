# ECU para Unreal Engine 5.9

[English](../README.md#quick-start) · [Español](README.es.md) · **Português (Brasil)** · [日本語](README.ja.md)

O ECU (Engine Control Unit) ajuda seu agente de programação a planejar, compilar, testar e revisar plugins e código de jogabilidade em C++ para a Unreal Engine 5.9. Este guia apresenta os primeiros passos. A [documentação completa](../README.md) está em inglês.

## 1. Instale o ECU

Você precisa do Node.js 22 ou superior e do npm. Para compilar C++, instale também as ferramentas de compilação compatíveis com a sua versão da Unreal Engine.

```sh
npx @mrbusysky/ecu@latest setup
```

Escolha os clientes que você usa e confira os caminhos antes de confirmar. Claude Code, Codex e Antigravity usam plugins gerenciados. Os outros 18 clientes aceitam habilidades portáteis. Se você já instalou o ECU, use `install --target` para adicionar clientes sem substituir a seleção atual.

## 2. Verifique a instalação

Reinicie o cliente, abra seu projeto da Unreal Engine e execute o comando de diagnóstico correspondente.

| Cliente | Comando |
| --- | --- |
| Claude Code | `/ecu:doctor` |
| Codex | `$ecu:doctor` |
| Antigravity | `/ecu-doctor` |

Se você usa habilidades portáteis, peça ao agente que use `ecu-doctor`. A conexão com o Unreal MCP é configurada separadamente.

## 3. Experimente uma tarefa

> Proponha um plano para adicionar ao menu Ferramentas uma opção que liste as texturas que nenhum material usa. Indique quais arquivos você alteraria e como testaria o resultado. Aguarde minha aprovação antes de editar.

[Clientes compatíveis](../README.md#supported-clients) · [Instalação](installation.md) · [Solução de problemas](troubleshooting.md)

Quer melhorar esta tradução? [Abra um pull request para a branch `dev`](../CONTRIBUTING.md#your-first-pull-request) e informe qual cliente você usou.
