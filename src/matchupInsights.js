const HEALERS = new Set([
  'Aatrox', 'Briar', 'DrMundo', 'Fiora', 'Illaoi', 'Kayn', 'Maokai',
  'Nami', 'Olaf', 'Soraka', 'Swain', 'Sylas', 'Vladimir', 'Warwick', 'Yuumi', 'Zac'
]);

const CHAMPION_PLAYBOOK = {
  // TOP
  Malphite: [
    { text: 'Pégale un golpe cada pocos segundos para evitar que regenere su escudo pasivo.', tone: 'good' },
    { text: 'Cuidado con su R al nivel 6: guarda Flash/dash y no te quedes bajo de vida en línea.', tone: 'warn' }
  ],
  Darius: [
    { text: 'Pelea trades cortos y aléjate antes de que acumule 5 cargas de pasiva.', tone: 'warn' },
    { text: 'Su E tiene cooldown largo (~24s): castígalo en cuanto la falle.', tone: 'good' }
  ],
  Olaf: [
    { text: 'Su R anula todo el CC: no gastes tu stun cuando active Ragnarok, kitea sus hachas.', tone: 'warn' },
    { text: 'Pega y se cura más a poca vida: considera cortacuras temprano y evita alargar duelos.', tone: 'bad' }
  ],
  Mordekaiser: [
    { text: 'Esquiva su E lateralmente y pelea alrededor de tu wave para que su Q no te golpee aislado.', tone: 'good' },
    { text: 'Al nivel 6 su R roba stats: guarda movilidad o pelea cerca de torre.', tone: 'warn' }
  ],
  Garen: [
    { text: 'Interrumpe su regeneración pasiva con poke y evita trades largos cuando usa su W.', tone: 'good' },
    { text: 'Ten cuidado con su ejecución de R (daño verdadero) si bajas del ~30% de vida.', tone: 'warn' }
  ],
  Sett: [
    { text: 'Esquiva el centro de su W (daño verdadero) caminando en diagonal tras él.', tone: 'good' },
    { text: 'No te pongas alineado con minions aliados para que su E no te stunee.', tone: 'warn' }
  ],
  Aatrox: [
    { text: 'Esquiva los bordes de Q1/Q2 y camina hacia dentro en su Q3; prioriza cortacuras.', tone: 'good' },
    { text: 'Rompe las cadenas de su W saliendo por el lateral en cuanto te alcance.', tone: 'warn' }
  ],
  Jax: [
    { text: 'No gastes básicos en su E (Contraataque); retrocede y castígalo cuando entre en CD.', tone: 'good' },
    { text: 'Escala muy fuerte en sidelane: busca trades cortos antes de su primer objeto.', tone: 'warn' }
  ],
  Fiora: [
    { text: 'Pega la pared para esconder tu vital y no lances tu CC obvio dentro de su W (Riposte).', tone: 'good' },
    { text: 'Cuidado con los duelos largos tras su R: corta su curación y niega sus vitales.', tone: 'warn' }
  ],
  Camille: [
    { text: 'Aléjate de los muros para evitar su E rápida y espera a que caiga su escudo pasivo.', tone: 'good' },
    { text: 'No tradees cuando tenga su Q2 cargada (daño verdadero enorme).', tone: 'warn' }
  ],
  Riven: [
    { text: 'Respeta su nivel 1 y 6; castiga las ventanas en las que gasta su Q y E para farmear.', tone: 'good' },
    { text: 'Armadura temprana (Botas blindadas) frena mucho su combo de all-in.', tone: 'info' }
  ],
  Renekton: [
    { text: 'Vigila su barra de furia (>50): si está roja, aléjate para evitar su W potenciada.', tone: 'warn' },
    { text: 'Castígalo cuando falle su E o gaste su W; suele caer un poco en late game.', tone: 'good' }
  ],
  Teemo: [
    { text: 'Usa Escudo de Doran + Fuerzas renovadas para aguantar su poke y compra Lente del oráculo al 6.', tone: 'good' },
    { text: 'Busca all-in en cuanto gaste su Q (ceguera) si eres dependiente de básicos.', tone: 'good' }
  ],
  Nasus: [
    { text: 'Castígalo desde nivel 1 y congela la oleada cerca de tu torre para negarle stacks de Q.', tone: 'good' },
    { text: 'A partir de nivel 6 con R + Trinidad gana casi cualquier 1v1: respeta su all-in.', tone: 'warn' }
  ],
  DrMundo: [
    { text: 'Pisa el vial de su pasiva al romperla para quitarle curación y castiga su Q detrás de minions.', tone: 'good' },
    { text: 'El daño por % vida y cortacuras son clave contra su R en mid/late game.', tone: 'info' }
  ],
  Sion: [
    { text: 'Guarda tu CC para cancelarle su Q cargada y esquiva su R lateralmente.', tone: 'good' },
    { text: 'Después de matarlo, aléjate rápido o usa dash para evitar su pasiva.', tone: 'warn' }
  ],
  Ornn: [
    { text: 'Evita quedar cerca de muros o de su pilar de Q para que no te levante con su E.', tone: 'good' },
    { text: 'No te quedes en línea tras su W (Brittle); retrocede para que no lo detone con un básico.', tone: 'warn' }
  ],
  KSante: [
    { text: 'No te pegues a muros ni te dejes empujar hacia su torre con su W/R.', tone: 'warn' },
    { text: 'Trades cortos sin gastar todo antes de su W; cuando activa su R pierde defensas.', tone: 'good' }
  ],
  Illaoi: [
    { text: 'Si te acierta su E (alma), aléjate o pelea solo si puedes esquivar tentáculos; nunca pelees dentro de su R.', tone: 'bad' },
    { text: 'Juega siempre detrás de tus minions para bloquear su E y limpia sus tentáculos.', tone: 'good' }
  ],
  Gwen: [
    { text: 'Evita pelear mientras tenga su W (Niebla) activa en borde y respeta su Q con 4 stacks.', tone: 'warn' },
    { text: 'Cortacuras reduce mucho su aguante en duelos y peleas de equipo.', tone: 'info' }
  ],
  Urgot: [
    { text: 'Botas blindadas reducen muchísimo su W; evita sus piernas activas y su E.', tone: 'good' },
    { text: 'Si acierta su R al <25% HP te ejecuta: juega respetando tu barra de vida.', tone: 'warn' }
  ],
  Volibear: [
    { text: 'Sal del círculo de su E inmediatamente para negarle escudo y daño.', tone: 'good' },
    { text: 'Evita trades repetidos si tienes su marca de W encima (se cura muchísimo).', tone: 'warn' }
  ],
  Tryndamere: [
    { text: 'Vigila su furia llena al nivel 1-2: no aceptes all-in con críticos gratis.', tone: 'warn' },
    { text: 'Guarda tu CC/slow/Zhonya para aguantar los 5 segundos de su R (Inmortal).', tone: 'good' }
  ],
  Ambessa: [
    { text: 'Castiga las ventanas tras su combo de dashes antes de que recargue energía.', tone: 'good' },
    { text: 'Armadura temprana ayuda mucho contra su tradeo físico y su R.', tone: 'info' }
  ],
  // MID
  Ahri: [
    { text: 'Quédate detrás de minions para bloquear su E (Encanto); si la falla, tienes ventana de trade.', tone: 'good' },
    { text: 'Al nivel 6 tiene 3 dashes con R: avisa rápido de su roaming hacia sidelanes.', tone: 'warn' }
  ],
  Zed: [
    { text: 'Castígalo cuando su W (sombra) esté en CD (~20s) y esquiva sus shurikens.', tone: 'good' },
    { text: 'Tras su R aparece detrás de ti: apunta tu CC ahí y considera Zhonya.', tone: 'warn' }
  ],
  Yasuo: [
    { text: 'Rompe su escudo pasivo con un básico antes de gastar tus habilidades fuertes.', tone: 'good' },
    { text: 'No luches rodeado de tus propios minions (le dan movilidad infinita con su E).', tone: 'warn' }
  ],
  Yone: [
    { text: 'Esquiva su Q3 cargada lateralmente y castígalo cuando su E esté en cooldown.', tone: 'good' },
    { text: 'Recuerda que cuando vuelve de su E siempre regresa al punto exacto donde empezó.', tone: 'info' }
  ],
  Akali: [
    { text: 'Nunca pelees dentro de su W (velo de humo); retrocede hasta que se disipe.', tone: 'warn' },
    { text: 'Su E marca y te mata: muévete entre minions y castiga cuando la falle.', tone: 'good' }
  ],
  Katarina: [
    { text: 'Aléjate de sus dagas en el suelo y guarda tu CC para cortarle su R inmediatamente.', tone: 'good' },
    { text: 'Pings constantes si desaparece de mid: vive de roams y resets.', tone: 'warn' }
  ],
  Syndra: [
    { text: 'Juega lateralmente para esquivar sus Q y evita alinearte entre una esfera y ella (E stun).', tone: 'good' },
    { text: 'Ten cuidado con su ejecución de R al 6+ cuando acumula esquirlas.', tone: 'warn' }
  ],
  Lux: [
    { text: 'Botas tempranas ayudan a esquivar Q/E; si falla la Q es totalmente vulnerable.', tone: 'good' },
    { text: 'Ojo con su combo Q+R desde arbustos si vas bajo de vida.', tone: 'warn' }
  ],
  Orianna: [
    { text: 'Vigila siempre la posición de su bola, no solo la de Orianna.', tone: 'info' },
    { text: 'No te agrupes en peleas de equipo cuando tenga su R lista.', tone: 'warn' }
  ],
  Viktor: [
    { text: 'Mantente fuera del ángulo de su E y aprovecha su poca movilidad antes de sus mejoras.', tone: 'good' },
    { text: 'Su R cancela canalizaciones; no te quedes dentro de su campo de gravedad (W).', tone: 'warn' }
  ],
  Sylas: [
    { text: 'Esquiva su E2 detrás de minions y lleva cortacuras contra la curación de su W.', tone: 'good' },
    { text: 'Vigila si tu R es muy fuerte robada por él antes de forzar peleas.', tone: 'warn' }
  ],
  Fizz: [
    { text: 'No gastes tu habilidad clave antes de que use su E (Salto); castígalo cuando caiga.', tone: 'good' },
    { text: 'Mantén distancia al nivel 6 para que su R no te alcance a rango máximo.', tone: 'warn' }
  ],
  Leblanc: [
    { text: 'Empuja la ola para obligarla a gastar su W en farmear y no en pokearte.', tone: 'good' },
    { text: 'No persigas al clon ni juegues bajo de vida en línea; usa RM temprana.', tone: 'warn' }
  ],
  Malzahar: [
    { text: 'Rompe su escudo pasivo antes de tu combo y limpia sus bichos (W) para evitar push.', tone: 'good' },
    { text: 'Al nivel 6 su R es supresión garantizada: juega seguro si el jungla rival está cerca.', tone: 'warn' }
  ],
  Vladimir: [
    { text: 'Cortacuras temprano y respeta su Q roja potenciada (barra amarilla).', tone: 'good' },
    { text: 'Si gasta su W (charco) tiene ~28s de CD: ventana perfecta de all-in o gank.', tone: 'good' }
  ],
  // JUNGLE
  Viego: [
    { text: 'Aléjate cuando un aliado esté a punto de morir para que no encadene posesiones.', tone: 'warn' },
    { text: 'Guarda tu CC para cuando salga de su niebla (E) o cargue su W.', tone: 'good' }
  ],
  LeeSin: [
    { text: 'Quédate detrás de minions para bloquear su Q y evita el Insec hacia su equipo.', tone: 'good' },
    { text: 'Es muy fuerte en early: respeta sus ganks tempranos y escala.', tone: 'warn' }
  ],
  Kayn: [
    { text: 'Lucha en espacios abiertos y controla su entrada por muros con visión profunda.', tone: 'good' },
    { text: 'Vs Kayn rojo (Rhaast) prioriza cortacuras; vs azul (asesino) defensa física.', tone: 'info' }
  ],
  Briar: [
    { text: 'Lleva cortacuras y prepárate para cc/kiting cuando se lance en frenesí (W).', tone: 'good' },
    { text: 'Esquiva lateralmente su R global al escuchar la alerta sonora.', tone: 'warn' }
  ],
  Nocturne: [
    { text: 'Al nivel 6 juega pegado a tu torre/equipo en cuanto apague las luces con su R.', tone: 'warn' },
    { text: 'No lances tu único CC en su escudo de hechizos (W); rómpelo antes.', tone: 'good' }
  ],
  Warwick: [
    { text: 'Cortacuras desde temprano: su curación se dispara bajo el 50% de vida.', tone: 'good' },
    { text: 'No te quedes a poca vida en línea sin visión o vendrá corriendo por su pasiva W.', tone: 'warn' }
  ],
  MasterYi: [
    { text: 'Guarda el CC duro para cuando salga de su Q (Alpha Strike) y enfócale rápido.', tone: 'good' },
    { text: 'Zhonya o armadura cortan su ventana de resets de R.', tone: 'info' }
  ],
  // ADC
  Jinx: [
    { text: 'Cuidado con dar el primer reset en peleas: con su pasiva arrasa toda la teamfight.', tone: 'warn' },
    { text: 'Castiga su falta de dashes al inicio antes de que consiga 2-3 objetos.', tone: 'good' }
  ],
  Kaisa: [
    { text: 'Juega dentro de tus minions para repartir su Q (aislada hace mucho más daño).', tone: 'good' },
    { text: 'Esquiva su W y respeta su escudo de R para divearte si quedas marcado.', tone: 'warn' }
  ],
  Caitlyn: [
    { text: 'Vigila trampas ocultas detrás de torres/arbustos y no aceptes poke gratis por rango.', tone: 'warn' },
    { text: 'Si gasta su E (red) queda expuesta para all-in o gank.', tone: 'good' }
  ],
  Ezreal: [
    { text: 'Usa los minions como escudo frente a su Q y castiga en cuanto gaste su E.', tone: 'good' },
    { text: 'Ojo con su R global si te vas a base con poca vida.', tone: 'warn' }
  ],
  Smolder: [
    { text: 'Presiónalo fuerte en early para atrasar sus stacks (225 = ejecución verdadera).', tone: 'good' },
    { text: 'Alarga la pelea solo si puedes matarlo; en late game gana casi cualquier 5v5.', tone: 'warn' }
  ],
  Vayne: [
    { text: 'No te pegues a paredes (su E te stunea) y usa Lente/Pink contra su invisibilidad de R.', tone: 'good' },
    { text: 'Su early es débil: presiónala en línea y niega farm antes del nivel 6.', tone: 'good' }
  ],
  Draven: [
    { text: 'Apunta tus habilidades al punto donde caen sus hachas y no le regales kills tempranas.', tone: 'good' },
    { text: 'Evita intercambios prolongados a nivel 1-3: casi siempre gana en daño puro.', tone: 'warn' }
  ],
  // SUPPORT
  Thresh: [
    { text: 'Juega detrás de minions para bloquear su Q y corta la entrada del jungla que venga con linterna.', tone: 'good' },
    { text: 'Si falla su gancho (Q) tienes ventana agresiva de varios segundos.', tone: 'good' }
  ],
  Nautilus: [
    { text: 'Mantén minions entre ambos y respeta el hitbox ancho de su gancho (Q).', tone: 'warn' },
    { text: 'Con su R asegurada juega seguro si estás bajo de vida o sin Flash.', tone: 'warn' }
  ],
  Blitzcrank: [
    { text: 'Nunca te pares en línea recta sin minions; si falla su Q (~20s) abusa la línea.', tone: 'good' },
    { text: 'Controla los arbustos de bot para evitar ganchos a ciegas.', tone: 'warn' }
  ],
  Morgana: [
    { text: 'Esquiva su Q (raíz muy larga) y castiga cuando su Escudo Negro (E) esté en CD (~26s).', tone: 'good' },
    { text: 'Usa daño físico o rompe su escudo mágico antes de lanzar tu CC principal.', tone: 'info' }
  ],
  Pyke: [
    { text: 'Juega con visión y cuidado al <30% HP por su ejecución de R.', tone: 'warn' },
    { text: 'Esquiva su E lateralmente y avisa cuando desaparezca (roamea mucho).', tone: 'good' }
  ],
  Leona: [
    { text: 'Mantén distancia en nivel 2-3 y castiga si falla su E; su W la hace muy tanque.', tone: 'good' },
    { text: 'Tenacidad / Mercurio reducen muchísimo la duración de su cadena de CC.', tone: 'info' }
  ],
  Lulu: [
    { text: 'Respeta su polimorfismo (W) al hacer dive sobre su ADC; no saltes a lo loco.', tone: 'warn' },
    { text: 'Si gasta E/W para proteger, cambia foco hacia ella o fuerza la retirada.', tone: 'good' }
  ],
  Soraka: [
    { text: 'Enfoca primero a Soraka o aplica cortacuras temprano; no pegues solo al ADC.', tone: 'good' },
    { text: 'Esquiva su Q para negarle regeneración gratis y velocidad de movimiento.', tone: 'good' }
  ],
  Senna: [
    { text: 'Cuidado con su poke constante a rango y evita darle almas gratis en intercambios cortos.', tone: 'warn' },
    { text: 'Es muy frágil: si la atrapas con CC o all-in cae rapidísimo.', tone: 'good' }
  ],
  Zyra: [
    { text: 'Pisa sus semillas cuando sea seguro y esquiva su raíz (E) fuera del borde.', tone: 'good' },
    { text: 'Evita pelear alrededor de sus plantas cuando lanza su R.', tone: 'warn' }
  ],
  Brand: [
    { text: 'No te pegues a tus aliados en teamfight para evitar los rebotes de su R y pasiva.', tone: 'warn' },
    { text: 'Esquiva su W y castiga su falta de movilidad en cuanto falle su Q (stun).', tone: 'good' }
  ]
};

