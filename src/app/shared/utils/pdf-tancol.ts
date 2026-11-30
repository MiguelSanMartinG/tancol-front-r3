import type jsPDF from 'jspdf';

/**
 * Formato común de los PDF del sistema (guía docs/guia-tancol-para-documentos.md):
 * encabezado azul marino con logo y título en cada hoja, pie «Tancol · quién y cuándo · Página X de Y»,
 * tablas con encabezado verde agua y filas alternas, y nombre «TS-<Título>-AAAA-MM-DD.pdf».
 */
type RGB = [number, number, number];
export const PDF_COLOR = {
  marino: [11, 35, 64] as RGB,
  celeste: [0, 175, 230] as RGB,
  celesteOscuro: [0, 122, 161] as RGB,
  verdeAgua: [187, 215, 216] as RGB,
  texto: [27, 39, 64] as RGB,
  suave: [100, 116, 139] as RGB,
  fondo: [241, 247, 251] as RGB,
  alterna: [248, 250, 252] as RGB,
  borde: [227, 234, 242] as RGB,
  error: [185, 28, 28] as RGB,
};

/** Alto de la franja del encabezado (mm). */
export const PDF_ALTO_ENCABEZADO = 22;
/** Primera línea útil debajo del encabezado (mm). Úsala en `startY` y en `margin.top` de las tablas. */
export const PDF_TOP = 30;
/** Espacio reservado para el pie (mm). */
export const PDF_BOTTOM = 16;
export const PDF_MARGEN = 14;

/** Estilos de tabla (jspdf-autotable) con los colores del sistema. */
export const PDF_TABLA = {
  theme: 'grid' as const,
  styles: { font: 'helvetica', fontSize: 9, textColor: PDF_COLOR.texto, lineColor: PDF_COLOR.borde, lineWidth: 0.2, cellPadding: 1.6 },
  headStyles: { fillColor: PDF_COLOR.verdeAgua, textColor: PDF_COLOR.texto, fontStyle: 'bold' as const },
  footStyles: { fillColor: PDF_COLOR.fondo, textColor: PDF_COLOR.marino, fontStyle: 'bold' as const },
  alternateRowStyles: { fillColor: PDF_COLOR.alterna },
};

export interface DatosPdfTancol {
  titulo: string;
  /** Línea bajo el título (periodo, filtros…). */
  subtitulo?: string;
  /** Logotipo en data URL (de `cargarLogoTancol`). */
  logo: string | null;
  usuario: string;
  fecha: Date;
}

const p2 = (n: number) => String(n).padStart(2, '0');

export function fechaHoraPdf(fecha: Date): string {
  return `${p2(fecha.getDate())}/${p2(fecha.getMonth() + 1)}/${fecha.getFullYear()} ${p2(fecha.getHours())}:${p2(fecha.getMinutes())}`;
}

/** «TS-Flujo de Volumen-2026-11-30.pdf» con la fecha de descarga. */
export function nombreArchivoPdf(titulo: string, fecha = new Date()): string {
  return `TS-${titulo}-${fecha.getFullYear()}-${p2(fecha.getMonth() + 1)}-${p2(fecha.getDate())}.pdf`;
}

/** Nombre del usuario en sesión. */
export function usuarioSesionPdf(): string {
  try {
    const info = JSON.parse(localStorage.getItem('userInfo') ?? 'null');
    const nombre = [info?.nombre, info?.apellidoPaterno].filter((x) => typeof x === 'string' && x.trim()).join(' ');
    return nombre || 'Usuario';
  } catch {
    return 'Usuario';
  }
}

