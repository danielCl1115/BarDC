import ExcelJS from "exceljs";
import { requireAdmin } from "@/lib/auth";
import { getBarActual, requireModulo } from "@/lib/modulos";
import { fmtFecha } from "@/lib/format";
import { metodoLabel } from "@/lib/metodo-pago";
import { ymdEnZona } from "@/lib/tz";
import {
  UUID_RE,
  cargarCierre,
  cargarVentasCierre,
  pagoDeVenta,
  productosVendidos,
} from "@/lib/cierres";

const MONEY_FMT = '"$"#,##0';
const PCT_FMT = "0.0%";
const QTY_FMT = "#,##0.###";
const HEADER_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0E7490" } };
const HEADER_FONT: Partial<ExcelJS.Font> = { color: { argb: "FFFFFFFF" }, bold: true };
const DESTACADO_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE6FBFF" } };

function estilizarEncabezado(fila: ExcelJS.Row) {
  fila.eachCell((celda) => {
    celda.fill = HEADER_FILL;
    celda.font = HEADER_FONT;
    celda.alignment = { vertical: "middle" };
  });
  fila.height = 22;
}

function comoTabla(hoja: ExcelJS.Worksheet, columnas: number) {
  hoja.views = [{ state: "frozen", ySplit: 1 }];
  hoja.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columnas } };
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  await requireModulo("cierres");
  const { id } = await params;
  if (!UUID_RE.test(id)) return new Response("No encontrado", { status: 404 });

  const [cierre, { ventas, truncado }, { barNombre, modulos }] = await Promise.all([
    cargarCierre(id),
    cargarVentasCierre(id),
    getBarActual(),
  ]);
  if (!cierre) return new Response("No encontrado", { status: 404 });

  const conGanancias = modulos.includes("ganancias");
  const productos = productosVendidos(ventas);
  const ganancia = cierre.total - cierre.costo;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Stockeo";
  workbook.created = new Date();

  // ---- Hoja 1: Resumen del cierre ----
  const resumen = workbook.addWorksheet("Resumen");
  resumen.columns = [
    { key: "a", width: 52 },
    { key: "b", width: 16 },
    { key: "c", width: 22 },
  ];

  resumen.addRow([`Cierre de día ${cierre.numero}`, barNombre]).font = { bold: true, size: 14 };
  resumen.addRow(["Desde (primera venta)", fmtFecha(cierre.desde)]);
  resumen.addRow(["Hasta (hora del cierre)", fmtFecha(cierre.hasta)]);
  resumen.addRow(["Cerrado por", cierre.cerradoPor]);
  resumen.addRow(["Cuentas cobradas", cierre.cuentas]);
  resumen.addRow([]);

  // Cómo pagaron los clientes
  estilizarEncabezado(resumen.addRow(["Cómo pagaron los clientes", "Cuentas", "Total"]));
  const filaPago = (nombre: string, cuentas: number, total: number) => {
    const f = resumen.addRow([nombre, cuentas, total]);
    f.getCell(3).numFmt = MONEY_FMT;
    return f;
  };
  filaPago("Efectivo", cierre.efectivo.cuentas, cierre.efectivo.total);
  filaPago("Transferencia", cierre.transferencia.cuentas, cierre.transferencia.total);
  filaPago("Mixto", cierre.mixto.cuentas, cierre.mixto.total);
  const filaTotal = filaPago("Total vendido", cierre.cuentas, cierre.total);
  filaTotal.font = { bold: true };
  resumen.addRow([]);

  // Detalle del pago mixto
  estilizarEncabezado(resumen.addRow(["Detalle de los pagos mixtos", "", "Total"]));
  const fMixEf = resumen.addRow(["Parte pagada en efectivo", "", cierre.mixto.enEfectivo]);
  fMixEf.getCell(3).numFmt = MONEY_FMT;
  const fMixTr = resumen.addRow(["Parte pagada por transferencia", "", cierre.mixto.enTransferencia]);
  fMixTr.getCell(3).numFmt = MONEY_FMT;
  const fMixTot = resumen.addRow(["Total pagos mixtos", "", cierre.mixto.total]);
  fMixTot.getCell(3).numFmt = MONEY_FMT;
  fMixTot.font = { bold: true };
  resumen.addRow([]);

  // La plata real de cada tipo
  estilizarEncabezado(resumen.addRow(["Dinero recibido (lo que debe haber)", "", "Total"]));
  const fEf = resumen.addRow([
    "En efectivo (efectivo + parte en efectivo de los mixtos)",
    "",
    cierre.efectivoRecibido,
  ]);
  const fTr = resumen.addRow([
    "Por transferencia (transferencia + parte transferida de los mixtos)",
    "",
    cierre.transferenciaRecibida,
  ]);
  const fSuma = resumen.addRow(["Total recibido", "", cierre.efectivoRecibido + cierre.transferenciaRecibida]);
  for (const f of [fEf, fTr, fSuma]) f.getCell(3).numFmt = MONEY_FMT;
  fEf.font = { bold: true };
  fTr.font = { bold: true };
  fSuma.font = { bold: true };
  for (const f of [fEf, fTr, fSuma]) {
    f.eachCell((c) => {
      c.fill = DESTACADO_FILL;
    });
  }

  if (conGanancias) {
    resumen.addRow([]);
    estilizarEncabezado(resumen.addRow(["Ganancia del cierre", "", "Valor"]));
    const fCosto = resumen.addRow(["Costo de lo vendido", "", cierre.costo]);
    fCosto.getCell(3).numFmt = MONEY_FMT;
    const fGan = resumen.addRow(["Ganancia", "", ganancia]);
    fGan.getCell(3).numFmt = MONEY_FMT;
    fGan.font = { bold: true, color: { argb: "FF0F766E" } };
    const fMargen = resumen.addRow(["Margen de ganancia", "", cierre.total > 0 ? ganancia / cierre.total : 0]);
    fMargen.getCell(3).numFmt = PCT_FMT;
  }

  if (cierre.pendientes.length > 0) {
    resumen.addRow([]);
    const totalPend = cierre.pendientes.reduce((s, p) => s + p.total, 0);
    estilizarEncabezado(resumen.addRow(["Cuentas abiertas al cerrar (no incluidas)", "Cuentas", "Total"]));
    const fPend = resumen.addRow(["Se cuentan en el siguiente cierre cuando se cobren", cierre.pendientes.length, totalPend]);
    fPend.getCell(3).numFmt = MONEY_FMT;
  }

  if (truncado) {
    resumen.addRow([]);
    resumen.addRow(["Aviso: la hoja \"Cuentas\" muestra solo las primeras cuentas del cierre; los totales de esta hoja son completos."]);
  }

  // ---- Hoja 2: cada cuenta cobrada ----
  const hojaCuentas = workbook.addWorksheet("Cuentas");
  hojaCuentas.columns = [
    { header: "Fecha y hora", key: "fecha", width: 24 },
    { header: "Cliente", key: "cliente", width: 28 },
    { header: "Forma de pago", key: "metodo", width: 16 },
    { header: "Efectivo", key: "efectivo", width: 16, style: { numFmt: MONEY_FMT } },
    { header: "Transferencia", key: "transferencia", width: 16, style: { numFmt: MONEY_FMT } },
    { header: "Total", key: "total", width: 16, style: { numFmt: MONEY_FMT } },
  ];
  estilizarEncabezado(hojaCuentas.getRow(1));
  for (const v of ventas) {
    const pago = pagoDeVenta(v);
    hojaCuentas.addRow({
      fecha: fmtFecha(v.cerradaEn),
      cliente: v.cliente,
      metodo: metodoLabel(v.metodo),
      efectivo: pago.efectivo,
      transferencia: pago.transferencia,
      total: v.total,
    });
  }
  comoTabla(hojaCuentas, 6);
  const filaSumas = hojaCuentas.addRow({
    fecha: "Total",
    efectivo: ventas.reduce((s, v) => s + pagoDeVenta(v).efectivo, 0),
    transferencia: ventas.reduce((s, v) => s + pagoDeVenta(v).transferencia, 0),
    total: ventas.reduce((s, v) => s + v.total, 0),
  });
  filaSumas.font = { bold: true };

  // ---- Hoja 3: productos vendidos ----
  const hojaProductos = workbook.addWorksheet("Productos vendidos");
  hojaProductos.columns = [
    { header: "Producto", key: "producto", width: 32 },
    { header: "Cantidad", key: "cantidad", width: 14, style: { numFmt: QTY_FMT } },
    { header: "Ventas", key: "ventas", width: 16, style: { numFmt: MONEY_FMT } },
    ...(conGanancias
      ? [
          { header: "Costo", key: "costo", width: 16, style: { numFmt: MONEY_FMT } },
          { header: "Ganancia", key: "ganancia", width: 16, style: { numFmt: MONEY_FMT } },
        ]
      : []),
  ];
  estilizarEncabezado(hojaProductos.getRow(1));
  for (const p of productos) {
    hojaProductos.addRow({
      producto: p.producto,
      cantidad: p.cantidad,
      ventas: p.ventas,
      costo: p.costo,
      ganancia: p.ventas - p.costo,
    });
  }
  comoTabla(hojaProductos, conGanancias ? 5 : 3);

  // ---- Hoja 4: cuentas que seguían abiertas ----
  if (cierre.pendientes.length > 0) {
    const hojaPend = workbook.addWorksheet("Cuentas abiertas");
    hojaPend.columns = [
      { header: "Cliente", key: "nombre", width: 32 },
      { header: "Total", key: "total", width: 16, style: { numFmt: MONEY_FMT } },
    ];
    estilizarEncabezado(hojaPend.getRow(1));
    for (const p of cierre.pendientes) hojaPend.addRow({ nombre: p.nombre, total: p.total });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const nombreArchivo = `cierre-${cierre.numero}-${ymdEnZona(cierre.hasta)}.xlsx`;

  return new Response(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nombreArchivo}"`,
    },
  });
}
