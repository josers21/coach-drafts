# Coach Drafts (LoLApp)

Asistente de draft ultraligero para **League of Legends (Grieta del Invocador)** sin Overwolf, sin anuncios y sin dependencias externas (~70 MB de RAM).

## Características
- **Sincronización en vivo con el cliente (LCU API):** detecta tu cuenta, tus maestrías de campeón (sin necesidad de clave de API de Riot) y tu *Champion Select* en tiempo real.
- **Recomendador de picks con dos modos:**
  - **Tryhard:** combina tu maestría real, *mains* fijados, balance de composición (AD/AP, *frontline*, CC) y % de *win rate* del matchup.
  - **Variado:** prioriza el encaje en el draft y campeones que quieras probar.
  - **Interruptor `Usar maestrías`:** permite desactivar el peso de tus maestrías en cualquier momento para recomendar solo por matchup y composición.
- **Runas, objetos y win rate por matchup (OP.GG):** obtiene runas, sets de objetos y %WR reales de OP.GG por campeón, rol y rival de línea (con caché local de 6 horas).
- **Auto-aplicado configurable:** switches independientes de **Auto-runas** y **Auto-objetos** al fijar campeón (y botones de aplicación manual).
- **Presets OTP personalizados:** guarda tus propias runas y objetos por matchup específico o general para darles prioridad automática.
- **Modo Simulador:** prueba composiciones, bans y matchups aunque el cliente de LoL esté cerrado.

## Requisitos
- Windows con **Node.js 18+** (probado en Node.js 26).
- Cliente oficial de League of Legends (opcional; necesario para sincronización en vivo y auto-aplicado).

## Uso rápido
1. Ejecuta `Iniciar-LoLApp.bat` (o inicia manualmente con `node server.js` y abre `http://127.0.0.1:4747`).
2. Entra en selección de campeones en Grieta del Invocador o usa el simulador directamente desde la ventana.
