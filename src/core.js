(function (root, factory) {
  const exportsObj = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.GuionCore = exportsObj;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  const uid = () => {
    try { return crypto.randomUUID().replace(/-/g, ''); }
    catch (e) { return Math.random().toString(36).slice(2, 10); }
  };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const safePhoto = p => {
    if (typeof p !== 'string') return '';
    const s = p.trim();
    return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : '';
  };

  const safeColor = c => (typeof c === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(c.trim())) ? c.trim() : '#3f7be0';
  const wc = s => (s || '').trim() ? s.trim().split(/\s+/).length : 0;

  const blank = () => ({
    cover: {}, tag: '', syn: '', tpl: '3', beats: {}, world: {}, worldMode: 'fantasy',
    chars: [], locs: [], scenes: [], treat: '', script: [], notes: [], vers: [], collab: false, writers: []
  });

  const PAL = ['#e0564a', '#e8963a', '#d9bd2f', '#4fae6b', '#2fa3a8', '#3f7be0', '#8a5be0', '#d65aa8'];
  const OLD = {
    n: 'nreal', e: 'age', q: 'one', f: 'fotro', o: 'trab', d: 'lnac', fa: 'fam', mk: 'evento',
    pe: 'pers', vo: 'habla', va: 'filos', mz: 'habit', ob: 'metal', ne: 'need', mi: 'miedo',
    se: 'secre', df: 'debil', cb: 'cambia', al: 'r_al', an: 'r_an', am: 'r_am', ds: 'r_ds'
  };
  const OLDL = {
    cl: 'Clase social, educación y dinero',
    ho: 'Qué le hace reír y qué lo saca de quicio',
    pq: '¿Por qué lo quiere ahora?',
    ap: '¿Qué se juega?',
    he: 'La herida o la mentira en la que cree',
    co: 'Lo que dice ser frente a lo que es',
    li: 'La línea que jamás cruzaría',
    ai: 'Cómo empieza la historia',
    af: 'Cómo termina',
    sm: 'Símbolo, objeto o frase que lo resume'
  };

  const SECS = [
    ['hist', 'Historia', [['metac', 'Meta a corto plazo'], ['metal', 'Meta a largo plazo'], ['need', 'Necesidad real: lo que de verdad necesita'], ['cini', 'Creencias iniciales'], ['ccamb', 'Creencias cambiadas'], ['cambia', '¿Qué lo lleva a cambiar?'], ['prim', 'Primera aparición'], ['part', 'Participación en la trama'], ['conf', 'Conflicto'], ['moment', 'Momento más decisivo']]],
    ['info', 'Información personal', [['nreal', 'Nombre real'], ['fnac', 'Fecha de nacimiento'], ['lnac', 'Lugar de nacimiento'], ['etnia', 'Etnia/raza'], ['fam', 'Familia']]],
    ['fis', 'Fisonomía', [['altura', 'Altura'], ['peso', 'Peso'], ['cuerpo', 'Cuerpo'], ['piel', 'Color de piel'], ['estc', 'Estilo de cabello'], ['colc', 'Color de cabello'], ['forj', 'Forma de los ojos'], ['colo', 'Color de ojos'], ['rost', 'Forma del rostro'], ['dist', 'Característica distintiva'], ['facial', 'Otras características faciales'], ['postura', 'Postura'], ['fotro', 'Otra apariencia física']]],
    ['vida', 'Vida', [['habil', 'Habilidades'], ['hdes', '¿Cómo se desarrollaron las habilidades?'], ['incomp', 'Incompetencia'], ['fort', 'Fortaleza/talento'], ['debil', 'Debilidades'], ['hobby', 'Hobbies'], ['habit', 'Hábitos'], ['salud', 'Salud'], ['habla', 'Forma de hablar'], ['mascota', 'Mascota'], ['vest', 'Vestimenta'], ['carga', 'Algo que siempre carga consigo/armas/herramientas'], ['acces', 'Accesorios'], ['zona', 'Zona de residencia/entorno'], ['hogar', 'Descripción del hogar'], ['vecin', 'Vecindario'], ['org', 'Organización implicada'], ['ingr', 'Ingresos'], ['trab', 'Trabajo/ocupación'], ['rango', 'Rango/puesto de trabajo'], ['satis', 'Satisfacción con el empleo']]],
    ['act', 'Actitud', [['pers', 'Personalidad'], ['moral', 'Moral'], ['motiv', 'Motivación'], ['desal', 'Desalientos'], ['filos', 'Filosofía'], ['miedo', 'Mayor miedo'], ['autoc', 'Autocontrol'], ['intel', 'Nivel de inteligencia'], ['confz', 'Nivel de confianza']]],
    ['bio', 'Biografía', [['infan', 'Infancia'], ['evento', 'Evento pasado importante'], ['logro', 'Mejor logro'], ['otlog', 'Otros logros'], ['peor', 'Peor momento'], ['fallas', 'Fallas'], ['secre', 'Secretos'], ['mejmem', 'Mejores memorias'], ['peormem', 'Peores memorias']]],
    ['rel', 'Relaciones', [['r_al', 'Aliados y mentores'], ['r_an', 'Quién o qué se le opone'], ['r_am', 'Amor, familia y vínculos clave'], ['r_ds', 'Cómo trata a los desconocidos']]]
  ];

  const HK = ['role', 'age', 'gender', 'one', 'long', 'dream', 'free'];
  const ALL = HK.concat(...SECS.map(x => x[2].map(q => q[0])));
  const fl = (c, k) => { const v = ((c.a || {})[k] || '').trim(); return !!v && v != 'Indefinido'; };
  const pct = c => Math.round(100 * ALL.filter(k => fl(c, k)).length / ALL.length);
  const secN = (c, k) => SECS.find(x => x[0] == k)[2].filter(q => fl(c, q[0])).length;

  const TPL = {
    '3': ['Tres actos', ['#Acto I · Planteamiento', 'Imagen inicial', 'Presentación del protagonista y su mundo', 'Detonante', 'Primer punto de giro', '#Acto II · Confrontación', 'Obstáculos crecientes', 'Punto medio', 'Todo está perdido', 'Segundo punto de giro', '#Acto III · Resolución', 'Clímax', 'Desenlace']],
    's': ['Save the Cat', ['Imagen inicial', 'Tema planteado', 'Preparación', 'Catalizador', 'Debate', 'Paso al Acto II', 'Trama B', 'Diversión y juegos', 'Punto medio', 'Los malos se acercan', 'Todo está perdido', 'Noche oscura del alma', 'Paso al Acto III', 'Final', 'Imagen final']],
    'h': ['Viaje del héroe', ['Mundo ordinario', 'Llamada a la aventura', 'Rechazo de la llamada', 'Encuentro con el mentor', 'Cruce del umbral', 'Pruebas, aliados y enemigos', 'Acercamiento a la cueva más profunda', 'Calvario', 'Recompensa', 'El camino de vuelta', 'Resurrección', 'Regreso con el elixir']]
  };

  const WORLD_TEMPLATES = {
    fantasy: {
      name: 'Fantasía / Ciencia Ficción',
      icon: '✨',
      sections: [
        {
          id: 'geo',
          title: '1. Geografía y entorno físico',
          icon: '🏔️',
          fields: [
            ['geo_where', '¿Dónde y cuándo ocurre la historia?', 'Planeta alienígena, reino fantástico, isla flotante o futuro postapocalíptico...'],
            ['geo_climate', '¿Cómo es el clima y la naturaleza?', 'Estaciones mágicas, lunas dobles, tormentas radiactivas o biomas sobrenaturales...'],
            ['geo_resources', '¿De dónde obtienen los recursos básicos?', 'Agua pura, alimento, cristales de energía, maná o minerales arcanos...'],
            ['geo_travel', '¿Cómo son las fronteras y los viajes?', 'Bestias míticas, naves espaciales, hiperespacio, portales o a pie...']
          ]
        },
        {
          id: 'soc',
          title: '2. Sociedad y culturas',
          icon: '👥',
          fields: [
            ['soc_factions', '¿Qué razas, clanes o facciones existen?', 'Elfos, cíborgs, gremios, tribus... ¿Qué prejuicios o alianzas ancestrales tienen?'],
            ['soc_daily', '¿Cómo es la vida cotidiana?', 'Qué comen, vestimenta, dialectos arcanos/alienígenas y celebraciones...'],
            ['soc_values', '¿Cuáles son sus valores y tabúes?', 'Lo que se castiga con destierro/muerte, deberes sagrados o blasfemias...'],
            ['soc_fears', '¿A qué le temen colectivamente?', 'El despertar de un dios antiguo, plagas alienígenas o profecías de extinción...']
          ]
        },
        {
          id: 'pol',
          title: '3. Política y poder',
          icon: '👑',
          fields: [
            ['pol_gov', '¿Quién gobierna y cómo ejerce el poder?', 'Imperio galáctico, monarquía de sangre, consejo teocrático o megacorporación...'],
            ['pol_power', '¿Quién controla los recursos o el poder arcano?', 'Quién tiene acceso a la magia/tecnología y quién está marginado o esclavizado...'],
            ['pol_conflicts', '¿Qué guerras o tensiones están activas?', 'Rencores de batallas pasadas, rebeliones ocultas o guerra fría entre facciones...']
          ]
        },
        {
          id: 'eco',
          title: '4. Economía y tecnología',
          icon: '⚙️',
          fields: [
            ['eco_system', '¿Cuál es el sistema económico y monetario?', 'Monedas de oro, créditos cuánticos, trueque de chatarra... Señores y desposeídos...'],
            ['eco_tech', '¿Cuál es el nivel tecnológico y sus artefactos?', 'Armas de plasma, alquimia, espadas de acero arcano, motores de antimateria...'],
            ['eco_comm', '¿Cómo se transmite la información?', 'Cuervos mensajeros, hologramas, telepatía o redes neuronales...']
          ]
        },
        {
          id: 'mag',
          title: '5. Religión, magia y reglas especiales',
          icon: '✨',
          fields: [
            ['mag_beliefs', '¿En qué creen las personas?', 'Dioses vivos, cultos fanáticos, leyendas ancestrales o ateísmo escéptico...'],
            ['mag_rules', '¿Cuáles son las reglas y el precio de la magia o tecnología?', 'Límites inviolables, coste de usarla (vida, cordura, sangre, combustible)...'],
            ['mag_collapse', '¿Qué pasa si algo colapsa o deja de funcionar?', 'Si la magia se apaga, el reactor colapsa o el líder muere, ¿qué dominó cae primero?']
          ]
        }
      ]
    },
    realistic: {
      name: 'Realista / Contemporáneo / Histórico',
      icon: '🏢',
      sections: [
        {
          id: 'geo',
          title: '1. Geografía y entorno real',
          icon: '🏙️',
          fields: [
            ['geo_where', '¿Dónde y en qué época ocurre la historia?', 'Ciudad moderna, pueblo rural, años 80, posguerra o barrio marginal en la actualidad...'],
            ['geo_climate', '¿Cómo es el ambiente y la atmósfera física?', 'Verano asfixiante, invierno lluvioso, bullicio industrial o claustrofobia urbana...'],
            ['geo_resources', '¿Cómo acceden a los recursos y servicios básicos?', 'Supermercados y comodidades, o escasez, apagones y comedores sociales...'],
            ['geo_travel', '¿Cómo son los límites, distancias y movilidad?', 'Fronteras entre barrios ricos/pobres, transporte público, coches, control policial...']
          ]
        },
        {
          id: 'soc',
          title: '2. Sociedad y clases sociales',
          icon: '👥',
          fields: [
            ['soc_factions', '¿Qué colectivos o grupos sociales chocan entre sí?', 'Familias enfrentadas, choque de clases, bandas callejeras o círculos cerrados...'],
            ['soc_daily', '¿Cómo es la rutina y el día a día?', 'Horarios laborales, qué comen, cómo visten para encajar y dónde se reúnen...'],
            ['soc_values', '¿Cuáles son los códigos morales y tabúes sociales?', 'Qué otorga prestigio o arruina una reputación, qué se considera una traición...'],
            ['soc_fears', '¿A qué le teme la comunidad o el entorno?', 'Miedo a la ruina económica, al desalojo, a la violencia, a la cárcel o al juicio social...']
          ]
        },
        {
          id: 'pol',
          title: '3. Poder, leyes e instituciones',
          icon: '⚖️',
          fields: [
            ['pol_gov', '¿Quién manda realmente en este entorno?', 'Autoridades oficiales (alcalde, policía), un cacique local o líderes del bajo mundo...'],
            ['pol_power', '¿Cómo actúa la ley y quién tiene impunidad?', 'Quién cuenta con contactos/dinero para eludir la ley y quién es perseguido...'],
            ['pol_conflicts', '¿Qué rivalidades o tensiones latentes existen?', 'Huelgas, rencores familiares antiguos, expedientes abiertos o pugna territorial...']
          ]
        },
        {
          id: 'eco',
          title: '4. Economía, dinero y medios',
          icon: '💼',
          fields: [
            ['eco_system', '¿Cuál es la realidad económica y laboral?', 'Sueldos precarios, deudas asfixiantes, dinero negro o grandes corporaciones...'],
            ['eco_tech', '¿Qué herramientas y tecnología tienen a su alcance?', 'Teléfonos inteligentes y cámaras, o maquinaria vieja, herramientas manuales...'],
            ['eco_comm', '¿Cómo corre la información y los rumores?', 'Redes sociales, grupos de mensajería, prensa local o cotilleos de barrio...']
          ]
        },
        {
          id: 'mag',
          title: '5. Reglas del juego y punto de quiebre',
          icon: '🎯',
          fields: [
            ['mag_beliefs', '¿En qué creen o cuál es la ideología predominante?', 'Tradición religiosa, ambición capitalista, cinismo escéptico o lealtad ciega...'],
            ['mag_rules', '¿Cuáles son las «reglas no escritas» del lugar?', 'Lo que todos saben pero nadie dice: a quién respetar, qué deudas pagar primero...'],
            ['mag_collapse', '¿Qué desataría la crisis o el caos?', 'Si sale a la luz un secreto, muere el cabecilla o la policía hace una redada...']
          ]
        }
      ]
    }
  };

  const SCRIPT_TYPES = [
    ['scene', 'Escena', '🎬'],
    ['action', 'Acción', '📝'],
    ['character', 'Personaje', '👤'],
    ['dialogue', 'Diálogo', '💬'],
    ['parenthetical', 'Acotación', '( )'],
    ['transition', 'Transición', '➡']
  ];
  const SCRIPT_TYPE_LABELS = Object.fromEntries(SCRIPT_TYPES.map(([k, l]) => [k, l]));
  const SCENE_TIMES = ['DÍA', 'NOCHE', 'ATARDECER', 'AMANECER', 'CONTINUO', 'MISMO MOMENTO'];

  const CHAR_FIELD_LABELS = {
    role: 'Rol', age: 'Edad', gender: 'Género', one: 'En una línea', long: 'Descripción',
    dream: 'Dreamcast', free: 'Construcción libre', legacy: 'Notas migradas',
    ...Object.fromEntries(SECS.flatMap(x => x[2]))
  };

  function norm(o) {
    if (!o || typeof o !== 'object') o = blank();
    if (!o.cover || typeof o.cover !== 'object') o.cover = {};
    o.cover.title = String(o.cover.title || '');
    o.cover.author = String(o.cover.author || '');
    o.cover.genre = String(o.cover.genre || '');
    o.cover.contact = String(o.cover.contact || '');
    o.cover.date = String(o.cover.date || '');
    o.tag = String(o.tag || '');
    o.syn = String(o.syn || '');
    o.tpl = (o.tpl && TPL[o.tpl]) ? String(o.tpl) : '3';
    if (!o.beats || typeof o.beats !== 'object') o.beats = {};

    o.worldMode = ['fantasy', 'realistic'].includes(o.worldMode) ? o.worldMode : 'fantasy';
    if (!o.world || typeof o.world !== 'object') o.world = {};
    const cleanWorld = {};
    Object.keys(o.world).forEach(k => {
      cleanWorld[k] = String(o.world[k] == null ? '' : o.world[k]);
    });
    o.world = cleanWorld;

    if (!Array.isArray(o.chars)) o.chars = [];
    o.chars = o.chars.map((c, i) => {
      if (!c || typeof c !== 'object') c = {};
      const id = String(c.id || uid()).replace(/[^a-zA-Z0-9_-]/g, '');
      const color = safeColor(c.color || PAL[i % PAL.length]);
      const photo = safePhoto(c.photo);
      const name = String(c.name || '');
      const rel = Array.isArray(c.rel) ? c.rel.map(r => ({
        to: String(r?.to || ''),
        kind: String(r?.kind || 'Amistad'),
        note: String(r?.note || '')
      })) : [];
      let a = (c.a && typeof c.a === 'object') ? c.a : {};
      if (!c.v) {
        const n = {}, lg = [];
        Object.keys(a).forEach(k => {
          const v = String(a[k] || '');
          if (!v.trim()) return;
          if (OLD[k] && !n[OLD[k]]) n[OLD[k]] = v;
          else lg.push((OLDL[k] || k) + ': ' + v);
        });
        if (lg.length) n.legacy = lg.join('\n\n');
        a = n;
      } else {
        const cleanA = {};
        Object.keys(a).forEach(k => { cleanA[k] = String(a[k] == null ? '' : a[k]); });
        a = cleanA;
      }
      return { id, name, color, photo, rel, a, v: 2 };
    });

    if (!Array.isArray(o.locs)) o.locs = [];
    o.locs = o.locs.map(l => ({
      kind: ['INT.', 'EXT.', 'INT./EXT.'].includes(l?.kind) ? l.kind : 'INT.',
      name: String(l?.name || ''),
      desc: String(l?.desc || ''),
      note: String(l?.note || '')
    }));

    if (!Array.isArray(o.scenes)) o.scenes = [];
    o.scenes = o.scenes.map(s => ({
      head: String(s?.head || ''),
      sum: String(s?.sum || '')
    }));

    o.treat = String(o.treat || '');

    if (!Array.isArray(o.notes)) o.notes = [];
    o.notes = o.notes.map(n => ({
      t: String(n?.t || ''),
      b: String(n?.b || '')
    }));

    if (!Array.isArray(o.vers)) o.vers = [];
    o.vers = o.vers.map(v => ({
      l: String(v?.l || ''),
      d: String(v?.d || ''),
      s: typeof v?.s === 'string' ? v.s : (v?.s && typeof v.s === 'object' ? v.s : null)
    }));

    const VALID_TYPES = ['scene', 'action', 'character', 'dialogue', 'parenthetical', 'transition'];
    if (!Array.isArray(o.script)) o.script = [];
    o.script = o.script.map(b => {
      if (!b || typeof b !== 'object') return { id: uid(), type: 'action', text: '' };
      return {
        id: String(b.id || uid()).replace(/[^a-zA-Z0-9_-]/g, ''),
        type: VALID_TYPES.includes(b.type) ? b.type : 'action',
        text: String(b.text == null ? '' : b.text)
      };
    });
    if (!o.script.length) {
      o.script = [{ id: uid(), type: 'scene', text: '' }];
    }

    o.collab = Boolean(o.collab);
    if (!Array.isArray(o.writers)) o.writers = [];
    o.writers = o.writers.map(w => String(w || '')).filter(Boolean);

    return o;
  }

  function formatParenthetical(str) {
    let s = (str || '').trim();
    if (!s) return '';
    if (!s.startsWith('(')) s = '(' + s;
    if (!s.endsWith(')')) s = s + ')';
    return s;
  }

  function getPlaceholderForType(type) {
    if (type === 'scene') return 'INT. / EXT. LUGAR - DÍA/NOCHE';
    if (type === 'character') return 'PERSONAJE (EN MAYÚSCULAS)';
    if (type === 'dialogue') return 'Escribe el diálogo aquí…';
    if (type === 'parenthetical') return '(acotación)';
    if (type === 'transition') return 'CORTE A:';
    return 'Descripción de la acción…';
  }

  function estimateBlockLines(b) {
    if (!b) return 1;
    const text = typeof b.text === 'string' ? b.text : '';
    const perLine = b.type === 'dialogue' ? 35 : (b.type === 'character' || b.type === 'parenthetical' ? 25 : 60);
    const lines = text.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / perLine)), 0);
    let spacing = 1;
    if (b.type === 'scene') spacing = 2;
    else if (b.type === 'character') spacing = 1;
    else if (b.type === 'parenthetical') spacing = 0;
    else if (b.type === 'dialogue') spacing = 1;
    else if (b.type === 'transition') spacing = 2;
    return lines + spacing;
  }

  function paginateScript(blocks) {
    if (!blocks || !blocks.length) return [[]];
    const pages = [];
    let curPage = [];
    let curLines = 0;
    const MAX_LINES = 48;

    blocks.forEach((b, i) => {
      const lines = estimateBlockLines(b);
      let forceNewPage = false;
      if (curPage.length > 0) {
        if (b.type === 'scene') {
          const nextB = blocks[i + 1];
          const nextLines = nextB ? estimateBlockLines(nextB) : 2;
          if (curLines + lines + nextLines > MAX_LINES) forceNewPage = true;
        } else if (b.type === 'character') {
          const nextB = blocks[i + 1];
          const nextLines = (nextB && nextB.type === 'dialogue') ? estimateBlockLines(nextB) : 2;
          if (curLines + lines + nextLines > MAX_LINES) forceNewPage = true;
        } else if (curLines + lines > MAX_LINES) {
          forceNewPage = true;
        }
      }

      if (forceNewPage) {
        pages.push(curPage);
        curPage = [{ block: b, index: i }];
        curLines = lines;
      } else {
        curPage.push({ block: b, index: i });
        curLines += lines;
      }
    });

    if (curPage.length > 0) {
      pages.push(curPage);
    }
    return pages.length ? pages : [[]];
  }

  function getWorldFieldLabel(S, fid) {
    if (fid === 'free') return 'Construcción libre';
    const mode = S && S.worldMode === 'realistic' ? 'realistic' : 'fantasy';
    const tpl = WORLD_TEMPLATES[mode] || WORLD_TEMPLATES.fantasy;
    for (const sec of tpl.sections) {
      const found = sec.fields.find(([id]) => id === fid);
      if (found) return found[1];
    }
    return fid;
  }

  function getBeatLabel(key) {
    const parts = String(key).split('-');
    const tplKey = parts[0];
    const idx = parseInt(parts[1], 10);
    const tpl = TPL[tplKey];
    if (tpl && tpl[1][idx] && tpl[1][idx][0] !== '#') {
      return { label: tpl[0] + ' · ' + tpl[1][idx], tpl: tplKey };
    }
    return { label: key, tpl: null };
  }

  function collectSearch(S, q) {
    const ql = String(q || '').toLowerCase(), out = [];
    if (!S || !ql) return out;
    const add = (section, tab, label, text, idx, charIdx, tpl) => {
      if (out.length >= 120) return;
      const s = String(text == null ? '' : text);
      if (s.toLowerCase().includes(ql)) out.push({ section, tab, label, text: s, idx, charIdx, tpl });
    };
    const cv = S.cover || {};
    [['Título', 'title'], ['Autor', 'author'], ['Género', 'genre'], ['Contacto', 'contact'], ['Fecha', 'date']].forEach(x => add('Portada', 'cover', x[0], cv[x[1]]));
    add('Sinopsis', 'syn', 'Tagline', S.tag);
    add('Sinopsis', 'syn', 'Sinopsis', S.syn);
    Object.entries(S.beats || {}).forEach(([k, v]) => {
      const b = getBeatLabel(k);
      add('Estructura', 'str', b.label, v, undefined, undefined, b.tpl);
    });
    Object.entries(S.world || {}).forEach(([k, v]) => add('Mundo', 'world', getWorldFieldLabel(S, k), v));
    (S.chars || []).forEach((c, ci) => {
      const nm = c.name || 'Sin nombre';
      add('Personajes', 'chars', nm, nm, ci, ci);
      Object.entries(c.a || {}).forEach(([k, v]) => add('Personajes', 'chars', nm + ' · ' + (CHAR_FIELD_LABELS[k] || k), v, ci, ci));
      (c.rel || []).forEach(r => add('Personajes', 'chars', nm + ' · relación', (r.kind || '') + ' ' + (r.note || ''), ci, ci));
    });
    (S.locs || []).forEach(l => {
      const lname = l.name || 'Sin nombre';
      add('Localizaciones', 'locs', lname, l.name);
      add('Localizaciones', 'locs', lname + ' · descripción', l.desc);
      add('Localizaciones', 'locs', lname + ' · notas', l.note);
    });
    (S.scenes || []).forEach((s, si) => add('Escaleta', 'board', 'Escena ' + (si + 1), (s.head || '') + ' ' + (s.sum || '')));
    add('Tratamiento', 'treat', 'Tratamiento', S.treat);
    (S.script || []).forEach((b, bi) => add('Guion', 'script', (SCRIPT_TYPE_LABELS[b.type] || b.type) + ' ' + (bi + 1), b.text, bi));
    (S.notes || []).forEach((n, ni) => add('Notas', 'notes', n.t || 'Nota ' + (ni + 1), (n.t || '') + ' ' + (n.b || '')));
    return out;
  }

  function searchSnippet(text, q) {
    const raw = String(text || '').replace(/\s+/g, ' ').trim();
    const at = raw.toLowerCase().indexOf(String(q || '').toLowerCase());
    if (at < 0) return esc(raw.slice(0, 90));
    const start = Math.max(0, at - 30);
    const end = Math.min(raw.length, at + q.length + 60);
    return esc(raw.slice(start, at)) + '<mark>' + esc(raw.slice(at, at + q.length)) + '</mark>' + esc(raw.slice(at + q.length, end)) + (end < raw.length ? '…' : '');
  }

  function versionCompare(a, b) {
    const x = String(a || '0').split('.').map(n => parseInt(n, 10) || 0);
    const y = String(b || '0').split('.').map(n => parseInt(n, 10) || 0);
    for (let i = 0; i < 3; i++) {
      if ((x[i] || 0) > (y[i] || 0)) return 1;
      if ((x[i] || 0) < (y[i] || 0)) return -1;
    }
    return 0;
  }

  function getScriptSuggestions(S, idx, rawValue) {
    const blocks = (S && Array.isArray(S.script)) ? S.script : [];
    const b = blocks[idx];
    if (!b) return [];
    const q = String(rawValue == null ? b.text || '' : rawValue).trim().toUpperCase();

    if (b.type === 'character') {
      const seen = new Set();
      const candidates = [];
      const push = name => {
        const clean = String(name || '').trim().toUpperCase();
        if (clean && !seen.has(clean)) {
          seen.add(clean);
          candidates.push(clean);
        }
      };
      // Primero fichas del proyecto, luego personajes ya escritos en el propio guion.
      (S.chars || []).forEach(c => push(c.name));
      blocks.forEach((blk, i) => {
        if (i !== idx && blk.type === 'character') push(blk.text);
      });
      return candidates.filter(x => (!q || x.includes(q)) && x !== q).slice(0, 8);
    }

    if (b.type === 'scene') {
      // Si el usuario ya escribió un guion tras el lugar (ej. "INT. CAFÉ -" o "INT. CAFÉ - N"),
      // sugiere momentos del día.
      const dashMatch = q.match(/^(.+?)\s*[-–]\s*([A-ZÁÉÍÓÚÑ ]*)$/);
      if (dashMatch && dashMatch[1].trim().length >= 2) {
        const base = dashMatch[1].trim();
        const timeQ = dashMatch[2].trim();
        const starts = SCENE_TIMES.filter(t => !timeQ || t.startsWith(timeQ));
        const times = starts.length ? starts : SCENE_TIMES.filter(t => t.includes(timeQ));
        return times
          .map(t => `${base} - ${t}`)
          .filter(x => x !== q)
          .slice(0, 8);
      }

      const seen = new Set();
      const candidates = [];
      const push = val => {
        const clean = String(val || '').trim().toUpperCase();
        if (clean && !seen.has(clean)) {
          seen.add(clean);
          candidates.push(clean);
        }
      };

      const locHeadings = (S.locs || []).filter(l => l.name && l.name.trim()).map(l => (l.kind + ' ' + l.name).trim().toUpperCase());
      locHeadings.forEach(push);
      blocks.forEach((blk, i) => {
        if (i !== idx && blk.type === 'scene') push(blk.text);
      });

      const matched = candidates.filter(x => (!q || x.includes(q)) && x !== q);

      // Si el texto actual coincide con un encabezado sin momento del día (p. ej. "INT. CAFÉ"),
      // ofrece completar con - DÍA / - NOCHE / etc.
      if (q && (/^(INT\.|EXT\.|INT\.\/EXT\.)\s+\S+/.test(q) || locHeadings.includes(q))) {
        SCENE_TIMES.slice(0, 4).forEach(t => {
          const full = `${q} - ${t}`;
          if (!matched.includes(full)) matched.push(full);
        });
      }

      return matched.slice(0, 8);
    }

    return [];
  }

  return {
    uid, esc, safePhoto, safeColor, wc, blank, norm,
    PAL, OLD, OLDL, SECS, HK, ALL, fl, pct, secN,
    TPL, WORLD_TEMPLATES, SCRIPT_TYPES, SCRIPT_TYPE_LABELS, SCENE_TIMES, CHAR_FIELD_LABELS,
    formatParenthetical, getPlaceholderForType, estimateBlockLines, paginateScript,
    getWorldFieldLabel, getBeatLabel, collectSearch, searchSnippet, versionCompare,
    getScriptSuggestions
  };
});
