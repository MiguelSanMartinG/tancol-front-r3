import ExcelJS from 'exceljs';

/** Opción `plantilla` de la configuración del importador. */
export interface ConfigPlantilla {
  /** Nombre del catálogo en plural, como lo ve el usuario (p. ej. «Clientes»). */
  titulo: string;
}

/** Filas con formato y validación en la hoja «Datos». */
const FILAS_CAPTURA = 1000;
const MARCA = 'tancol-plantilla:';

const AZUL = 'FF0B2340';
const ACENTO = 'FF00AFE6';
const GRIS = 'FFE2E8F0';
const GRIS_TEXTO = 'FF334155';

/** Marca que se guarda en el archivo para reconocer de qué catálogo es la plantilla. */
export function marcaPlantilla(titulo: string): string {
  return MARCA + titulo.trim().toLowerCase();
}

/** Catálogo de una plantilla Tancol, o null si el archivo no es una plantilla. */
export function catalogoDePlantilla(workbook: ExcelJS.Workbook): string | null {
  const palabras = String(workbook.keywords ?? '');
  return palabras.startsWith(MARCA) ? palabras.slice(MARCA.length) : null;
}

/**
 * Arma el Excel de la plantilla a partir de los campos del importador:
 * - «Instrucciones»: un renglón por campo (obligatorio, formato, de dónde sale y ejemplo).
 * - «Datos»: los encabezados que reconoce el importador, obligatorios con *, notas, formato y listas desplegables.
 * - «Listas» (oculta): los valores de los catálogos y opciones fijas para las listas desplegables.
 */
export async function descargarPlantilla(config: ConfigPlantilla, propiedades: any[]): Promise<void> {
  const ahora = new Date();
  const libro = new ExcelJS.Workbook();
  libro.creator = 'Sistema Tancol';
  libro.title = `Plantilla de importación de ${config.titulo.toLowerCase()}`;
  libro.keywords = marcaPlantilla(config.titulo);
  libro.created = ahora;

  const instrucciones = libro.addWorksheet('Instrucciones', { properties: { tabColor: { argb: ACENTO } } });
  const datos = libro.addWorksheet('Datos', { views: [{ state: 'frozen', ySplit: 1 }] });
  const listas = libro.addWorksheet('Listas', { state: 'hidden' });

  const campos = propiedades.map((p, i) => describir(p, i + 1, listas));

  // ---- Datos ----
  datos.columns = campos.map((c) => ({ header: c.encabezado, key: c.clave, width: Math.max(14, c.encabezado.length + 4) }));
  const encabezado = datos.getRow(1);
  encabezado.height = 30;
  campos.forEach((c, i) => {
    const celda = encabezado.getCell(i + 1);
    celda.font = { bold: true, color: { argb: c.obligatorio ? 'FFFFFFFF' : GRIS_TEXTO } };
    celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: c.obligatorio ? AZUL : GRIS } };
    celda.alignment = { vertical: 'middle', wrapText: true };
    celda.note = { texts: [{ text: c.nota }] };
    const columna = datos.getColumn(i + 1);
    if (c.formato) columna.numFmt = c.formato;
    // ExcelJS 4.4 acepta rangos en `dataValidations`, aunque sus tipos no lo declaran.
    if (c.validacion) (datos as unknown as ConValidaciones).dataValidations.add(`${columna.letter}2:${columna.letter}${FILAS_CAPTURA + 1}`, c.validacion);
  });
  datos.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: campos.length } };

  // ---- Instrucciones ----
  instrucciones.columns = [
    { width: 26 },
    { width: 13 },
    { width: 24 },
    { width: 46 },
    { width: 24 },
  ];
  const titulo = instrucciones.addRow([`Plantilla de importación de ${config.titulo.toLowerCase()}`]);
  titulo.font = { bold: true, size: 15, color: { argb: AZUL } };
  instrucciones.addRow([`Listas actualizadas al ${fecha(ahora)}. Si se registra algo nuevo en un catálogo, descarga la plantilla otra vez.`]).font = { italic: true, color: { argb: 'FF64748B' } };
  instrucciones.addRow([]);
  for (const regla of [
    '1. Captura en la hoja «Datos», a partir de la fila 2. No cambies ni muevas los encabezados.',
    '2. Las columnas en azul y con * son obligatorias; las grises son opcionales.',
    '3. Las columnas con lista desplegable solo aceptan los valores de la lista. Los que vienen de otro catálogo deben escribirse tal cual están registrados.',
    '4. Las fechas van como dd/mm/aaaa. Teléfono, RFC y código postal se capturan como texto (se conservan los ceros a la izquierda).',
    '5. Al terminar, sube este mismo archivo en «Importar».',
  ]) {
    instrucciones.addRow([regla]);
  }
  instrucciones.addRow([]);
  const cabecera = instrucciones.addRow(['Campo', 'Obligatorio', 'Tipo y formato', 'Valores válidos / de dónde sale', 'Ejemplo']);
  cabecera.eachCell((celda) => {
    celda.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: AZUL } };
  });
  for (const c of campos) {
    const fila = instrucciones.addRow([c.etiqueta, c.obligatorio ? 'Sí' : 'No', c.tipo, c.valores, c.ejemplo]);
    fila.alignment = { vertical: 'top', wrapText: true };
    if (c.obligatorio) fila.getCell(2).font = { bold: true, color: { argb: 'FFB91C1C' } };
  }
  instrucciones.views = [{ showGridLines: false }];
  libro.views = [{ x: 0, y: 0, width: 20000, height: 12000, firstSheet: 0, activeTab: 0, visibility: 'visible' }];

  const buffer = await libro.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(blob);
  enlace.download = `TS-Plantilla de ${config.titulo.toLowerCase()}-${ahora.getFullYear()}-${dos(ahora.getMonth() + 1)}-${dos(ahora.getDate())}.xlsx`;
  enlace.click();
  URL.revokeObjectURL(enlace.href);
}

