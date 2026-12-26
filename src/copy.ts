const time = new Intl.DateTimeFormat('es-AR', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });

export const copy = {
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
  page: (page: number) => `Página ${page}`,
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
  padronTitle: 'Registros por página',
  padronHint: 'Consultá los números registrados en cada página del padrón.',
  padronEmpty: 'Todavía no hay números registrados en el padrón.',
  summaryTitle: 'Resumen de la jornada',
  voted: 'Votaron',
  remaining: 'Faltan',
  electors: 'Total de electores',
  perPage: 'Electores por página',
  mesaField: 'Número de mesa',
  noMesa: 'Sin configurar',
  summaryNote: 'Próximamente: gráficos por hora y exportación.',
  settingsHint: 'Ajustá los datos de tu mesa y del padrón.',
  wakeLock: 'Mantener pantalla encendida',
  wakeLockHint: 'Evitá que se apague mientras usás la app.',
  wakeLockUnsupported: 'No disponible en este navegador.',
  save: 'Guardar',
  cancel: 'Cancelar',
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
