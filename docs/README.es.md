# ECU para Unreal Engine 5.9

[English](../README.md#quick-start) · **Español** · [Português (Brasil)](README.pt-BR.md) · [日本語](README.ja.md)

ECU (Engine Control Unit) ayuda a tu agente de programación a planificar, compilar, probar y revisar plugins y código de juego en C++ para Unreal Engine 5.9. Esta guía cubre los primeros pasos. La [documentación completa](../README.md) está en inglés.

## 1. Instala ECU

Necesitas Node.js 22 o posterior y npm. Para compilar C++, también necesitas las herramientas de compilación compatibles con tu versión de Unreal Engine.

```sh
npx @mrbusysky/ecu@latest setup
```

Elige los clientes que usas y revisa las rutas antes de confirmar. Claude Code, Codex y Antigravity usan plugins administrados. Los otros 18 clientes admiten habilidades portátiles. Si ya tienes ECU, usa `install --target` para añadir clientes sin sustituir tu selección.

## 2. Comprueba la instalación

Reinicia el cliente, abre tu proyecto de Unreal y ejecuta el diagnóstico correspondiente.

| Cliente | Comando |
| --- | --- |
| Claude Code | `/ecu:doctor` |
| Codex | `$ecu:doctor` |
| Antigravity | `/ecu-doctor` |

Si usas habilidades portátiles, pídele al agente que use `ecu-doctor`. La conexión con Unreal MCP se configura por separado.

## 3. Prueba una tarea

> Propón un plan para añadir al menú Herramientas una opción que muestre las texturas que ningún material utiliza. Indica qué archivos cambiarías y cómo probarías el resultado. Espera mi aprobación antes de editar.

[Clientes compatibles](../README.md#supported-clients) · [Instalación](installation.md) · [Solución de problemas](troubleshooting.md)

¿Mejorarías esta traducción? [Envía una propuesta de cambio a la rama `dev`](../CONTRIBUTING.md#your-first-pull-request) e indica qué cliente usaste.
