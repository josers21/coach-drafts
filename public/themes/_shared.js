(function () {
  var V = '16.24.1';
  var icon = function (k) { return 'https://ddragon.leagueoflegends.com/cdn/' + V + '/img/champion/' + k + '.png'; };
  var splash = function (k) { return 'https://ddragon.leagueoflegends.com/cdn/img/champion/splash/' + k + '_0.jpg'; };
  var loading = function (k) { return 'https://ddragon.leagueoflegends.com/cdn/img/champion/loading/' + k + '_0.jpg'; };
  var itemIcon = function (id) { return 'https://ddragon.leagueoflegends.com/cdn/' + V + '/img/item/' + id + '.png'; };
  var runeIcon = function (p) { return 'https://ddragon.leagueoflegends.com/cdn/img/' + p; };

  var SHARDS = {
    as: { name: '+10% Vel. Ataque', icon: runeIcon('perk-images/StatMods/StatModsAttackSpeedIcon.png') },
    af: { name: '+9 Fuerza adaptable', icon: runeIcon('perk-images/StatMods/StatModsAdaptiveForceIcon.png') },
    ah: { name: '+8 Vel. Habilidad', icon: runeIcon('perk-images/StatMods/StatModsCDRScalingIcon.png') },
    hp: { name: '+10-180 Vida', icon: runeIcon('perk-images/StatMods/StatModsHealthScalingIcon.png') }
  };

  window.LOLAPP_FINALISTS = ['01', '02', '04', '06'];

  window.LOLAPP_THEMES = [
    {
      id: '01',
      file: '01-hextech-arcane.html',
      name: 'Hextech Arcane',
      layoutStyle: 'Hero Splash #1 + Grid 2×N',
      category: 'Oscuro',
      featured: true,
      desc: 'Elegancia Piltover en azul obsidiana, oro cepillado y turquesa Hextech con pick #1 en splash panorámico y medidor SVG.',
      swatches: ['#091428', '#c8aa6e', '#0ac8b9', '#1e283c']
    },
    {
      id: '02',
      file: '02-esports-broadcast.html',
      name: 'LEC / Worlds Broadcast',
      layoutStyle: 'Barra TV arriba + Cartas Verticales',
      category: 'Oscuro',
      featured: true,
      desc: 'Estética de retransmisión oficial de esports: Blue vs Red arriba con bans y 6 cartas verticales de pantalla de carga.',
      swatches: ['#07080c', '#00a8ff', '#ff2854', '#ffd60a']
    },
    {
      id: '03',
      file: '03-minimal-light-swiss.html',
      name: 'Swiss Minimal Light',
      layoutStyle: 'Tabla de Datos Limpia',
      category: 'Claro',
      desc: 'Estilo Apple/Linear en blanco limpio con líneas finas y tabla ordenada de avatares, tier, win rate y puntuación.',
      swatches: ['#f6f7fb', '#ffffff', '#0f172a', '#2563eb']
    },
    {
      id: '04',
      file: '04-cyberpunk-neon.html',
      name: 'Cyberpunk Zaun Neon',
      layoutStyle: 'Grid 3 Cols + Mini-barras HUD',
      category: 'Estilizado',
      featured: true,
      desc: 'Negro violeta con magenta y cian eléctrico, bordes recortados, sheen holográfico y barras HUD (Matchup / Comp / Tier).',
      swatches: ['#080412', '#ff1f8e', '#00f5d4', '#ffe600']
    },
    {
      id: '05',
      file: '05-aurora-glass.html',
      name: 'Aurora Glassmorphism',
      layoutStyle: 'Bento Cristal + Dock Superior',
      category: 'Estilizado',
      desc: 'Fondo aurora boreal difuminado con paneles de cristal esmerilado y un bento grid donde destacan los 2 mejores picks.',
      swatches: ['#0c1222', '#38bdf8', '#a855f7', '#2dd4bf']
    },
    {
      id: '06',
      file: '06-retro-terminal.html',
      name: 'Retro Terminal CRT',
      layoutStyle: 'TUI Monoespacio + Barras ASCII',
      category: 'Estilizado',
      featured: true,
      desc: 'Estación hacker tmux en fósforo verde, cian y ámbar con barras ASCII, navegación por flechas ↑/↓ y comandos CLI.',
      swatches: ['#050906', '#38ff7a', '#3ee8ff', '#ffb703']
    },
    {
      id: '07',
      file: '07-neo-brutalism.html',
      name: 'Neo-Brutalism Pop',
      layoutStyle: 'Cartas Coleccionables Cómic',
      category: 'Claro',
      desc: 'Crema cálido con bordes negros gruesos, sombras duras y sellos llamativos de color amarillo, coral y cobalto.',
      swatches: ['#fff8eb', '#ffd23f', '#ff595e', '#111111']
    },
    {
      id: '08',
      file: '08-nordic-slate-zen.html',
      name: 'Nordic Slate Zen',
      layoutStyle: 'Lista Serena con Desglose',
      category: 'Oscuro',
      desc: 'Paleta Nord suave de baja fatiga visual con tarjetas redondeadas y barras claras para Matchup, Composición y Tier.',
      swatches: ['#1e232b', '#88c0d0', '#a3be8c', '#ebcb8b']
    },
    {
      id: '09',
      file: '09-spirit-blossom.html',
      name: 'Spirit Blossom Ionia',
      layoutStyle: 'Galería Vertical de Retratos',
      category: 'Claro',
      desc: 'Marfil rosado luminoso, tinta ciruela, flor de cerezo y jade espiritual con retratos verticales ilustrados.',
      swatches: ['#fcf5f8', '#e05286', '#269e9c', '#2b1c3d']
    },
    {
      id: '10',
      file: '10-noxus-tactical.html',
      name: 'Noxus Carbon Tactical',
      layoutStyle: 'Matriz por Prioridad (3 Tiers)',
      category: 'Oscuro',
      desc: 'Carbono mate agresivo con escarlata y brasa naranja; agrupa campeones en Prioridad Alta, Sólidos y Evitar.',
      swatches: ['#0e0e11', '#dc2626', '#f97316', '#27272a']
    }
  ];

  window.LOLAPP_DRAFT = {
    patch: '16.24.1',
    role: 'TOP',
    roleLabel: 'Top Lane',
    summoner: 'XLR8#TEN10',
    ram: '68 MB',
    phase: 'BAN_PICK',
    opponent: { key: 'Malphite', name: 'Malphite', icon: icon('Malphite') },
    allies: [
      { role: 'TOP', name: 'Tú (eligiendo)', key: 'Mordekaiser', icon: icon('Mordekaiser'), isMe: true },
      { role: 'JGL', name: 'Talon', key: 'Talon', icon: icon('Talon') },
      { role: 'MID', name: "K'Sante", key: 'KSante', icon: icon('KSante') },
      { role: 'ADC', name: "Kog'Maw", key: 'KogMaw', icon: icon('KogMaw') },
      { role: 'SUP', name: 'Morgana', key: 'Morgana', icon: icon('Morgana') }
    ],
    enemies: [
      { role: 'TOP', name: 'Malphite', key: 'Malphite', icon: icon('Malphite'), isOpp: true },
      { role: 'JGL', name: 'Fizz', key: 'Fizz', icon: icon('Fizz') },
      { role: 'MID', name: 'Smolder', key: 'Smolder', icon: icon('Smolder') },
      { role: 'ADC', name: 'Ezreal', key: 'Ezreal', icon: icon('Ezreal') },
      { role: 'SUP', name: 'Senna', key: 'Senna', icon: icon('Senna') }
    ],
    allyBans: [
      { name: 'Viego', icon: icon('Viego') },
      { name: 'Aatrox', icon: icon('Aatrox') },
      { name: 'Brand', icon: icon('Brand') },
      { name: 'Leona', icon: icon('Leona') },
      { name: 'Malzahar', icon: icon('Malzahar') }
    ],
    enemyBans: [
      { name: 'Darius', icon: icon('Darius') },
      { name: 'Sylas', icon: icon('Sylas') },
      { name: 'Ambessa', icon: icon('Ambessa') },
      { name: 'Lulu', icon: icon('Lulu') },
      { name: 'Yone', icon: icon('Yone') }
    ],
    bans: [
      { name: 'Viego', icon: icon('Viego') },
      { name: 'Aatrox', icon: icon('Aatrox') },
      { name: 'Brand', icon: icon('Brand') },
      { name: 'Leona', icon: icon('Leona') },
      { name: 'Malzahar', icon: icon('Malzahar') }
    ],
    summary: { ad: 2, ap: 1, frontline: 1, cc: 2, warning: 'Poco daño AP sostenido vs tanques' }
  };

  function makeUrls(key) {
    var slug = key.toLowerCase();
    return {
      opggUrl: 'https://www.op.gg/champions/' + slug + '/build/top?target_champion=malphite',
      oneTricksUrl: 'https://www.onetricks.gg/champions/builds/' + key + '?matchup=Malphite'
    };
  }

  window.LOLAPP_PICKS = [
    Object.assign({
      id: 82, key: 'Mordekaiser', name: 'Mordekaiser', title: 'El Revenante de Hierro',
      icon: icon('Mordekaiser'), splash: splash('Mordekaiser'), loading: loading('Mordekaiser'),
      scoreTryhard: 86, scoreVariado: 82,
      tier: 2, tierLabel: 'T2', rank: 14, tierWr: 51.3,
      wrVsOpp: 54.0, games: 1632,
      masteryLvl: 7, masteryPts: '120k', isMain: true,
      priority: 'high', damage: 'AP',
      sub: { matchup: 84, comp: 88, tier: 74, mastery: 92 },
      reasons: [
        { text: 'Counter fuerte (54.0% WR vs Malphite)', tone: 'good' },
        { text: 'Aporta daño AP y frontline', tone: 'good' },
        { text: 'Alta maestría (120k)', tone: 'accent' }
      ],
      runePages: [
        {
          label: 'OP.GG #1',
          source: 'OP.GG vs Malphite',
          stats: '64.2% Pick Rate · 54.1% Win Rate · 1.048 partidas',
          primaryTree: 'Precisión', primaryIcon: runeIcon('perk-images/Styles/7201_Precision.png'),
          subTree: 'Valor', subIcon: runeIcon('perk-images/Styles/7204_Resolve.png'),
          primary: [
            { name: 'Conquistador', icon: runeIcon('perk-images/Styles/Precision/Conqueror/Conqueror.png') },
            { name: 'Triunfo', icon: runeIcon('perk-images/Styles/Precision/Triumph.png') },
            { name: 'Leyenda: Presteza', icon: runeIcon('perk-images/Styles/Precision/LegendAlacrity/LegendAlacrity.png') },
            { name: 'Último esfuerzo', icon: runeIcon('perk-images/Styles/Sorcery/LastStand/LastStand.png') }
          ],
          secondary: [
            { name: 'Revestimiento de huesos', icon: runeIcon('perk-images/Styles/Resolve/BonePlating/BonePlating.png') },
            { name: 'Reverberación', icon: runeIcon('perk-images/Styles/Resolve/Revitalize/Revitalize.png') }
          ],
          shards: [SHARDS.as, SHARDS.af, SHARDS.hp]
        },
        {
          label: 'OP.GG #2',
          source: 'OP.GG vs Malphite',
          stats: '21.8% Pick Rate · 55.2% Win Rate · 356 partidas',
          primaryTree: 'Precisión', primaryIcon: runeIcon('perk-images/Styles/7201_Precision.png'),
          subTree: 'Brujería', subIcon: runeIcon('perk-images/Styles/7202_Sorcery.png'),
          primary: [
            { name: 'Conquistador', icon: runeIcon('perk-images/Styles/Precision/Conqueror/Conqueror.png') },
            { name: 'Triunfo', icon: runeIcon('perk-images/Styles/Precision/Triumph.png') },
            { name: 'Leyenda: Presteza', icon: runeIcon('perk-images/Styles/Precision/LegendAlacrity/LegendAlacrity.png') },
            { name: 'Último esfuerzo', icon: runeIcon('perk-images/Styles/Sorcery/LastStand/LastStand.png') }
          ],
          secondary: [
            { name: 'Capa del nimbo', icon: runeIcon('perk-images/Styles/Sorcery/NimbusCloak/6361.png') },
            { name: 'Trascendencia', icon: runeIcon('perk-images/Styles/Sorcery/Transcendence/Transcendence.png') }
          ],
          shards: [SHARDS.as, SHARDS.af, SHARDS.hp]
        }
      ],
      items: [
        { title: 'Iniciales', list: [{ id: '1054', name: 'Escudo de Doran', icon: itemIcon('1054') }, { id: '2003', name: 'Poción de vida', icon: itemIcon('2003') }] },
        { title: 'Botas', list: [{ id: '3047', name: 'Botas blindadas', icon: itemIcon('3047') }, { id: '3111', name: 'Botas de mercurio', icon: itemIcon('3111') }] },
        { title: 'Core (OP.GG)', list: [{ id: '3116', name: 'Cetro de Rylai', icon: itemIcon('3116') }, { id: '4633', name: 'Agrietador', icon: itemIcon('4633') }, { id: '6653', name: 'Liandry', icon: itemIcon('6653') }] },
        { title: 'Situacionales', list: [{ id: '3157', name: 'Zhonya', icon: itemIcon('3157') }, { id: '3065', name: 'Rostro espiritual', icon: itemIcon('3065') }, { id: '6665', name: "Jak'Sho", icon: itemIcon('6665') }] }
      ]
    }, makeUrls('Mordekaiser')),
    Object.assign({
      id: 75, key: 'Nasus', name: 'Nasus', title: 'El Curador de las Arenas',
      icon: icon('Nasus'), splash: splash('Nasus'), loading: loading('Nasus'),
      scoreTryhard: 79, scoreVariado: 85,
      tier: 2, tierLabel: 'T2', rank: 20, tierWr: 50.8,
      wrVsOpp: 57.6, games: 1002,
      masteryLvl: 5, masteryPts: '42k', isMain: false,
      priority: 'high', damage: 'AD',
      sub: { matchup: 93, comp: 80, tier: 72, mastery: 56 },
      reasons: [
        { text: 'Counter fuerte (57.6% WR vs Malphite)', tone: 'good' },
        { text: 'Escala gratis vs Malphite', tone: 'good' },
        { text: 'Aporta frontline y CC', tone: 'neutral' }
      ],
      runePages: [
        {
          label: 'OP.GG #1',
          source: 'OP.GG vs Malphite',
          stats: '58.4% Pick Rate · 57.9% Win Rate · 585 partidas',
          primaryTree: 'Valor', primaryIcon: runeIcon('perk-images/Styles/7204_Resolve.png'),
          subTree: 'Inspiración', subIcon: runeIcon('perk-images/Styles/7203_Whimsy.png'),
          primary: [
            { name: 'Garras del inmortal', icon: runeIcon('perk-images/Styles/Resolve/GraspOfTheUndying/GraspOfTheUndying.png') },
            { name: 'Demoler', icon: runeIcon('perk-images/Styles/Resolve/Demolish/Demolish.png') },
            { name: 'Fuerzas renovadas', icon: runeIcon('perk-images/Styles/Resolve/SecondWind/SecondWind.png') },
            { name: 'Sobrecrecimiento', icon: runeIcon('perk-images/Styles/Resolve/Overgrowth/Overgrowth.png') }
          ],
          secondary: [
            { name: 'Entrega de galletas', icon: runeIcon('perk-images/Styles/Inspiration/BiscuitDelivery/BiscuitDelivery.png') },
            { name: 'Velocidad de acercamiento', icon: runeIcon('perk-images/Styles/Inspiration/ApproachVelocity/ApproachVelocity.png') }
          ],
          shards: [SHARDS.ah, SHARDS.af, SHARDS.hp]
        },
        {
          label: 'OP.GG #2',
          source: 'OP.GG vs Malphite',
          stats: '26.1% Pick Rate · 58.3% Win Rate · 261 partidas',
          primaryTree: 'Precisión', primaryIcon: runeIcon('perk-images/Styles/7201_Precision.png'),
          subTree: 'Valor', subIcon: runeIcon('perk-images/Styles/7204_Resolve.png'),
          primary: [
            { name: 'Pies veloces', icon: runeIcon('perk-images/Styles/Precision/FleetFootwork/FleetFootwork.png') },
            { name: 'Triunfo', icon: runeIcon('perk-images/Styles/Precision/Triumph.png') },
            { name: 'Leyenda: Presteza', icon: runeIcon('perk-images/Styles/Precision/LegendAlacrity/LegendAlacrity.png') },
            { name: 'Último esfuerzo', icon: runeIcon('perk-images/Styles/Sorcery/LastStand/LastStand.png') }
          ],
          secondary: [
            { name: 'Fuerzas renovadas', icon: runeIcon('perk-images/Styles/Resolve/SecondWind/SecondWind.png') },
            { name: 'Sobrecrecimiento', icon: runeIcon('perk-images/Styles/Resolve/Overgrowth/Overgrowth.png') }
          ],
          shards: [SHARDS.ah, SHARDS.af, SHARDS.hp]
        }
      ],
      items: [
        { title: 'Iniciales', list: [{ id: '1054', name: 'Escudo de Doran', icon: itemIcon('1054') }, { id: '2003', name: 'Poción de vida', icon: itemIcon('2003') }] },
        { title: 'Botas', list: [{ id: '3111', name: 'Botas de mercurio', icon: itemIcon('3111') }, { id: '3158', name: 'Lucidez', icon: itemIcon('3158') }] },
        { title: 'Core (OP.GG)', list: [{ id: '3078', name: 'Fuerza de trinidad', icon: itemIcon('3078') }, { id: '3110', name: 'Corazón helado', icon: itemIcon('3110') }, { id: '3065', name: 'Rostro espiritual', icon: itemIcon('3065') }] },
        { title: 'Situacionales', list: [{ id: '3742', name: 'Coraza del muerto', icon: itemIcon('3742') }, { id: '3053', name: 'Calibrador de Sterak', icon: itemIcon('3053') }, { id: '6665', name: "Jak'Sho", icon: itemIcon('6665') }] }
      ]
    }, makeUrls('Nasus')),
    Object.assign({
      id: 36, key: 'DrMundo', name: 'Dr. Mundo', title: 'El Loco de Zaun',
      icon: icon('DrMundo'), splash: splash('DrMundo'), loading: loading('DrMundo'),
      scoreTryhard: 77, scoreVariado: 81,
      tier: 2, tierLabel: 'T2', rank: 13, tierWr: 51.2,
      wrVsOpp: 56.6, games: 1523,
      masteryLvl: 6, masteryPts: '65k', isMain: false,
      priority: 'high', damage: 'AD',
      sub: { matchup: 90, comp: 76, tier: 75, mastery: 68 },
      reasons: [
        { text: 'Counter fuerte (56.6% WR vs Malphite)', tone: 'good' },
        { text: 'Bloquea Q/R de Malphite con pasiva', tone: 'good' }
      ],
      runePages: [
        {
          label: 'OP.GG #1',
          source: 'OP.GG vs Malphite',
          stats: '71.0% Pick Rate · 56.8% Win Rate · 1.081 partidas',
          primaryTree: 'Valor', primaryIcon: runeIcon('perk-images/Styles/7204_Resolve.png'),
          subTree: 'Inspiración', subIcon: runeIcon('perk-images/Styles/7203_Whimsy.png'),
          primary: [
            { name: 'Garras del inmortal', icon: runeIcon('perk-images/Styles/Resolve/GraspOfTheUndying/GraspOfTheUndying.png') },
            { name: 'Demoler', icon: runeIcon('perk-images/Styles/Resolve/Demolish/Demolish.png') },
            { name: 'Fuerzas renovadas', icon: runeIcon('perk-images/Styles/Resolve/SecondWind/SecondWind.png') },
            { name: 'Sobrecrecimiento', icon: runeIcon('perk-images/Styles/Resolve/Overgrowth/Overgrowth.png') }
          ],
          secondary: [
            { name: 'Calzado mágico', icon: runeIcon('perk-images/Styles/Inspiration/MagicalFootwear/MagicalFootwear.png') },
            { name: 'Velocidad de acercamiento', icon: runeIcon('perk-images/Styles/Inspiration/ApproachVelocity/ApproachVelocity.png') }
          ],
          shards: [SHARDS.as, SHARDS.hp, SHARDS.hp]
        },
        {
          label: 'OP.GG #2',
          source: 'OP.GG vs Malphite',
          stats: '17.4% Pick Rate · 55.9% Win Rate · 265 partidas',
          primaryTree: 'Valor', primaryIcon: runeIcon('perk-images/Styles/7204_Resolve.png'),
          subTree: 'Precisión', subIcon: runeIcon('perk-images/Styles/7201_Precision.png'),
          primary: [
            { name: 'Garras del inmortal', icon: runeIcon('perk-images/Styles/Resolve/GraspOfTheUndying/GraspOfTheUndying.png') },
            { name: 'Demoler', icon: runeIcon('perk-images/Styles/Resolve/Demolish/Demolish.png') },
            { name: 'Fuerzas renovadas', icon: runeIcon('perk-images/Styles/Resolve/SecondWind/SecondWind.png') },
            { name: 'Sobrecrecimiento', icon: runeIcon('perk-images/Styles/Resolve/Overgrowth/Overgrowth.png') }
          ],
          secondary: [
            { name: 'Triunfo', icon: runeIcon('perk-images/Styles/Precision/Triumph.png') },
            { name: 'Leyenda: Presteza', icon: runeIcon('perk-images/Styles/Precision/LegendAlacrity/LegendAlacrity.png') }
          ],
          shards: [SHARDS.as, SHARDS.hp, SHARDS.hp]
        }
      ],
      items: [
        { title: 'Iniciales', list: [{ id: '1054', name: 'Escudo de Doran', icon: itemIcon('1054') }, { id: '2003', name: 'Poción de vida', icon: itemIcon('2003') }] },
        { title: 'Botas', list: [{ id: '3009', name: 'Botas de rapidez', icon: itemIcon('3009') }, { id: '3047', name: 'Blindadas', icon: itemIcon('3047') }] },
        { title: 'Core (OP.GG)', list: [{ id: '3084', name: 'Corazón de acero', icon: itemIcon('3084') }, { id: '3083', name: 'Warmog', icon: itemIcon('3083') }, { id: '3748', name: 'Hidra titánica', icon: itemIcon('3748') }] },
        { title: 'Situacionales', list: [{ id: '3065', name: 'Rostro espiritual', icon: itemIcon('3065') }, { id: '3075', name: 'Malla de espinas', icon: itemIcon('3075') }, { id: '3742', name: 'Coraza del muerto', icon: itemIcon('3742') }] }
      ]
    }, makeUrls('DrMundo')),
    Object.assign({
      id: 887, key: 'Gwen', name: 'Gwen', title: 'La Costurera Sagrada',
      icon: icon('Gwen'), splash: splash('Gwen'), loading: loading('Gwen'),
      scoreTryhard: 76, scoreVariado: 75,
      tier: 2, tierLabel: 'T2', rank: 18, tierWr: 50.6,
      wrVsOpp: 54.0, games: 832,
      masteryLvl: 7, masteryPts: '110k', isMain: true,
      priority: 'solid', damage: 'AP',
      sub: { matchup: 83, comp: 72, tier: 71, mastery: 88 },
      reasons: [
        { text: 'Counter fuerte (54.0% WR vs Malphite)', tone: 'good' },
        { text: 'Derrite tanques con daño verdadero', tone: 'good' }
      ],
      runePages: [
        {
          label: 'OP.GG #1',
          source: 'OP.GG vs Malphite',
          stats: '69.1% Pick Rate · 54.3% Win Rate · 575 partidas',
          primaryTree: 'Precisión', primaryIcon: runeIcon('perk-images/Styles/7201_Precision.png'),
          subTree: 'Valor', subIcon: runeIcon('perk-images/Styles/7204_Resolve.png'),
          primary: [
            { name: 'Conquistador', icon: runeIcon('perk-images/Styles/Precision/Conqueror/Conqueror.png') },
            { name: 'Claridad mental', icon: runeIcon('perk-images/Styles/Precision/PresenceOfMind/PresenceOfMind.png') },
            { name: 'Leyenda: Presteza', icon: runeIcon('perk-images/Styles/Precision/LegendAlacrity/LegendAlacrity.png') },
            { name: 'Último esfuerzo', icon: runeIcon('perk-images/Styles/Sorcery/LastStand/LastStand.png') }
          ],
          secondary: [
            { name: 'Revestimiento de huesos', icon: runeIcon('perk-images/Styles/Resolve/BonePlating/BonePlating.png') },
            { name: 'Sobrecrecimiento', icon: runeIcon('perk-images/Styles/Resolve/Overgrowth/Overgrowth.png') }
          ],
          shards: [SHARDS.as, SHARDS.af, SHARDS.hp]
        },
        {
          label: 'OP.GG #2',
          source: 'OP.GG vs Malphite',
          stats: '18.2% Pick Rate · 53.4% Win Rate · 151 partidas',
          primaryTree: 'Precisión', primaryIcon: runeIcon('perk-images/Styles/7201_Precision.png'),
          subTree: 'Inspiración', subIcon: runeIcon('perk-images/Styles/7203_Whimsy.png'),
          primary: [
            { name: 'Conquistador', icon: runeIcon('perk-images/Styles/Precision/Conqueror/Conqueror.png') },
            { name: 'Triunfo', icon: runeIcon('perk-images/Styles/Precision/Triumph.png') },
            { name: 'Leyenda: Presteza', icon: runeIcon('perk-images/Styles/Precision/LegendAlacrity/LegendAlacrity.png') },
            { name: 'Último esfuerzo', icon: runeIcon('perk-images/Styles/Sorcery/LastStand/LastStand.png') }
          ],
          secondary: [
            { name: 'Calzado mágico', icon: runeIcon('perk-images/Styles/Inspiration/MagicalFootwear/MagicalFootwear.png') },
            { name: 'Entrega de galletas', icon: runeIcon('perk-images/Styles/Inspiration/BiscuitDelivery/BiscuitDelivery.png') }
          ],
          shards: [SHARDS.as, SHARDS.af, SHARDS.hp]
        }
      ],
      items: [
        { title: 'Iniciales', list: [{ id: '1056', name: 'Anillo de Doran', icon: itemIcon('1056') }, { id: '2003', name: 'Poción de vida', icon: itemIcon('2003') }] },
        { title: 'Botas', list: [{ id: '3047', name: 'Botas blindadas', icon: itemIcon('3047') }, { id: '3111', name: 'Mercurio', icon: itemIcon('3111') }] },
        { title: 'Core (OP.GG)', list: [{ id: '3115', name: 'Diente de Nashor', icon: itemIcon('3115') }, { id: '4633', name: 'Agrietador', icon: itemIcon('4633') }, { id: '3089', name: 'Rabadon', icon: itemIcon('3089') }] },
        { title: 'Situacionales', list: [{ id: '3157', name: 'Zhonya', icon: itemIcon('3157') }, { id: '3135', name: 'Bastón del Vacío', icon: itemIcon('3135') }] }
      ]
    }, makeUrls('Gwen')),
    Object.assign({
      id: 14, key: 'Sion', name: 'Sion', title: 'El Coloso No Muerto',
      icon: icon('Sion'), splash: splash('Sion'), loading: loading('Sion'),
      scoreTryhard: 69, scoreVariado: 77,
      tier: 2, tierLabel: 'T2', rank: 16, tierWr: 50.9,
      wrVsOpp: 54.2, games: 910,
      masteryLvl: 4, masteryPts: '28k', isMain: false,
      priority: 'solid', damage: 'AD',
      sub: { matchup: 85, comp: 78, tier: 73, mastery: 44 },
      reasons: [
        { text: 'Buen matchup (54.2% WR vs Malphite)', tone: 'good' },
        { text: 'Frontline masiva y engage', tone: 'neutral' }
      ],
      runePages: [
        {
          label: 'OP.GG #1',
          source: 'OP.GG vs Malphite',
          stats: '62.0% Pick Rate · 54.2% Win Rate · 564 partidas',
          primaryTree: 'Valor', primaryIcon: runeIcon('perk-images/Styles/7204_Resolve.png'),
          subTree: 'Inspiración', subIcon: runeIcon('perk-images/Styles/7203_Whimsy.png'),
          primary: [
            { name: 'Garras del inmortal', icon: runeIcon('perk-images/Styles/Resolve/GraspOfTheUndying/GraspOfTheUndying.png') },
            { name: 'Demoler', icon: runeIcon('perk-images/Styles/Resolve/Demolish/Demolish.png') },
            { name: 'Condicionamiento', icon: runeIcon('perk-images/Styles/Resolve/Conditioning/Conditioning.png') },
            { name: 'Sobrecrecimiento', icon: runeIcon('perk-images/Styles/Resolve/Overgrowth/Overgrowth.png') }
          ],
          secondary: [
            { name: 'Entrega de galletas', icon: runeIcon('perk-images/Styles/Inspiration/BiscuitDelivery/BiscuitDelivery.png') },
            { name: 'Velocidad de acercamiento', icon: runeIcon('perk-images/Styles/Inspiration/ApproachVelocity/ApproachVelocity.png') }
          ],
          shards: [SHARDS.as, SHARDS.af, SHARDS.hp]
        },
        {
          label: 'OP.GG #2',
          source: 'OP.GG vs Malphite',
          stats: '21.3% Pick Rate · 53.7% Win Rate · 194 partidas',
          primaryTree: 'Inspiración', primaryIcon: runeIcon('perk-images/Styles/7203_Whimsy.png'),
          subTree: 'Valor', subIcon: runeIcon('perk-images/Styles/7204_Resolve.png'),
          primary: [
            { name: 'Libro de hechizos', icon: runeIcon('perk-images/Styles/Inspiration/UnsealedSpellbook/UnsealedSpellbook.png') },
            { name: 'Calzado mágico', icon: runeIcon('perk-images/Styles/Inspiration/MagicalFootwear/MagicalFootwear.png') },
            { name: 'Entrega de galletas', icon: runeIcon('perk-images/Styles/Inspiration/BiscuitDelivery/BiscuitDelivery.png') },
            { name: 'Velocidad de acercamiento', icon: runeIcon('perk-images/Styles/Inspiration/ApproachVelocity/ApproachVelocity.png') }
          ],
          secondary: [
            { name: 'Demoler', icon: runeIcon('perk-images/Styles/Resolve/Demolish/Demolish.png') },
            { name: 'Sobrecrecimiento', icon: runeIcon('perk-images/Styles/Resolve/Overgrowth/Overgrowth.png') }
          ],
          shards: [SHARDS.as, SHARDS.af, SHARDS.hp]
        }
      ],
      items: [
        { title: 'Iniciales', list: [{ id: '1054', name: 'Escudo de Doran', icon: itemIcon('1054') }, { id: '2003', name: 'Poción de vida', icon: itemIcon('2003') }] },
        { title: 'Botas', list: [{ id: '3047', name: 'Botas blindadas', icon: itemIcon('3047') }, { id: '3111', name: 'Mercurio', icon: itemIcon('3111') }] },
        { title: 'Core (OP.GG)', list: [{ id: '3068', name: 'Égida de fuego solar', icon: itemIcon('3068') }, { id: '3084', name: 'Corazón de acero', icon: itemIcon('3084') }, { id: '3075', name: 'Malla de espinas', icon: itemIcon('3075') }] },
        { title: 'Situacionales', list: [{ id: '2504', name: 'Rookern kaénico', icon: itemIcon('2504') }, { id: '6665', name: "Jak'Sho", icon: itemIcon('6665') }] }
      ]
    }, makeUrls('Sion')),
    Object.assign({
      id: 17, key: 'Teemo', name: 'Teemo', title: 'El Explorador Veloz',
      icon: icon('Teemo'), splash: splash('Teemo'), loading: loading('Teemo'),
      scoreTryhard: 42, scoreVariado: 36,
      tier: 3, tierLabel: 'T3', rank: 33, tierWr: 49.4,
      wrVsOpp: 45.3, games: 1522,
      masteryLvl: 7, masteryPts: '180k', isMain: true,
      priority: 'avoid', damage: 'AP',
      sub: { matchup: 22, comp: 54, tier: 51, mastery: 98 },
      reasons: [
        { text: 'Mal matchup (45.3% WR vs Malphite)', tone: 'bad' },
        { text: 'Pierde all-in al nivel 6', tone: 'warn' }
      ],
      runePages: [
        {
          label: 'OP.GG #1',
          source: 'OP.GG vs Malphite',
          stats: '42.7% Pick Rate · 45.3% Win Rate · 1.101 partidas',
          primaryTree: 'Precisión', primaryIcon: runeIcon('perk-images/Styles/7201_Precision.png'),
          subTree: 'Valor', subIcon: runeIcon('perk-images/Styles/7204_Resolve.png'),
          primary: [
            { name: 'Ataque intensificado', icon: runeIcon('perk-images/Styles/Precision/PressTheAttack/PressTheAttack.png') },
            { name: 'Triunfo', icon: runeIcon('perk-images/Styles/Precision/Triumph.png') },
            { name: 'Leyenda: Presteza', icon: runeIcon('perk-images/Styles/Precision/LegendAlacrity/LegendAlacrity.png') },
            { name: 'Último esfuerzo', icon: runeIcon('perk-images/Styles/Sorcery/LastStand/LastStand.png') }
          ],
          secondary: [
            { name: 'Revestimiento de huesos', icon: runeIcon('perk-images/Styles/Resolve/BonePlating/BonePlating.png') },
            { name: 'Sobrecrecimiento', icon: runeIcon('perk-images/Styles/Resolve/Overgrowth/Overgrowth.png') }
          ],
          shards: [SHARDS.as, SHARDS.af, SHARDS.hp]
        },
        {
          label: 'OP.GG #2',
          source: 'OP.GG vs Malphite',
          stats: '14.9% Pick Rate · 46.5% Win Rate · 385 partidas',
          primaryTree: 'Valor', primaryIcon: runeIcon('perk-images/Styles/7204_Resolve.png'),
          subTree: 'Dominación', subIcon: runeIcon('perk-images/Styles/7200_Domination.png'),
          primary: [
            { name: 'Garras del inmortal', icon: runeIcon('perk-images/Styles/Resolve/GraspOfTheUndying/GraspOfTheUndying.png') },
            { name: 'Demoler', icon: runeIcon('perk-images/Styles/Resolve/Demolish/Demolish.png') },
            { name: 'Revestimiento de huesos', icon: runeIcon('perk-images/Styles/Resolve/BonePlating/BonePlating.png') },
            { name: 'Sobrecrecimiento', icon: runeIcon('perk-images/Styles/Resolve/Overgrowth/Overgrowth.png') }
          ],
          secondary: [
            { name: 'Golpe bajo', icon: runeIcon('perk-images/Styles/Domination/CheapShot/CheapShot.png') },
            { name: 'Cazador definitivo', icon: runeIcon('perk-images/Styles/Domination/UltimateHunter/UltimateHunter.png') }
          ],
          shards: [SHARDS.as, SHARDS.af, SHARDS.hp]
        }
      ],
      items: [
        { title: 'Iniciales', list: [{ id: '1056', name: 'Anillo de Doran', icon: itemIcon('1056') }, { id: '2003', name: 'Poción de vida', icon: itemIcon('2003') }] },
        { title: 'Botas', list: [{ id: '3009', name: 'Botas de rapidez', icon: itemIcon('3009') }] },
        { title: 'Core (OP.GG)', list: [{ id: '3087', name: 'Puñal de Statikk', icon: itemIcon('3087') }, { id: '6653', name: 'Liandry', icon: itemIcon('6653') }, { id: '3118', name: 'Malignidad', icon: itemIcon('3118') }] },
        { title: 'Situacionales', list: [{ id: '4645', name: 'Llamasombría', icon: itemIcon('4645') }, { id: '3135', name: 'Bastón del Vacío', icon: itemIcon('3135') }] }
      ]
    }, makeUrls('Teemo'))
  ];

  // Keep backwards compatibility for legacy themes (03, 05, 07, 08, 09, 10)
  window.LOLAPP_PICKS.forEach(function (p) {
    p.runes = p.runePages[0];
  });

  function showPreviewToast(msg) {
    var old = document.querySelector('.lolapp-preview-toast');
    if (old) old.remove();
    var el = document.createElement('div');
    el.className = 'lolapp-preview-toast';
    el.textContent = msg;
    document.body.appendChild(el);
    clearTimeout(showPreviewToast._t);
    showPreviewToast._t = setTimeout(function () {
      if (el.parentNode) el.remove();
    }, 2600);
  }
  window.showPreviewToast = showPreviewToast;

  function injectNavigator(themeId) {
    var themes = window.LOLAPP_THEMES;
    var idx = themes.findIndex(function (t) { return t.id === themeId; });
    if (idx < 0) return;

    var style = document.createElement('style');
    style.textContent = [
      '.lolapp-theme-nav{position:fixed;right:16px;bottom:14px;z-index:9999;display:flex;align-items:center;gap:5px;padding:6px 8px;border-radius:999px;background:rgba(10,14,24,.94);border:1px solid rgba(255,255,255,.18);color:#f8fafc;font:600 11.5px/1 system-ui,Segoe UI,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,.55);backdrop-filter:blur(12px)}',
      '.lolapp-theme-nav a{color:#cbd5e1;text-decoration:none;padding:6px 9px;border-radius:999px;background:rgba(255,255,255,.07);transition:.15s;white-space:nowrap}',
      '.lolapp-theme-nav a:hover{background:rgba(56,189,248,.25);color:#fff}',
      '.lolapp-theme-nav a.curr{background:#38bdf8;color:#06101c;font-weight:800}',
      '.lolapp-theme-nav .tn-sep{width:1px;height:16px;background:rgba(255,255,255,.16);margin:0 2px}',
      '.lolapp-preview-toast{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:10000;padding:10px 16px;border-radius:10px;background:rgba(15,23,42,.96);border:1px solid rgba(56,189,248,.55);color:#f8fafc;font:600 12.5px/1.2 system-ui,Segoe UI,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,.55)}'
    ].join('');
    document.head.appendChild(style);

    var finalistChips = window.LOLAPP_FINALISTS.map(function (fid) {
      var t = themes.find(function (x) { return x.id === fid; });
      if (!t) return '';
      return '<a href="./' + t.file + '" class="' + (fid === themeId ? 'curr' : '') + '" title="' + t.name + '">' + fid + '</a>';
    }).join('');

    var nav = document.createElement('nav');
    nav.className = 'lolapp-theme-nav';
    nav.innerHTML =
      '<span style="padding:0 5px;color:#94a3b8;font-size:10.5px;text-transform:uppercase;letter-spacing:.5px">Finalistas</span>' +
      finalistChips +
      '<span class="tn-sep"></span>' +
      '<a href="./index.html">Galería</a>';
    document.body.appendChild(nav);
  }

  window.initThemePreview = function (opts) {
    var pinned = new Set();
    window.LOLAPP_PICKS.forEach(function (p) { if (p.isMain) pinned.add(p.id); });

    var state = {
      mode: 'tryhard',
      useMasteries: true,
      autoRunes: true,
      autoItems: true,
      selectedId: window.LOLAPP_PICKS[0].id,
      selectedRuneTab: 0,
      pinnedMains: pinned
    };

    function getSortedPicks() {
      return window.LOLAPP_PICKS.slice().map(function (p) {
        var isMainNow = state.pinnedMains.has(p.id);
        var baseScore = state.useMasteries
          ? (state.mode === 'tryhard' ? p.scoreTryhard : p.scoreVariado)
          : Math.round(p.sub.matchup * 0.46 + p.sub.comp * 0.30 + p.sub.tier * 0.24);
        if (state.useMasteries && state.mode === 'tryhard' && isMainNow !== p.isMain) {
          baseScore = Math.max(1, Math.min(99, baseScore + (isMainNow ? 8 : -8)));
        }
        return Object.assign({}, p, {
          score: baseScore,
          isMain: isMainNow,
          runes: p.runePages[state.selectedRuneTab] || p.runePages[0]
        });
      }).sort(function (a, b) { return b.score - a.score; });
    }

    var actions = {
      selectChampion: function (id) {
        state.selectedId = id;
        state.selectedRuneTab = 0;
        refresh();
      },
      selectRuneTab: function (tabIdx) {
        state.selectedRuneTab = tabIdx;
        refresh();
      },
      toggleMain: function (id) {
        var p = window.LOLAPP_PICKS.find(function (x) { return x.id === id; });
        if (state.pinnedMains.has(id)) {
          state.pinnedMains.delete(id);
          if (p) showPreviewToast(p.name + ' quitado de tus Mains');
        } else {
          state.pinnedMains.add(id);
          if (p) showPreviewToast('★ ' + p.name + ' fijado como Main');
        }
        refresh();
      },
      applyRunes: function (champName) {
        showPreviewToast('Runas [LoLApp] ' + champName + ' vs Malphite aplicadas (preview)');
      },
      applyItems: function (champName) {
        showPreviewToast('Set de objetos de ' + champName + ' importado a la tienda (preview)');
      },
      notify: showPreviewToast
    };

    function refresh() {
      var picks = getSortedPicks();
      var selected = picks.find(function (p) { return p.id === state.selectedId; }) || picks[0];
      state.selectedId = selected.id;
      if (opts.renderDraft) opts.renderDraft(window.LOLAPP_DRAFT, state, actions);
      if (opts.renderChampions) {
        opts.renderChampions(picks, state, actions.selectChampion, actions);
      }
      if (opts.renderBuild) opts.renderBuild(selected, window.LOLAPP_DRAFT, state, actions);
    }

    document.querySelectorAll('[data-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.mode = btn.getAttribute('data-mode');
        document.querySelectorAll('[data-mode]').forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-mode') === state.mode);
        });
        showPreviewToast('Modo cambiado a ' + (state.mode === 'tryhard' ? 'Tryhard' : 'Variado'));
        refresh();
      });
    });

    document.querySelectorAll('[data-toggle]').forEach(function (chk) {
      chk.addEventListener('change', function () {
        var key = chk.getAttribute('data-toggle');
        state[key] = chk.checked;
        refresh();
      });
    });

    if (opts.enableKeyboard) {
      document.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
        var picks = getSortedPicks();
        var i = picks.findIndex(function (p) { return p.id === state.selectedId; });
        if (i < 0) return;
        e.preventDefault();
        var nextIdx = e.key === 'ArrowDown'
          ? (i + 1) % picks.length
          : (i - 1 + picks.length) % picks.length;
        actions.selectChampion(picks[nextIdx].id);
      });
    }

    injectNavigator(opts.themeId);
    refresh();
  };
})();