function dmgLabel(adaptiveType) {
  if (adaptiveType === 'MAGIC_DAMAGE') return 'AP';
  if (adaptiveType === 'PHYSICAL_DAMAGE') return 'AD';
  return 'Mixto';
}

export function buildMatchupInsights({
  champ,
  opp,
  role = 'MIDDLE',
  theirTeamIds = [],
  opggCounterEntry = null,
  staticData
}) {
  if (!champ) return null;

  const myStats = champ.baseStats || { hp: 0, ms: 0, range: 0, armor: 0, mr: 0, ad: 0 };
  const myCooldowns = champ.abilityCooldowns || [];

  if (!opp) {
    const tips = [
      {
        text: `Perfil de ${champ.name}: daño ${dmgLabel(champ.adaptiveType)}, rango ${myStats.range || '—'}, vel. mov. ${myStats.ms || '—'}.`,
        tone: 'info'
      },
      {
        text: 'Haz clic en un campeón rival para activar las claves exactas del matchup, cooldowns y plan de línea.',
        tone: 'info'
      }
    ];
    return {
      hasOpponent: false,
      verdict: null,
      comparison: null,
      oppCooldowns: [],
      myCooldowns,
      tips
    };
  }

  const oppStats = opp.baseStats || { hp: 0, ms: 0, range: 0, armor: 0, mr: 0, ad: 0 };
  const oppCooldowns = opp.abilityCooldowns || [];

  // Verdict from real OP.GG matchup WR
  let verdict;
  if (opggCounterEntry && opggCounterEntry.play >= 25) {
    const wr = opggCounterEntry.champWinRate;
    if (wr >= 52.0) {
      verdict = { label: 'Matchup Favorable', tone: 'good', winRate: wr, games: opggCounterEntry.play };
    } else if (wr >= 48.5) {
      verdict = { label: 'Matchup de Skill', tone: 'warn', winRate: wr, games: opggCounterEntry.play };
    } else {
      verdict = { label: 'Matchup Difícil', tone: 'bad', winRate: wr, games: opggCounterEntry.play };
    }
  } else {
    verdict = { label: `${champ.name} vs ${opp.name}`, tone: 'neutral', winRate: null, games: 0 };
  }

  const tips = [];
  const pushTip = (text, tone = 'info') => {
    if (!text) return;
    if (tips.some((t) => t.text === text)) return;
    tips.push({ text, tone });
  };

  // 1. Curated high-elo counterplay playbook
  const curated = CHAMPION_PLAYBOOK[opp.key] || [];
  for (const item of curated) {
    pushTip(item.text, item.tone);
  }

  // 2. Dynamic range & mobility insights
  const rangeDiff = (myStats.range || 0) - (oppStats.range || 0);
  if (rangeDiff >= 150) {
    pushTip(`Ventaja de rango (+${rangeDiff}): pokea y castiga cada minion sin regalar all-in.`, 'good');
  } else if (rangeDiff <= -150) {
    pushTip(`Desventaja de rango (${rangeDiff}): evita poke gratis; busca trades al acercarte o tras sus CDs.`, 'warn');
  }

  // 3. Base defense vulnerability
  if (champ.adaptiveType === 'MAGIC_DAMAGE' && oppStats.armor - oppStats.mr >= 7) {
    pushTip(`${opp.name} tiene poca RM base (${oppStats.mr} RM vs ${oppStats.armor} Arm.): tu daño AP le duele más.`, 'good');
  } else if (champ.adaptiveType === 'PHYSICAL_DAMAGE' && oppStats.armor <= 28) {
    pushTip(`${opp.name} tiene armadura base baja (${oppStats.armor}): tus trades físicos tempranos rinden mucho.`, 'good');
  }

  // 4. Healer warning
  if (HEALERS.has(opp.key)) {
    pushTip(`${opp.name} tiene mucha curación/sostenimiento: valora cortacuras temprano si trades se alargan.`, 'warn');
  }

  // 5. Longest basic cooldown punish window
  const basics = oppCooldowns.filter((c) => c.key !== 'R').sort((a, b) => b.cd1 - a.cd1);
  if (basics[0] && basics[0].cd1 >= 12) {
    pushTip(`Ventana clave: su ${basics[0].key} (${basics[0].name}) tiene ${basics[0].cd1}s de CD inicial.`, 'good');
  }

  // 6. Team composition context warning
  const enemies = (theirTeamIds || []).map((id) => staticData?.championsById?.[Number(id)]).filter(Boolean);
  const ccEnemies = enemies.filter((e) => (e.attributeRatings?.control ?? 0) >= 2).length;
  if (ccEnemies >= 3) {
    pushTip(`Equipo rival con mucho CC (${ccEnemies} champs): prioriza Tenacidad / Botas de mercurio.`, 'warn');
  }

  return {
    hasOpponent: true,
    role,
    verdict,
    comparison: {
      myRange: myStats.range,
      oppRange: oppStats.range,
      rangeDiff,
      myMs: myStats.ms,
      oppMs: oppStats.ms,
      msDiff: (myStats.ms || 0) - (oppStats.ms || 0),
      oppArmor: oppStats.armor,
      oppMr: oppStats.mr,
      oppHp: oppStats.hp,
      oppDamageType: dmgLabel(opp.adaptiveType)
    },
    oppCooldowns,
    myCooldowns,
    tips: tips.slice(0, 4)
  };
}