/** Logotipo de letras blancas para la franja azul marino. */
export async function cargarLogoTancol(): Promise<string | null> {
  try {
    const resp = await fetch(new URL('logotipo.png', document.baseURI).toString());
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return await new Promise<string>((resolve, reject) => {
      const lector = new FileReader();
      lector.onload = () => resolve(lector.result as string);
      lector.onerror = reject;
      lector.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/** Franja del encabezado en la hoja actual. */
export function dibujarEncabezadoTancol(doc: jsPDF, datos: DatosPdfTancol): void {
  const W = doc.internal.pageSize.getWidth();
  const x = datos.logo ? PDF_MARGEN + 33 : PDF_MARGEN;
  doc.setFillColor(...PDF_COLOR.marino);
  doc.rect(0, 0, W, PDF_ALTO_ENCABEZADO, 'F');
  if (datos.logo) doc.addImage(datos.logo, 'PNG', PDF_MARGEN, 6.5, 27, 9.1);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(datos.titulo, x, datos.subtitulo ? 12.5 : 14);
  if (datos.subtitulo) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(doc.splitTextToSize(datos.subtitulo, W - x - PDF_MARGEN)[0] ?? '', x, 17.5);
  }
  doc.setDrawColor(...PDF_COLOR.celeste);
  doc.setLineWidth(0.53);
  doc.line(0, PDF_ALTO_ENCABEZADO, W, PDF_ALTO_ENCABEZADO);
  doc.setTextColor(...PDF_COLOR.texto);
  doc.setFont('helvetica', 'normal');
}

/** Pie en la hoja actual. */
export function dibujarPieTancol(doc: jsPDF, datos: DatosPdfTancol, pagina: number, total: number): void {
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  doc.setDrawColor(...PDF_COLOR.borde);
  doc.setLineWidth(0.2);
  doc.line(PDF_MARGEN, H - 11, W - PDF_MARGEN, H - 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...PDF_COLOR.suave);
  doc.text('Tancol', PDF_MARGEN, H - 6.5);
  doc.text(`Descargado por ${datos.usuario} · ${fechaHoraPdf(datos.fecha)}`, W / 2, H - 6.5, { align: 'center' });
  doc.text(`Página ${pagina} de ${total}`, W - PDF_MARGEN, H - 6.5, { align: 'right' });
  doc.setTextColor(...PDF_COLOR.texto);
}

/** Línea «Descargado el … por …» en la primera hoja; regresa la siguiente y libre. */
export function dibujarDescargaTancol(doc: jsPDF, datos: DatosPdfTancol, y = PDF_TOP - 1): number {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...PDF_COLOR.suave);
  doc.text(`Descargado el ${fechaHoraPdf(datos.fecha)} por ${datos.usuario}`, PDF_MARGEN, y);
  doc.setTextColor(...PDF_COLOR.texto);
  return y + 6;
}

/** Al terminar el contenido: encabezado y pie en todas las hojas. */
export function aplicarFormatoTancol(doc: jsPDF, datos: DatosPdfTancol): void {
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    dibujarEncabezadoTancol(doc, datos);
    dibujarPieTancol(doc, datos, i, total);
  }
}

/**
 * Agrega a las opciones de una tabla (jspdf-autotable) los estilos del sistema y el margen
 * superior/inferior para no encimarse con el encabezado y el pie. Lo que traiga la tabla gana.
 */
export function opcionesTablaTancol<T extends Record<string, any>>(opts: T): T {
  return {
    ...opts,
    theme: opts['theme'] ?? PDF_TABLA.theme,
    // Los totales solo al final de la tabla, no en cada hoja.
    showFoot: opts['showFoot'] ?? 'lastPage',
    margin: { left: PDF_MARGEN, right: PDF_MARGEN, ...(opts['margin'] ?? {}), top: PDF_TOP, bottom: PDF_BOTTOM },
    styles: { ...PDF_TABLA.styles, ...(opts['styles'] ?? {}) },
    headStyles: { ...PDF_TABLA.headStyles, ...(opts['headStyles'] ?? {}) },
    footStyles: { ...PDF_TABLA.footStyles, ...(opts['footStyles'] ?? {}) },
    alternateRowStyles: { ...PDF_TABLA.alternateRowStyles, ...(opts['alternateRowStyles'] ?? {}) },
  };
}

/**
 * Abre el PDF en otra pestaña (para imprimir). El título del documento es «TS-<Título>-AAAA-MM-DD»,
 * el nombre que propone el visor al guardarlo.
 */
export function abrirPdfTancol(doc: jsPDF, titulo: string, fecha = new Date()): void {
  const nombre = nombreArchivoPdf(titulo, fecha).replace(/\.pdf$/, '');
  doc.setProperties({ title: nombre, author: 'Tancol', creator: 'Sistema Tancol' });
  // El visor muestra el título del documento (no el identificador del blob).
  doc.viewerPreferences({ DisplayDocTitle: true });
  const url = URL.createObjectURL(doc.output('blob'));
  const ventana = window.open(url, '_blank');
  if (!ventana) doc.save(`${nombre}.pdf`);
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
