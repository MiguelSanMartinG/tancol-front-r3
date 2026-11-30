import { ExcelExportService, ExportColumn } from '@shared/services/excel.export.service';
import {
  aplicarFormatoTancol,
  cargarLogoTancol,
  DatosPdfTancol,
  dibujarDescargaTancol,
  nombreArchivoPdf,
  opcionesTablaTancol,
  usuarioSesionPdf,
} from './pdf-tancol';

export type FormatoExportacion = 'excel' | 'pdf';

/** Texto que parece cifra («$1,250.00», «12.5 %», «-3») se alinea a la derecha en el PDF. */
const CIFRA = /^[\s$-]*[\d.,]+\s*(%|L|kg|m³)?$/;

/**
 * Exporta las filas de un reporte a Excel (como siempre) o a PDF con el formato Tancol
 * (encabezado, «Descargado el … por …», tabla del sistema y pie «Página X de Y»).
 * El PDF se descarga como «TS-<título>-AAAA-MM-DD.pdf».
 */
export async function exportarTabla<T>(
  formato: FormatoExportacion,
  titulo: string,
  data: T[],
  columns: ExportColumn<T>[],
  fileName: string,
  subtitulo?: string,
): Promise<void> {
  if (formato === 'excel') {
    ExcelExportService.exportAsExcelFile(data, columns, fileName);
    return;
  }
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const datos: DatosPdfTancol = {
    titulo,
    subtitulo,
    logo: await cargarLogoTancol(),
    usuario: usuarioSesionPdf(),
    fecha: new Date(),
  };
  const horizontal = columns.length > 6;
  const doc = new jsPDF({ orientation: horizontal ? 'landscape' : 'portrait', unit: 'mm', format: 'letter' });
  const y = dibujarDescargaTancol(doc, datos);
  const texto = (v: unknown) => (v === null || v === undefined ? '' : String(v));
  const body = data.map((fila) => columns.map((c) => texto((fila as any)[c.key])));
  const derecha = columns.map((_, i) => body.length > 0 && body.every((f) => !f[i] || CIFRA.test(f[i])));
  const tamano = columns.length > 14 ? 6.5 : columns.length > 10 ? 7.5 : 8.5;
  autoTable(doc, opcionesTablaTancol({
    startY: y + 2,
    head: [columns.map((c) => c.header)],
    body: body.length ? body : [[{ content: 'Sin registros para los filtros seleccionados.', colSpan: columns.length }]],
    styles: { fontSize: tamano, overflow: 'linebreak' },
    columnStyles: Object.fromEntries(derecha.map((d, i) => [i, { halign: d ? 'right' : 'left' }])),
  }));
  aplicarFormatoTancol(doc, datos);
  doc.save(nombreArchivoPdf(titulo, datos.fecha));
}
