# Coach Drafts (LoLApp)

Asistente completo para **League of Legends (Grieta del Invocador)** ultraligero (~70–80 MB de RAM), sin Overwolf, sin anuncios, sin dependencias npm y sin necesidad de clave de API de Riot.

## Características

- **Draft en vivo (LCU API) y Simulador:** detecta automáticamente tu cuenta, tus maestrías y tu *Champion Select* en tiempo real, mostrando los **10 bans** sin scroll horizontal y cambiando automáticamente al roster **5v5 (`⚔ Partida`)** al fijar tu campeón (con selector `🎯 Picks / ⚔ Partida`). Si el cliente está cerrado, funciona como simulador libre.
- **Recomendador inteligente (4 factores):**
  - **Tryhard:** combina tu maestría real, *mains* fijados, balance de composición (AD/AP, *frontline*, CC), **tier list de OP.GG** (`OP`, `T1–T5`) y % de *win rate* real del matchup (con penalización para *hard counters*).
  - **Variado:** prioriza el encaje en el draft y campeones que quieras probar.
  - **Interruptor `Usar maestrías`:** permite desactivar el peso de tus maestrías en cualquier momento para recomendar solo por matchup, tier y composición.
- **Claves del Matchup:** veredicto rápido con %WR de OP.GG, comparativa de rango, velocidad de movimiento, armadura/RM y tipo de daño, tiempos de reutilización `Q/W/E/R` del rival y consejos tácticos en español.
- **Runas, objetos y auto-aplicado:** obtiene runas y sets de objetos por matchup desde **OP.GG** (con caché local de 6 horas y caché negativa de 30 min para evitar bloqueos), enlace directo a **OneTricks.gg** con el matchup ya puesto (`?matchup=`), **Presets OTP** guardables con prioridad automática y switches independientes de **Auto-runas** y **Auto-objetos**.
- **Dos temas visuales intercambiables:** `⚔ Hextech` y `📺 Esports` (diseño compacto en una sola pantalla, scrollbars oscuros y navegación con teclas `↑/↓`).
- **🎮 En Partida (Live Client Data API):** panel en vivo de las 5 líneas (`127.0.0.1:2999`) con ventaja de oro/CS/nivel, *Win Condition*, mayor amenaza rival, objetivos, notas macro y modo demo cuando no hay partida activa. Actualización no bloqueante con tolerancia a desconexiones breves.
- **📊 Resumen Post-Partida:** se abre automáticamente al finalizar la partida leyendo el historial local del cliente (LCU), con nota (`S+` a `D`), badges, puntos fuertes, áreas de mejora, comparativa vs rival de línea, tabla 5v5 con barras de daño/objetos y navegador para tus **últimas 5 partidas**.

## Estructura del proyecto

- `server.js` — servidor HTTP local (`127.0.0.1:4747`), polling del cliente LCU y de la partida en vivo, y endpoints REST (`/api/*`).
- `Iniciar-LoLApp.bat` — lanzador rápido para Windows (arranca el servidor y abre la app en ventana compacta).
- `src/`
  - `lcu.js` — conexión con la LCU API (cuenta, maestrías, *Champion Select*, historial de partidas y aplicación de runas/sets).
  - `staticData.js` — caché de Data Dragon, Meraki Analytics y CommunityDragon (parche actual en `es_ES`).
  - `opgg.js` — builds, counters y tier list de OP.GG con caché de 6h y caché negativa de 30 min.
  - `recommender.js` — motor de puntuación de picks (4 factores, Tryhard/Variado y guardrail de *hard counters*).
  - `builds.js` — resolución prioritaria de runas, sets de objetos y enlaces a OP.GG / OneTricks.gg.
  - `matchupInsights.js` — comparativa de estadísticas, CDs rivales y consejos tácticos por matchup.
  - `liveGame.js` — análisis en vivo 5v5 desde Riot Live Client Data API (y modo demo).
  - `postGame.js` — cálculo de nota, badges, puntos fuertes/mejoras y marcador 5v5 post-partida.
  - `storage.js` — persistencia de ajustes, presets OTP y caché local (`data/`).
- `public/`
  - `index.html`, `styles.css`, `app.js` — interfaz principal con vistas Draft, En Partida y Resumen, y temas Hextech/Esports.
  - `themes/` — galería de prototipos visuales usados para elegir el diseño.

## Requisitos

- Windows con **Node.js 18+** (probado en Node.js 26).
- Cliente oficial de League of Legends (opcional; necesario para sincronización en vivo, auto-aplicado, vista En Partida y Resumen post-partida).

## Uso rápido

1. Ejecuta `Iniciar-LoLApp.bat` (o inicia manualmente con `node server.js` y abre `http://127.0.0.1:4747`).
2. Entra en selección de campeones en Grieta del Invocador (o prueba con el simulador), revisa tus 5 líneas desde **🎮 En Partida** y consulta tu **📊 Resumen** al acabar cada partida (o pulsa **F5** si ya la tenías abierta tras actualizar).
