import { formatMoney } from './format.js';

const TYPE_LABEL = { INCOME: 'Ingreso', EXPENSE: 'Gasto' };

/* ───────────────────────────── CSV ───────────────────────────── */

function csvCell(value) {
  let text = String(value ?? '');
  // Si un texto empieza con = + - @ Excel podría ejecutarlo como fórmula.
  // Anteponer ' lo convierte en texto normal.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  // Si contiene coma, comillas o saltos de línea, va entre comillas
  // (y las comillas internas se duplican).
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function buildTransactionsCsv(transactions) {
  const header = ['Fecha', 'Tipo', 'Categoría', 'Descripción', 'Monto'];
  const rows = transactions.map((t) => [
    t.date,
    TYPE_LABEL[t.type] ?? t.type,
    t.category,
    t.description,
    t.amount.toFixed(2),
  ]);

  const lines = [header, ...rows].map((row) => row.map(csvCell).join(','));
  // \uFEFF (BOM) hace que Excel lea bien las tildes y la ñ
  return '\uFEFF' + lines.join('\r\n');
}

export function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/* ───────────────────────────── PDF ───────────────────────────── */

// Paleta del sistema (los mismos colores Tailwind que usa la app)
const C = {
  primary: [30, 41, 59], // slate-800: Navbar y botones
  accent: [79, 70, 229], // indigo-600: línea de balance en Reportes
  income: [16, 185, 129], // emerald-500: ingresos
  positive: [5, 150, 105], // emerald-600: balance positivo
  expense: [244, 63, 94], // rose-500: gastos
  danger: [220, 38, 38], // red-600: valores negativos
  slate100: [241, 245, 249], // fondo de la app / tarjetas
  slate200: [226, 232, 240],
  slate300: [203, 213, 225],
  slate400: [148, 163, 184],
  text: [30, 41, 59],
  muted: [100, 116, 139], // slate-500
  white: [255, 255, 255],
};
// Colores de la dona: top 4 categorías + "Otras"
const SLICE_COLORS = [C.primary, C.accent, C.positive, C.expense, C.slate400];
const SLICE_TEXT = [C.white, C.white, C.white, C.white, C.text];

const PAGE_W = 210;
const MARGIN = 14;
const CONTENT_W = PAGE_W - MARGIN * 2;
const RIGHT = PAGE_W - MARGIN;

/* ── utilidades de texto y fechas ── */

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const utcDate = (m) => new Date(Date.UTC(m.year, m.month - 1, 1));

// "Noviembre de 2026"
function longMonth(m) {
  return capitalize(
    utcDate(m).toLocaleDateString('es-PE', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
  );
}

// "noviembre de 2026" (minúscula, para usar dentro de una frase)
const monthText = (m) => longMonth(m).toLowerCase();

// "Nov" o "Nov-26" (con año cuando el rango cruza de un año a otro)
function shortMonth(m, withYear) {
  const name = utcDate(m)
    .toLocaleDateString('es-PE', { month: 'short', timeZone: 'UTC' })
    .replace('.', '');
  return capitalize(name) + (withYear ? `-${String(m.year).slice(2)}` : '');
}

const setFill = (doc, c) => doc.setFillColor(c[0], c[1], c[2]);
const setStroke = (doc, c) => doc.setDrawColor(c[0], c[1], c[2]);
const setColor = (doc, c) => doc.setTextColor(c[0], c[1], c[2]);

// Reduce el tamaño de letra hasta que el texto quepa en `maxWidth`
function fitFont(doc, text, maxWidth, startSize, minSize = 7) {
  let size = startSize;
  doc.setFontSize(size);
  while (doc.getTextWidth(text) > maxWidth && size > minSize) {
    size -= 0.5;
    doc.setFontSize(size);
  }
}

function truncate(doc, text, maxWidth) {
  if (doc.getTextWidth(text) <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && doc.getTextWidth(`${t}...`) > maxWidth) t = t.slice(0, -1);
  return `${t.trimEnd()}...`;
}

/* ── datos derivados ── */

function expensesByCategory(transactions) {
  const totals = new Map();
  for (const t of transactions) {
    if (t.type !== 'EXPENSE') continue;
    totals.set(t.category, (totals.get(t.category) ?? 0) + t.amount);
  }

  const sorted = [...totals.entries()]
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount);
  const total = sorted.reduce((sum, c) => sum + c.amount, 0);

  // Máximo 5 porciones: las 4 mayores y el resto agrupado
  let slices = sorted;
  if (sorted.length > 5) {
    const rest = sorted.slice(4).reduce((sum, c) => sum + c.amount, 0);
    slices = [...sorted.slice(0, 4), { name: 'Otras', amount: rest }];
  }

  return {
    total,
    top: sorted[0] ? { ...sorted[0], pct: (sorted[0].amount / total) * 100 } : null,
    slices: slices.map((s) => ({ ...s, pct: total > 0 ? (s.amount / total) * 100 : 0 })),
  };
}

function buildSummary({ history, totals, cats }) {
  const first = history[0];
  const last = history[history.length - 1];
  const range =
    history.length === 1 ? `en ${monthText(first)}` : `entre ${monthText(first)} y ${monthText(last)}`;

  const parts = [
    `${capitalize(range)}, tus ingresos sumaron ${formatMoney(totals.income)} y tus gastos ` +
      `${formatMoney(totals.expenses)}, con un balance de ${formatMoney(totals.balance)}.`,
  ];

  if (totals.balance >= 0) {
    const rate = totals.income > 0 ? ` (${Math.round((totals.balance / totals.income) * 100)}% de tus ingresos)` : '';
    parts.push(`Lograste ahorrar en el periodo${rate}.`);
  } else {
    parts.push('Tus gastos superaron a tus ingresos en el periodo.');
  }

  parts.push(`Tu gasto promedio fue de ${formatMoney(totals.avgExpenses)} por mes.`);
  if (cats.top) {
    parts.push(`${cats.top.name} fue la categoría con más peso (${Math.round(cats.top.pct)}% de tus gastos).`);
  }
  return parts.join(' ');
}

function buildConclusions({ history, totals, cats, transactions }) {
  const items = [];

  // 1) Balance / ahorro
  if (totals.balance >= 0) {
    const rate =
      totals.income > 0
        ? `, equivalente al ${Math.round((totals.balance / totals.income) * 100)}% de tus ingresos`
        : '';
    items.push({
      lead: 'Balance:',
      body: `cerraste el periodo con ${formatMoney(totals.balance)}${rate}.`,
    });
  } else {
    items.push({
      lead: 'Balance:',
      body: `tus gastos superaron a tus ingresos en ${formatMoney(-totals.balance)} durante el periodo.`,
    });
  }

  // 2) Mejor / peor mes (o cantidad de movimientos si es un solo mes)
  if (history.length > 1) {
    const best = history.reduce((a, b) => (b.balance > a.balance ? b : a));
    const worst = history.reduce((a, b) => (b.balance < a.balance ? b : a));
    items.push({
      lead: 'Evolución:',
      body:
        best.balance === worst.balance
          ? `tu balance fue de ${formatMoney(best.balance)} en todos los meses.`
          : `el mejor balance fue en ${monthText(best)} (${formatMoney(best.balance)}) y el más ajustado en ` +
            `${monthText(worst)} (${formatMoney(worst.balance)}).`,
    });
  } else {
    items.push({
      lead: 'Movimientos:',
      body: `registraste ${transactions.length} movimientos en el mes.`,
    });
  }

  // 3) Categoría principal de gasto
  items.push(
    cats.top
      ? {
          lead: 'Gasto principal:',
          body: `${cats.top.name} concentró el ${Math.round(cats.top.pct)}% de tus gastos (${formatMoney(cats.top.amount)}).`,
        }
      : { lead: 'Gastos:', body: 'no registraste gastos en este periodo.' },
  );

  return items;
}

/* ── bloques de dibujo ── */

function sectionTitle(doc, text, x, y) {
  setFill(doc, C.primary);
  doc.rect(x, y - 4.2, 1.3, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  setColor(doc, C.text);
  doc.text(text, x + 4, y);
}

function drawHeader(doc, { periodLabel, userName }) {
  // Esquina decorativa
  setFill(doc, C.slate200);
  doc.triangle(150, 0, PAGE_W, 0, PAGE_W, 60, 'F');
  setFill(doc, C.primary);
  doc.triangle(172, 0, PAGE_W, 0, PAGE_W, 38, 'F');

  // Logo: tres barras ascendentes + nombre
  setFill(doc, C.primary);
  doc.rect(14, 18, 4, 8, 'F');
  doc.rect(19.5, 14, 4, 12, 'F');
  doc.rect(25, 10, 4, 16, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  setColor(doc, C.text);
  doc.text('Gestor de Finanzas', 33, 18);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  setColor(doc, C.muted);
  doc.text('CONTROL DE INGRESOS Y GASTOS', 33, 23);

  // Título
  setFill(doc, C.primary);
  doc.rect(MARGIN, 31, 1.8, 16, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  setColor(doc, C.text);
  doc.text('Reporte Financiero', 20, 40);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  setColor(doc, C.muted);
  doc.text(periodLabel, 20, 46.5);

  doc.setFontSize(8.5);
  const meta = [userName && `Usuario: ${userName}`, `Generado el ${new Date().toLocaleDateString('es-PE')}`]
    .filter(Boolean)
    .join('   |   ');
  doc.text(meta, MARGIN, 53);
}

function drawSummary(doc, text, y) {
  // Icono: barras ascendentes
  setFill(doc, C.primary);
  doc.rect(15, y + 14, 3.5, 6, 'F');
  doc.rect(20.5, y + 10, 3.5, 10, 'F');
  doc.rect(26, y + 6, 3.5, 14, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  setColor(doc, C.primary);
  doc.text('Resumen ejecutivo', 40, y + 1);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  setColor(doc, C.text);
  const lines = doc.splitTextToSize(text, RIGHT - 40);
  doc.text(lines, 40, y + 7.5, { lineHeightFactor: 1.4 });

  const end = y + 7.5 + lines.length * 4.7;
  setStroke(doc, C.slate300);
  doc.setLineWidth(0.4);
  doc.line(35, y - 4, 35, Math.max(end - 3, y + 21));
  return Math.max(end, y + 22);
}

function drawKpis(doc, y, cards) {
  const gap = 4;
  const w = (CONTENT_W - gap * (cards.length - 1)) / cards.length;
  const h = 20;

  cards.forEach((card, i) => {
    const x = MARGIN + i * (w + gap);
    setFill(doc, C.slate100);
    doc.roundedRect(x, y, w, h, 2, 2, 'F');
    setFill(doc, card.color);
    doc.rect(x + 1.5, y + h - 1, w - 3, 1, 'F');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    setColor(doc, C.muted);
    doc.text(card.label, x + 4, y + 6.5);

    doc.setFont('helvetica', 'bold');
    fitFont(doc, card.value, w - 8, 12, 8);
    setColor(doc, card.valueColor ?? C.text);
    doc.text(card.value, x + 4, y + 14.5);
  });

  return y + h;
}

function niceStep(range, ticks) {
  const raw = range / ticks;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return nice * pow;
}

// Línea del balance mensual (el mismo balance que ya define el sistema)
function drawBalanceChart(doc, history, { x, y, w, h }) {
  const values = history.map((m) => m.balance);
  const min = Math.min(0, ...values);
  let max = Math.max(0, ...values);
  if (max === min) max = min + 1;

  const step = niceStep(max - min, 4);
  const yMin = Math.floor(min / step) * step;
  const yMax = Math.ceil(max / step) * step;
  const tickCount = Math.round((yMax - yMin) / step);

  const labelW = 15;
  const plotX = x + labelW;
  const plotW = w - labelW - 2;
  const plotY = y + 2;
  const plotH = h - 20; // deja sitio para las etiquetas del eje X y la leyenda
  const toY = (v) => plotY + plotH - ((v - yMin) / (yMax - yMin)) * plotH;

  // Rejilla y etiquetas del eje Y
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  for (let i = 0; i <= tickCount; i++) {
    const v = yMin + i * step;
    const isZero = Math.abs(v) < step / 1000;
    const yy = toY(v);
    setStroke(doc, isZero ? C.slate400 : C.slate200);
    doc.setLineWidth(isZero ? 0.3 : 0.15);
    doc.line(plotX, yy, plotX + plotW, yy);
    setColor(doc, C.muted);
    const label = v.toLocaleString('en-US', { maximumFractionDigits: step < 1 ? 2 : 0 });
    doc.text(label, plotX - 2, yy + 0.8, { align: 'right' });
  }

  // Etiquetas del eje X (si hay muchos meses, se muestran salteadas)
  const n = history.length;
  const pad = Math.min(5, plotW / 4);
  const toX = (i) =>
    n === 1 ? plotX + plotW / 2 : plotX + pad + (i * (plotW - pad * 2)) / (n - 1);
  const withYear = history[0].year !== history[n - 1].year;
  const every = Math.ceil(n / 8);
  history.forEach((m, i) => {
    if (i % every !== 0) return;
    setColor(doc, C.muted);
    doc.text(shortMonth(m, withYear), toX(i), plotY + plotH + 4.5, { align: 'center' });
  });

  // Línea y puntos
  setStroke(doc, C.accent);
  doc.setLineWidth(0.7);
  for (let i = 1; i < n; i++) {
    doc.line(toX(i - 1), toY(values[i - 1]), toX(i), toY(values[i]));
  }
  if (n <= 24) {
    setFill(doc, C.white);
    doc.setLineWidth(0.5);
    values.forEach((v, i) => doc.circle(toX(i), toY(v), 1, 'FD'));
  }

  // Leyenda
  const cx = plotX + plotW / 2;
  const ly = y + h - 3;
  setStroke(doc, C.accent);
  doc.setLineWidth(0.7);
  doc.line(cx - 16, ly, cx - 9, ly);
  setFill(doc, C.white);
  doc.setLineWidth(0.5);
  doc.circle(cx - 12.5, ly, 1, 'FD');
  doc.setFontSize(7);
  setColor(doc, C.text);
  doc.text('Balance mensual', cx - 7, ly + 0.9);
}

function drawSector(doc, cx, cy, radius, a0, a1) {
  const steps = Math.max(2, Math.ceil(((a1 - a0) * 180) / Math.PI / 4));
  const pts = [[cx, cy]];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push([cx + radius * Math.cos(a), cy + radius * Math.sin(a)]);
  }
  // doc.lines recibe desplazamientos relativos al punto anterior
  const deltas = pts.slice(1).map(([px, py], i) => [px - pts[i][0], py - pts[i][1]]);
  doc.lines(deltas, cx, cy, [1, 1], 'FD', true);
}

function drawDonut(doc, cats, { x, y, w, h }) {
  const R = Math.min(22, h * 0.39);
  const r = R * 0.57;
  const cx = x + R + 2;
  const cy = y + h / 2;

  if (cats.slices.length === 0 || cats.total <= 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    setColor(doc, C.muted);
    doc.text('Sin gastos en este periodo', x + w / 2, cy, { align: 'center' });
    return;
  }

  // Porciones
  setStroke(doc, C.white);
  doc.setLineWidth(0.6);
  let angle = -Math.PI / 2; // arranca arriba y avanza en sentido horario
  const segments = cats.slices.map((s, i) => {
    const sweep = (s.amount / cats.total) * Math.PI * 2;
    const seg = { ...s, i, a0: angle, a1: angle + sweep };
    angle += sweep;
    return seg;
  });

  segments.forEach((seg) => {
    setFill(doc, SLICE_COLORS[seg.i]);
    if (segments.length === 1) doc.circle(cx, cy, R, 'F');
    else drawSector(doc, cx, cy, R, seg.a0, seg.a1);
  });

  // Agujero central
  setFill(doc, C.white);
  doc.circle(cx, cy, r, 'F');

  // Porcentaje dentro de cada porción (solo si cabe)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  segments.forEach((seg) => {
    if (seg.pct < 7) return;
    const mid = (seg.a0 + seg.a1) / 2;
    const rr = (R + r) / 2;
    setColor(doc, SLICE_TEXT[seg.i]);
    doc.text(`${Math.round(seg.pct)}%`, cx + rr * Math.cos(mid), cy + rr * Math.sin(mid), {
      align: 'center',
      baseline: 'middle',
    });
  });

  // Total en el centro
  const totalText = formatMoney(cats.total);
  doc.setFont('helvetica', 'bold');
  fitFont(doc, totalText, r * 2 - 3, 8, 6);
  setColor(doc, C.text);
  doc.text(totalText, cx, cy - 0.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.5);
  setColor(doc, C.muted);
  doc.text('Total de gastos', cx, cy + 3.5, { align: 'center' });

  // Leyenda
  const legendX = cx + R + 6;
  const rowH = 7;
  let ly = cy - (segments.length * rowH) / 2 + 4;
  doc.setFontSize(7.5);
  segments.forEach((seg) => {
    setFill(doc, SLICE_COLORS[seg.i]);
    doc.rect(legendX, ly - 2.6, 3, 3, 'F');
    doc.setFont('helvetica', 'normal');
    setColor(doc, C.text);
    doc.text(truncate(doc, seg.name, x + w - (legendX + 5) - 9), legendX + 5, ly);
    doc.text(`${Math.round(seg.pct)}%`, x + w, ly, { align: 'right' });
    ly += rowH;
  });
}

// Texto con lead en negrita seguido del cuerpo; devuelve las líneas ya cortadas
function wrapBullet(doc, lead, body, width) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  const leadW = doc.getTextWidth(`${lead} `);
  doc.setFont('helvetica', 'normal');

  const lines = [];
  let line = '';
  let available = width - leadW;
  for (const word of body.split(' ')) {
    const test = line ? `${line} ${word}` : word;
    if (doc.getTextWidth(test) <= available) {
      line = test;
    } else {
      lines.push(line);
      line = word;
      available = width;
    }
  }
  if (line) lines.push(line);
  return { leadW, lines };
}

function drawConclusions(doc, items, y) {
  const bulletX = 71;
  const textX = bulletX + 4;
  const textW = RIGHT - 4 - textX;
  const lineH = 4.3;

  const wrapped = items.map((it) => ({ ...it, ...wrapBullet(doc, it.lead, it.body, textW) }));
  const contentH = wrapped.reduce((sum, it) => sum + it.lines.length * lineH, 0) + (items.length - 1) * 2;
  const h = Math.max(26, contentH + 9);

  // Si no cabe en la página, pasa a la siguiente
  if (y + h > 280) {
    doc.addPage();
    y = 18;
  }

  setFill(doc, C.slate100);
  doc.roundedRect(MARGIN, y, CONTENT_W, h, 3, 3, 'F');

  // Icono tipo diana + título
  const midY = y + h / 2;
  setStroke(doc, C.primary);
  doc.setLineWidth(0.8);
  doc.circle(24, midY, 6, 'S');
  doc.circle(24, midY, 3.4, 'S');
  setFill(doc, C.primary);
  doc.circle(24, midY, 1.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  setColor(doc, C.primary);
  doc.text('Conclusiones', 34, midY + 1.3);

  setStroke(doc, C.slate300);
  doc.setLineWidth(0.4);
  doc.line(66, y + 5, 66, y + h - 5);

  // Viñetas
  let ty = y + 7.5;
  wrapped.forEach((it) => {
    setFill(doc, C.primary);
    doc.circle(bulletX, ty - 1, 0.9, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    setColor(doc, C.text);
    doc.text(it.lead, textX, ty);

    doc.setFont('helvetica', 'normal');
    it.lines.forEach((line, idx) => {
      doc.text(line, idx === 0 ? textX + it.leadW : textX, ty);
      ty += lineH;
    });
    ty += 2;
  });

  return y + h;
}

function drawPageFooters(doc) {
  const pages = doc.getNumberOfPages();
  const pageH = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    setStroke(doc, C.primary);
    doc.setLineWidth(0.5);
    doc.line(MARGIN, pageH - 12, RIGHT, pageH - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    setColor(doc, C.muted);
    doc.text('Gestor de Finanzas', MARGIN, pageH - 7.5);
    doc.text(`Página ${i} de ${pages}`, RIGHT, pageH - 7.5, { align: 'right' });
  }
}

export async function exportReportPdf({ history, transactions, userName, filename }) {
  // Carga perezosa: jsPDF pesa bastante y solo se descarga al exportar
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  // Datos del periodo
  const first = history[0];
  const last = history[history.length - 1];
  const periodLabel =
    history.length === 1 ? longMonth(first) : `${longMonth(first)} a ${monthText(last)}`;

  const income = history.reduce((sum, m) => sum + m.income, 0);
  const expenses = history.reduce((sum, m) => sum + m.expenses, 0);
  const totals = {
    income,
    expenses,
    balance: income - expenses,
    avgExpenses: expenses / history.length,
  };
  const cats = expensesByCategory(transactions);

  // 1) Encabezado y resumen ejecutivo
  drawHeader(doc, { periodLabel, userName });
  const summary = buildSummary({ history, totals, cats });
  let y = drawSummary(doc, summary, 64);

  // 2) Tarjetas
  y = drawKpis(doc, y + 5, [
    { label: 'Ingresos totales', value: formatMoney(totals.income), color: C.income },
    { label: 'Gastos totales', value: formatMoney(totals.expenses), color: C.expense },
    {
      label: 'Balance del periodo',
      value: formatMoney(totals.balance),
      color: C.accent,
      valueColor: totals.balance < 0 ? C.danger : C.positive,
    },
    { label: 'Gasto promedio mensual', value: formatMoney(totals.avgExpenses), color: C.primary },
  ]);

  // 3) Evolución del balance (izquierda) + distribución de gastos (derecha)
  y += 13;
  sectionTitle(doc, 'Evolución del balance', MARGIN, y);
  sectionTitle(doc, 'Distribución de gastos', 108, y);
  const chartY = y + 4;
  const manyMonths = history.length > 5;
  const chartH = manyMonths ? 92 : 54;
  setStroke(doc, C.slate300);
  doc.setLineWidth(0.4);
  doc.line(104, y - 4, 104, chartY + chartH);
  drawBalanceChart(doc, history, { x: MARGIN, y: chartY, w: 88, h: chartH });
  drawDonut(doc, cats, { x: 108, y: chartY, w: 88, h: chartH });

  // 4) Comparativo mensual: una fila por cada mes del periodo elegido
  if (manyMonths) {
    // La tabla (y las conclusiones) van completas en la página siguiente
    doc.addPage();
    y = 24;
  } else {
    y = chartY + chartH + 9;
  }
  sectionTitle(doc, 'Comparativo mensual', MARGIN, y);

  autoTable(doc, {
    startY: y + 3,
    margin: { top: 16, bottom: 18, left: MARGIN, right: MARGIN },
    head: [['Mes', 'Ingresos', 'Gastos', 'Balance']],
    body: history.map((m) => [
      longMonth(m),
      formatMoney(m.income),
      formatMoney(m.expenses),
      formatMoney(m.balance),
    ]),
    foot: [
      ['Total', formatMoney(totals.income), formatMoney(totals.expenses), formatMoney(totals.balance)],
    ],
    showFoot: 'lastPage',
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 1.7,
      textColor: C.text,
      lineColor: C.slate200,
      lineWidth: 0.2,
      halign: 'center',
    },
    headStyles: { fillColor: C.primary, textColor: C.white, fontStyle: 'bold' },
    footStyles: { fillColor: C.slate100, textColor: C.text, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 0) {
        data.cell.styles.fillColor = C.slate100;
        data.cell.styles.fontStyle = 'bold';
      }
      if (data.column.index === 3) {
        const value = data.section === 'body' ? history[data.row.index]?.balance : totals.balance;
        if (data.section !== 'head' && value !== undefined) {
          data.cell.styles.textColor = value < 0 ? C.danger : C.positive;
        }
      }
    },
  });

  // 5) Conclusiones
  drawConclusions(
    doc,
    buildConclusions({ history, totals, cats, transactions }),
    doc.lastAutoTable.finalY + 8,
  );

  drawPageFooters(doc);
  doc.save(filename);
}