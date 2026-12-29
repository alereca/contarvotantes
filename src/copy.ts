const time = new Intl.DateTimeFormat('es-AR', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const day = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'numeric',
});
const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });

export const copy = {
  writeUnavailable:
    'No se pudo coordinar el guardado entre pestañas. Volvé a intentarlo.',
  appName: 'Contarvotantes',
  mesa: (mesa: string) => `Mesa ${mesa}`,
  navigation: 'Navegación principal',
  lightMode: 'Activar modo claro',
  darkMode: 'Activar modo oscuro',
  settings: 'Configuración',
  offline: 'Sin conexión',
  updateAvailable: 'Hay una versión nueva disponible.',
  update: 'Actualizar',
  dismissUpdate: 'Cerrar aviso de actualización',
  savingError:
    'No se pudo guardar en este dispositivo. Si cerrás la página, se pueden perder los últimos cambios.',
  cargar: 'Cargar',
  padron: 'Padrón',
  resumen: 'Resumen',
  entryHeading: 'Cargar asistencia',
  entryHint: 'Ingresá el número de orden del elector.',
  order: 'Número de orden',
  orderPlaceholder: 'N° de orden',
  orderBadge: (orden: number) => `N° ${orden}`,
  pagePreview: (page: number) => `Padrón: pág. ${page}`,
  pageHint: 'Acá vas a ver la página del padrón.',
  shortPage: (page: number) => `pág. ${page}`,
  eraseDigit: 'Borrar dígito',
  register: 'Registrar',
  undo: 'Deshacer',
  view: 'Ver',
  remove: 'Quitar',
  removeOrder: (orden: number) => `Quitar N° ${orden}`,
  registered: (orden: number, page: number) =>
    `N° ${orden} registrado · pág. ${page}`,
  duplicate: (orden: number, at?: number) =>
    `El N° ${orden} ya fue registrado${at === undefined ? '' : ` a las ${time.format(at)}`}`,
  time: (at: number) => time.format(at),
  turnout: 'Participación',
  percent: (value: number) => `${decimal.format(value)} %`,
  turnoutCount: (voted: number, total: number) =>
    `Votaron ${voted} de ${total} electores`,
  recent: 'Últimos registros',
  recentEmpty: 'Todavía no hay registros.',
  recentEmptyHint: 'Los números que cargues van a aparecer acá.',
  padronTitle: 'Padrón',
  padronHint: 'Tocá un número para registrar o quitar asistencia.',
  padronSearchLabel: 'Buscar número de orden',
  padronSearchPlaceholder: 'Ir al N° de orden…',
  clearSearch: 'Limpiar búsqueda',
  padronSearchOutOfRange: (max: number) => `Ingresá un número del 1 al ${max}.`,
  padronFilterLabel: 'Filtrar padrón',
  filterAll: 'Todos',
  filterVoted: 'Votaron',
  filterRemaining: 'Faltan',
  padronPageNav: 'Páginas del padrón',
  previousPage: 'Página anterior',
  nextPage: 'Página siguiente',
  pageOf: (page: number, total: number) => `Pág. ${page} de ${total}`,
  pageRange: (start: number, end: number) => `N° ${start}–${end}`,
  pageTurnout: (voted: number, total: number) => `${voted}/${total} votaron`,
  pageEmptyVoted: 'Nadie votó todavía en esta página.',
  pageEmptyRemaining: 'Ya votaron todos en esta página.',
  padronCellVoted: (orden: number, at?: number) =>
    `N° ${orden}, votó${at === undefined ? '' : ` a las ${time.format(at)}`}. Quitar`,
  padronCellMissing: (orden: number) => `N° ${orden}, sin votar. Registrar`,
  summaryTitle: 'Resumen de la jornada',
  voted: 'Votaron',
  remaining: 'Faltan',
  electors: 'Total de electores',
  perPage: 'Electores por página',
  mesaField: 'Número de mesa',
  noMesa: 'Sin configurar',
  hourlyTurnout: 'Participación por hora',
  hour: (value: number) => String(value).padStart(2, '0'),
  hourTurnout: (hour: number, count: number) =>
    `${String(hour).padStart(2, '0')}:00, ${count} ${count === 1 ? 'votante' : 'votantes'}`,
  noTimedEntries: 'Todavía no hay registros con hora para graficar.',
  untimedEntries: (count: number) =>
    count === 1
      ? '1 registro sin hora se incluye en el total, pero no en el gráfico.'
      : `${count} registros sin hora se incluyen en el total, pero no en el gráfico.`,
  currentPace: 'Ritmo actual',
  paceValue: (value: number) => `${decimal.format(value)} votantes/h`,
  projection: 'Proyección a las 18:00',
  projectedVoters: (value: number) =>
    `${value} ${value === 1 ? 'votante' : 'votantes'}`,
  shareSummary: 'Compartir resumen',
  shareTime: (at: number) => `Actualizado a las ${time.format(at)}`,
  shareReport: (seq: number, now: Date, phone: string) =>
    `Informe ${seq} · ${now.getDate()}/${now.getMonth() + 1} · ${phone}`,
  shareMesa: {
    title: '¿Qué mesa es?',
    hint: 'Con el número, el fiscal general sabe de qué mesa es este resumen.',
    save: 'Guardar y compartir',
    skip: 'Compartir sin número',
  },
  summaryCopied: 'Resumen copiado. Pegalo en WhatsApp o donde quieras.',
  summaryCopyError: 'No se pudo copiar el resumen.',
  summaryExport: 'Respaldo y exportación',
  mesas: {
    title: 'Mesas',
    unnamed: 'Mesa sin número',
    active: 'Activa',
    switcher: (name: string) => `Cambiar de mesa. Mesa activa: ${name}`,
    add: '+ Agregar mesa',
    manage: 'Administrar mesas',
    new: 'Nueva mesa',
    create: 'Crear mesa',
    deleteTitle: 'Eliminar mesa',
    deleteActive: 'Eliminar mesa activa',
    deleteName: (name: string) => `Eliminar: ${name}`,
    deleteMessage: (name: string) =>
      `Se van a borrar todos los registros de esta mesa (${name}). No se puede deshacer.`,
    unavailable: 'Esta mesa ya no está disponible.',
    changed:
      'La mesa activa cambió en otra pestaña. Revisá la mesa antes de continuar.',
    last: 'No podés eliminar la única mesa.',
    duplicateNumber: 'Ya hay una mesa con ese número. Ingresá otro.',
    numberRequired: 'Ya hay una mesa sin número. Ingresá un número de mesa.',
  },
  school: {
    title: 'Escuela',
    toggle: 'Tablero de la escuela',
    toggleHint:
      'Para fiscales generales: reuní los totales de todas las mesas en este teléfono.',
    empty: 'Todavía no hay mesas en el tablero.',
    emptyHint:
      'Escaneá el QR del teléfono de cada mesa, pegá los resúmenes que mandan los fiscales, o cargá los totales a mano.',
    keptHint:
      'Guarda solo totales y queda en este teléfono. Cada número se borra a los 15 días.',
    scan: 'Escanear QR',
    paste: 'Pegar resúmenes',
    type: 'Cargar a mano',
    totals: (voted: number, electors: number, mesas: number) =>
      `Votaron ${voted} de ${electors} electores en ${mesas} ${mesas === 1 ? 'mesa' : 'mesas'}`,
    source: { qr: 'QR', paste: 'pegado', hand: 'a mano' },
    age: (at: number, now: number) => {
      const minutes = Math.max(0, Math.floor((now - at) / 60_000));
      if (minutes < 1) return 'recién';
      return minutes < 60
        ? `hace ${minutes} min`
        : `hace ${Math.floor(minutes / 60)} h ${minutes % 60} min`;
    },
    otherDay: (at: number) => `del ${day.format(at)}`,
    otherDayAlert:
      'Hay números de otro día. No se suman al total. Vaciá el tablero para empezar de nuevo.',
    clear: 'Vaciar tablero',
    clearConfirm: (mesas: number) =>
      `Se ${mesas === 1 ? 'va a borrar 1 mesa' : `van a borrar ${mesas} mesas`} de este tablero. Los registros de tu propia mesa no cambian.`,
    edit: (mesa: string) => `Corregir ${mesa}`,
    removeMesa: 'Quitar del tablero',
    typeHint:
      'El número queda marcado "a mano" hasta que escanees el QR de esa mesa o pegues un resumen más nuevo.',
    votedField: 'Votaron',
    mesaRequired: 'Ingresá el número de mesa.',
    electorsInvalid: (max: number) =>
      `El total de electores tiene que ser un número del 1 al ${max}.`,
    votedInvalid: (max: number) =>
      `Los que votaron tienen que ser un número del 0 al ${max}.`,
    pasteHint:
      'Copiá los mensajes del grupo, uno o varios, y pegalos juntos. Nada cambia hasta que confirmes.',
    pasteInput: 'Resúmenes de las mesas',
    nothingFound: 'No se encontró ningún resumen en el texto.',
    nothingNew: 'No hay nada nuevo para el tablero.',
    undated:
      'Algunos resúmenes no dicen de qué día son. Revisá que sean de hoy.',
    old: (count: number) =>
      count === 1
        ? '1 resumen repetido o más viejo que el tablero no se usa.'
        : `${count} resúmenes repetidos o más viejos que el tablero no se usan.`,
    skippedDay: (count: number) =>
      count === 1
        ? '1 resumen es de otro día y no se usa.'
        : `${count} resúmenes son de otro día y no se usan.`,
    unreadable: (count: number) =>
      count === 1
        ? '1 resumen no se pudo leer. Cargá esa mesa a mano.'
        : `${count} resúmenes no se pudieron leer. Cargá esas mesas a mano.`,
    change: (previous: number | undefined, next: number, electors: number) =>
      previous === undefined
        ? `${next} de ${electors}`
        : `${previous} → ${next} de ${electors}`,
    otherPhone: (mesa: string) =>
      `La ${mesa.toLowerCase()} cambió de teléfono. Marcala si es el relevo.`,
    warnings: {
      future: 'La hora es posterior a la de este teléfono.',
      fewer: 'Tiene menos votantes que el tablero.',
    },
    repeatedMesa: 'Esa mesa ya está en la lista.',
    alreadyNewer: 'El tablero ya tiene un número más nuevo de esa mesa.',
    confirm: (count: number) =>
      count === 1 ? 'Actualizar 1 mesa' : `Actualizar ${count} mesas`,
  },
  qr: {
    show: 'Mostrar QR',
    showHint:
      'Mostráselo al fiscal general, que lo escanea con esta misma app. Lleva solo los totales.',
    image: (summary: string) => `Código QR. ${summary}`,
    failed:
      'No se pudo crear el QR. Revisá que el número de mesa no sea muy largo.',
    save: 'Guardar y mostrar',
    scanHint: 'Apuntá al QR que muestra el teléfono de la mesa.',
    camera: 'Cámara',
    starting: 'Abriendo la cámara…',
    denied:
      'La app no tiene permiso para usar la cámara. Podés habilitarlo en los ajustes del teléfono, o pegar los resúmenes.',
    noCamera:
      'No se pudo abrir la cámara. Probá de nuevo, o pegá los resúmenes.',
    foreign: 'Ese QR no es de esta app.',
    added: 'Tablero actualizado.',
    old: 'El tablero ya tiene este número, o uno más nuevo.',
    concerns: {
      otherPhone:
        'Esta mesa cambió de teléfono. Usalo solo si es el relevo de tu fiscal.',
      older:
        'Este QR parece anterior al número que ya tenés. Pedí que lo abran de nuevo, o usalo si está bien.',
      otherDay:
        'El teléfono de la mesa tiene otra fecha. Usalo solo si el número es de hoy.',
    },
    use: 'Usar este número',
    next: 'Escanear otra mesa',
    retry: 'Probar de nuevo',
  },
  handover: {
    copy: 'Copiar código de relevo',
    copied: 'Código de relevo copiado. Pegalo en WhatsApp o donde quieras.',
    copyError: 'No se pudo copiar el código de relevo.',
    open: 'Importar / combinar',
    hint: (name: string) =>
      `Pegá un código de relevo o elegí un respaldo JSON para combinar los registros con esta mesa: ${name}.`,
    input: 'Código de relevo o respaldo JSON',
    upload: 'Elegir archivo JSON',
    readError: 'No se pudo leer el archivo.',
    invalid: 'No se reconoce el código de relevo o el respaldo JSON.',
    multipleMesas:
      'Este archivo tiene varias mesas. Importá el respaldo de una sola mesa.',
    preview: (added: number, existing: number) =>
      `${added} ${added === 1 ? 'nuevo votante' : 'nuevos votantes'}, ${existing} ya ${existing === 1 ? 'registrado' : 'registrados'}`,
    removals: (ordenes: number[]) =>
      ordenes.length === 1
        ? `Se va a quitar 1 votante que se quitó en el otro teléfono: N° ${ordenes[0]}.`
        : `Se van a quitar ${ordenes.length} votantes que se quitaron en el otro teléfono: ${ordenes.map((orden) => `N° ${orden}`).join(', ')}.`,
    mismatch: (name: string) =>
      `El respaldo corresponde a otra mesa (${name}). Revisá que sea el archivo o código correcto antes de combinar.`,
    outOfRange: (count: number, current: number, highest: number) =>
      count === 1
        ? `1 registro supera el total de ${current} electores: el número de orden ${highest}.`
        : `${count} registros superan el total de ${current} electores. El número de orden más alto es ${highest}.`,
    skipOutOfRange:
      'Sin ampliar el total, esos registros no se van a importar.',
    expandElectors: (current: number, highest: number) =>
      `Ampliar el total de electores de ${current} a ${highest}`,
    totalChanged:
      'El total de electores cambió en otra pestaña. Revisá la vista previa antes de combinar.',
    confirm: 'Combinar registros',
    done: 'Registros combinados.',
  },
  downloadJson: 'Descargar JSON',
  downloadCsv: 'Descargar CSV',
  printSummary: 'Imprimir',
  csvColumns: ['Número de orden', 'Página del padrón', 'Fecha y hora'],
  settingsHint: 'Ajustá los datos de tu mesa y del padrón.',
  wakeLock: 'Mantener pantalla encendida',
  wakeLockHint: 'Evitá que se apague mientras usás la app.',
  wakeLockUnsupported: 'No disponible en este navegador.',
  save: 'Guardar',
  cancel: 'Cancelar',
  close: 'Cerrar',
  removeTitle: 'Quitar registro',
  removeMessage: (orden: number) =>
    `¿Querés quitar el número de orden ${orden} de los registros?`,
  newDay: 'Nueva jornada',
  newDayHint: 'Borrá los registros y conservá la configuración de la mesa.',
  newDayConfirm: (count: number) =>
    count === 1
      ? 'Se borrará el registro de esta jornada. No se puede deshacer.'
      : `Se borrarán los ${count} registros de esta jornada. No se puede deshacer.`,
  reset: 'Borrar y empezar',
  recovery: {
    title: 'No se pudieron leer los datos guardados',
    hint: 'No se borró nada. Copiá el texto de abajo si querés conservarlo antes de empezar de nuevo.',
    data: 'Datos guardados',
    startOver: 'Empezar de nuevo',
    confirm:
      'Se borrarán los datos guardados en este dispositivo. No se puede deshacer.',
  },
  validation: {
    digits: 'Ingresá un número.',
    orderInteger: 'Ingresá un número de orden entero.',
    orderMin: 'El número debe ser al menos 1.',
    orderMax: (max: number) => `El número no debe ser mayor que ${max}.`,
    electorsInteger: 'Ingresá un total de electores entero.',
    electorsMin: 'El total debe ser al menos 1.',
    electorsMax: (max: number) => `El total no debe ser mayor que ${max}.`,
    electorsBelowHighest: (highest: number) =>
      `El total no puede ser menor que ${highest}, el mayor número de orden ya ingresado.`,
    perPage:
      'Ingresá un número entero del 1 al 100 para los electores por página.',
  },
};