interface ConValidaciones {
  dataValidations: { add(rango: string, validacion: ExcelJS.DataValidation): void };
}

interface CampoPlantilla {
  clave: string;
  etiqueta: string;
  encabezado: string;
  obligatorio: boolean;
  tipo: string;
  valores: string;
  ejemplo: string;
  nota: string;
  formato?: string;
  validacion?: ExcelJS.DataValidation;
}

function describir(p: any, indice: number, listas: ExcelJS.Worksheet): CampoPlantilla {
  const etiqueta = String(p.label ?? p.nameProperty);
  const obligatorio = !!p.required;
  const ayuda = p.ayuda ? ` ${p.ayuda}` : '';
  const base = { clave: String(p.nameProperty ?? indice), etiqueta, encabezado: obligatorio ? `${etiqueta} *` : etiqueta, obligatorio };
  const requisito = obligatorio ? 'Obligatorio.' : 'Opcional.';

  switch (p.type) {
    case 'date':
      return {
        ...base,
        tipo: 'Fecha dd/mm/aaaa',
        valores: `Fecha válida.${ayuda}`,
        ejemplo: fecha(new Date()).slice(0, 10),
        nota: `${requisito} Fecha con formato dd/mm/aaaa.${ayuda}`,
        formato: 'dd/mm/yyyy',
        validacion: {
          type: 'date',
          operator: 'greaterThan',
          allowBlank: true,
          // En UTC: con la fecha local, la zona horaria deja un número con decimales.
          formulae: [new Date(Date.UTC(1900, 0, 1))],
          showErrorMessage: true,
          errorStyle: 'stop',
          errorTitle: etiqueta,
          error: 'Escribe una fecha válida con formato dd/mm/aaaa.',
        },
      };
    case 'number':
      return {
        ...base,
        tipo: 'Número',
        valores: `Solo números, sin signos.${ayuda}`,
        ejemplo: '0',
        nota: `${requisito} Solo números.${ayuda}`,
        validacion: {
          type: 'decimal',
          operator: 'greaterThanOrEqual',
          allowBlank: true,
          formulae: [0],
          showErrorMessage: true,
          errorStyle: 'stop',
          errorTitle: etiqueta,
          error: 'Escribe un número igual o mayor a 0.',
        },
      };
    case 'enum':
    case 'catalog': {
      const esCatalogo = p.type === 'catalog';
      const opciones: string[] = esCatalogo
        ? [...new Set<string>((p.catalogValues ?? []).map((o: any) => String(o?.label ?? '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'))
        : (p.enumValues ?? []).map((v: any) => String(v));
      const catalogo = p.catalogo ?? etiqueta;
      const rango = opciones.length ? escribirLista(listas, indice, etiqueta, opciones) : null;
      const valores = esCatalogo
        ? `Nombre tal cual está registrado en el catálogo «${catalogo}» (${opciones.length} en la lista). Si no existe, regístralo primero en ese catálogo: el importador no lo crea.${ayuda}`
        : `Una de estas opciones: ${opciones.join(', ')}.${ayuda}`;
      const nota = esCatalogo
        ? `${requisito} Elige de la lista. Debe ser el nombre tal cual está registrado en «${catalogo}».${ayuda}`
        : `${requisito} Elige una opción: ${opciones.join(', ')}.${ayuda}`;
      return {
        ...base,
        tipo: esCatalogo ? `Lista del catálogo «${catalogo}»` : 'Lista de opciones',
        valores,
        ejemplo: opciones[0] ?? '',
        nota,
        formato: '@',
        validacion: rango
          ? {
              type: 'list',
              allowBlank: true,
              formulae: [rango],
              showInputMessage: true,
              promptTitle: etiqueta,
              prompt: esCatalogo ? `Elige de la lista. Debe ser el nombre tal cual está registrado en «${catalogo}».` : `Elige una opción de la lista.`,
              showErrorMessage: true,
              errorStyle: 'stop',
              errorTitle: etiqueta,
              error: esCatalogo
                  ? `No está registrado en «${catalogo}». Escríbelo tal cual está registrado o regístralo primero en ese catálogo.`
                  : `Elige una de las opciones de la lista.`,
            }
          : undefined,
      };
    }
    default:
      return {
        ...base,
        tipo: 'Texto',
        valores: `Texto libre.${ayuda}`,
        ejemplo: p.ejemplo ?? '',
        nota: `${requisito}${ayuda || ' Texto libre.'}`,
        formato: '@',
      };
  }
}

/** Escribe las opciones en la hoja oculta y regresa su rango para la lista desplegable. */
function escribirLista(listas: ExcelJS.Worksheet, columna: number, titulo: string, opciones: string[]): string {
  const col = listas.getColumn(columna);
  listas.getCell(1, columna).value = titulo;
  opciones.forEach((opcion, i) => (listas.getCell(i + 2, columna).value = opcion));
  return `Listas!$${col.letter}$2:$${col.letter}$${opciones.length + 1}`;
}

function dos(n: number): string {
  return String(n).padStart(2, '0');
}

function fecha(d: Date): string {
  return `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
}
