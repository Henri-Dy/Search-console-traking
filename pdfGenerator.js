/**
 * pdfGenerator.js
 * Génère un rapport PDF téléchargeable à partir des données Search Console
 * Utilise la bibliothèque jsPDF (chargée dynamiquement depuis CDN)
 */

import { formatNumber, formatCTR, formatPosition, formatVariation, generateConclusion } from './reportGenerator.js';

/**
 * Charge dynamiquement jsPDF et jsPDF-AutoTable depuis CDN
 * @returns {Promise<jsPDF>} Constructeur jsPDF
 */
const _loadJsPDF = async () => {
  if (window.jspdf && window.jspdf.jsPDF) {
    return window.jspdf.jsPDF;
  }

  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });

  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js';
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });

  return window.jspdf.jsPDF;
};

// ─── Constantes de style PDF ─────────────────────────────────────────────────
const COLORS = {
  BLACK:       [0, 0, 0],
  WHITE:       [255, 255, 255],
  LIGHT_GRAY:  [245, 245, 245],
  MEDIUM_GRAY: [180, 180, 180],
  DARK_GRAY:   [80, 80, 80],
  LEGEND_BG:   [250, 250, 240],   // Fond légèrement crème pour les encadrés "À savoir"
  LEGEND_BORDER: [210, 200, 160], // Bordure dorée discrète
  POSITIVE:    [34, 139, 34],
  NEGATIVE:    [180, 30, 30],
  NEUTRAL:     [100, 100, 100],
};

const PAGE = {
  W: 210,
  H: 297,
  MARGIN: 20,
  CONTENT_W: 170,
};

// ─── Légendes par section ────────────────────────────────────────────────────
// Textes pédagogiques affichés juste après chaque titre de section
const LEGENDS = {
  summary: [
    '📌 How to read this summary?',
    'Clicks: the number of times a user clicked on your site in Google.',
    'Impressions: the number of times your site appeared in search results (even without a click).',
    'CTR (click-through rate): the proportion of people who clicked after seeing your site. Ex: 5% = 5 clicks per 100 impressions.',
    'Average position: your site\'s average ranking in Google. Position 1 = first result. The lower this number, the better.',
    'The arrows indicate the change compared to the previous period of the same duration.',
  ],
  comparison: [
    '📌 How to read this table?',
    'Each row compares the period you have chosen with the previous period of the same duration.',
    'An increase in clicks and impressions is positive. For position, a number that decreases is good news (you are moving up in Google).',
  ],
  queries: [
    '📌 What is a query?',
    'A query is the word or phrase that the user typed into Google before arriving on your site.',
    'This table shows the 20 queries that generate the most clicks. These are the topics for which your site is most visible.',
  ],
  pages: [
    '📌 What does this table show ?',
    'Each row corresponds to a page on your site. The pages listed here are those that appear most often in Google and receive the most visitors.',
    'URL = web address of a page on your site.',
  ],
  countries: [
    '📌 How to interpret geographic distribution ?',
    'This table shows which countries users found your site in Google.',
    'Useful for knowing if your audience is local, national or international.',
  ],
  devices: [
    '📌 Devices used by your visitors',
    'Desktop = desktop or laptop computer.',
    'Mobile = smartphone. Tablet = iPad or equivalent.',
    'If the majority of your visitors come on mobile, your site must be well optimized for small screens.',
  ],
};

/**
 * Classe principale pour la génération du PDF
 */
class PDFGenerator {
  constructor(data) {
    this.data = data;
    this.doc = null;
    this.y = 0;
  }

  async generate() {
    const jsPDF = await _loadJsPDF();
    this.doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    this.y = PAGE.MARGIN;

    this._coverPage();
    this._addPage();
    this._glossaryPage();
    this._addPage();
    this._executiveSummary();
    this._comparisonSection();
    this._addPage();
    this._topQueriesSection();
    this._addPage();
    this._topPagesSection();
    this._addPage();
    this._countriesSection();
    this._devicesSection();
    this._conclusionSection();

    this._addPageNumbers();

    const siteName = this.data.siteUrl.replace(/^(sc-domain:|https?:\/\/)/, '').replace(/\//g, '_');
    const dateStr = new Date().toISOString().split('T')[0];
    this.doc.save(`rapport-seo_${siteName}_${dateStr}.pdf`);
  }

  // ─── Utilitaires de dessin ──────────────────────────────────────────────────

  _addPage() {
    this.doc.addPage();
    this.y = PAGE.MARGIN;
  }

  _checkNewPage(neededHeight = 20) {
    if (this.y + neededHeight > PAGE.H - PAGE.MARGIN) {
      this._addPage();
    }
  }

  _text(text, x, y, options = {}) {
    const { size = 10, bold = false, color = COLORS.BLACK, align = 'left' } = options;
    this.doc.setFontSize(size);
    this.doc.setFont('helvetica', bold ? 'bold' : 'normal');
    this.doc.setTextColor(...color);
    this.doc.text(String(text), x, y, { align });
  }

  _hLine(y, color = COLORS.MEDIUM_GRAY) {
    this.doc.setDrawColor(...color);
    this.doc.setLineWidth(0.3);
    this.doc.line(PAGE.MARGIN, y, PAGE.W - PAGE.MARGIN, y);
  }

  _rect(x, y, w, h, color) {
    this.doc.setFillColor(...color);
    this.doc.rect(x, y, w, h, 'F');
  }

  /**
   * Dessine un rectangle avec bordure (fond + contour)
   */
  _rectBorder(x, y, w, h, fillColor, borderColor) {
    this.doc.setFillColor(...fillColor);
    this.doc.setDrawColor(...borderColor);
    this.doc.setLineWidth(0.4);
    this.doc.rect(x, y, w, h, 'FD');
  }

  _sectionTitle(title) {
    this._checkNewPage(15);
    this.y += 5;
    this._text(title, PAGE.MARGIN, this.y, { size: 13, bold: true, color: COLORS.BLACK });
    this.y += 3;
    this._hLine(this.y, COLORS.BLACK);
    this.y += 7;
  }

  /**
   * Affiche un encadré pédagogique "À savoir" avec plusieurs lignes de texte
   * @param {string[]} lines - Tableau de chaînes. La première est le titre en gras.
   */
  _legendBox(lines) {
    if (!lines || lines.length === 0) return;

    const innerW = PAGE.CONTENT_W - 10; // marge interne gauche/droite de 5mm chaque côté
    const lineHeight = 5.2;
    const padding = { top: 5, bottom: 5, left: 6, right: 6 };

    // Calculer la hauteur totale en tenant compte des retours à la ligne automatiques
    let totalLines = 0;
    lines.forEach((line, i) => {
      const maxW = innerW - padding.left - padding.right;
      const wrapped = this.doc.splitTextToSize(line, maxW);
      totalLines += wrapped.length;
      if (i < lines.length - 1) totalLines += 0.3; // petit espace entre items
    });

    const boxH = padding.top + totalLines * lineHeight + padding.bottom;
    this._checkNewPage(boxH + 4);

    // Fond crème avec bordure
    this._rectBorder(PAGE.MARGIN, this.y, PAGE.CONTENT_W, boxH, COLORS.LEGEND_BG, COLORS.LEGEND_BORDER);

    let curY = this.y + padding.top + lineHeight - 1;

    lines.forEach((line, i) => {
      const maxW = PAGE.CONTENT_W - padding.left - padding.right;
      const wrapped = this.doc.splitTextToSize(line, maxW);
      const isBold = i === 0; // seul le titre (première ligne) est en gras
      wrapped.forEach((wLine) => {
        this._text(wLine, PAGE.MARGIN + padding.left, curY, {
          size: 8.5,
          bold: isBold,
          color: COLORS.DARK_GRAY,
        });
        curY += lineHeight;
      });
      if (i < lines.length - 1) curY += lineHeight * 0.3;
    });

    this.y += boxH + 6;
  }

  // ─── Sections du PDF ────────────────────────────────────────────────────────

  /**
   * Page de couverture
   */
  _coverPage() {
    const { siteUrl, period, previousPeriod } = this.data;
    const siteName = siteUrl.replace(/^(sc-domain:|https?:\/\/)/, '');
    const formatDate = (d) => new Date(d + 'T00:00:00').toLocaleDateString('fr-FR');

    this._rect(0, 0, PAGE.W, PAGE.H, COLORS.BLACK);
    this._rect(PAGE.MARGIN, 90, PAGE.CONTENT_W, 90, COLORS.WHITE);

    this._text('SEO REPORT', PAGE.W / 2, 75, { size: 10, color: COLORS.MEDIUM_GRAY, align: 'center' });

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(22);
    this.doc.setTextColor(0, 0, 0);
    const lines = this.doc.splitTextToSize(siteName, PAGE.CONTENT_W - 20);
    this.doc.text(lines, PAGE.W / 2, 115, { align: 'center' });

    this._text(
      `${formatDate(period.startDate)} — ${formatDate(period.endDate)}`,
      PAGE.W / 2, 140,
      { size: 11, color: COLORS.DARK_GRAY, align: 'center' }
    );
    this._text(
      `Compared to ${formatDate(previousPeriod.startDate)} — ${formatDate(previousPeriod.endDate)}`,
      PAGE.W / 2, 150,
      { size: 9, color: COLORS.NEUTRAL, align: 'center' }
    );
    this._text(
      `Generated on ${new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}`,
      PAGE.W / 2, PAGE.H - 20,
      { size: 9, color: COLORS.MEDIUM_GRAY, align: 'center' }
    );
  }

  /**
   * Page de glossaire — explique tous les termes techniques en langage clair
   */
  _glossaryPage() {
    this._sectionTitle('Glossary — understanding this report');

    this._text(
      'This report uses terms from natural referencing (SEO). Here is their simple meaning.',
      PAGE.MARGIN, this.y,
      { size: 9.5, color: COLORS.DARK_GRAY }
    );
    this.y += 10;

    const terms = [
      {
        term: 'Google Search Console',
        def: 'Free tool provided by Google that shows how your site appears in Google search results. This report extracts data from it.',
      },
      {
        term: 'Impressions',
        def: 'Number of times your site appeared in Google results, whether the user clicked or not. One impression = one appearance on screen.',
      },
      {
        term: 'Clics',
        def: 'Number of times a user clicked on your site in Google results to access your content.',
      },
      {
        term: 'CTR - Click-Through Rate',
        def: 'Percentage of people who clicked on your site after seeing it. Formula: Clicks ÷ Impressions × 100. Example: 200 clicks for 4,000 impressions = 5% CTR. A high CTR means your title and description are attractive.',
      },
      {
        term: 'Average Position',
        def: 'Average position at which your site appears in Google. Position 1 = first result, position 10 = last of the first page. The lower this number, the better positioned you are. An improvement is therefore a decrease in the number.',
      },
      {
        term: 'Query',
        def: 'Word or phrase typed by the user into Google. Example: "restaurant paris 11e" is a query. The queries listed in this report are those that brought visitors to your site.',
      },
      {
        term: 'URL / Page',
        def: 'Address of a page on your site. Example: https://monsite.fr/contact. Each row of the "Top pages" table corresponds to a specific page on your site.',
      },
      {
        term: 'Comparison Period',
        def: 'This report automatically compares the chosen period with the previous period of the same duration. If you analyze 4 weeks, the comparison covers the 4 weeks before. This makes it possible to measure the real evolution without seasonal bias.',
      },
      {
        term: 'Variation',
        def: 'Indicates if a metric has increased (green, positive) or decreased (red, negative) compared to the previous period. Exception: for position, a negative variation (red) means you have moved back in Google.',
      },
      {
        term: 'SEO',
        def: 'Set of techniques that allow a site to appear at the top of Google results without paying. Unlike advertising (SEA), SEO generates free and sustainable traffic.',
      },
    ];

    terms.forEach((item) => {
      this._checkNewPage(18);

      // Terme en gras
      this._text(`• ${item.term}`, PAGE.MARGIN, this.y, { size: 9.5, bold: true, color: COLORS.BLACK });
      this.y += 5;

      // Définition en gris, avec retour à la ligne automatique
      const defLines = this.doc.splitTextToSize(item.def, PAGE.CONTENT_W - 6);
      defLines.forEach((line) => {
        this._checkNewPage(6);
        this._text(line, PAGE.MARGIN + 4, this.y, { size: 9, color: COLORS.DARK_GRAY });
        this.y += 5;
      });

      this.y += 3; // espace entre termes
    });
  }

  /**
   * Résumé exécutif avec les 4 KPIs + légende
   */
  _executiveSummary() {
    const { current, comparison } = this.data;

    this._sectionTitle('Executive summary');
    this._legendBox(LEGENDS.summary);

    const kpis = [
      { label: 'Total clicks', value: formatNumber(current.clicks), variation: comparison.clicks.variation, invert: false },
      { label: 'Impressions', value: formatNumber(current.impressions), variation: comparison.impressions.variation, invert: false },
      { label: 'Average CTR', value: formatCTR(current.ctr), variation: comparison.ctr.variation, invert: false },
      { label: 'Average position', value: formatPosition(current.position), variation: comparison.position.variation, invert: true },
    ];

    const cardW = (PAGE.CONTENT_W - 9) / 4;
    const cardH = 30;

    kpis.forEach((kpi, i) => {
      const x = PAGE.MARGIN + i * (cardW + 3);
      const y = this.y;

      this._rect(x, y, cardW, cardH, COLORS.LIGHT_GRAY);
      this._text(kpi.label, x + cardW / 2, y + 7, { size: 8, color: COLORS.DARK_GRAY, align: 'center' });
      this._text(kpi.value, x + cardW / 2, y + 16, { size: 14, bold: true, color: COLORS.BLACK, align: 'center' });

      const { text, cls } = formatVariation(kpi.variation, kpi.invert);
      const varColor = cls === 'positive' ? COLORS.POSITIVE : cls === 'negative' ? COLORS.NEGATIVE : COLORS.NEUTRAL;
      this._text(text, x + cardW / 2, y + 25, { size: 9, color: varColor, align: 'center' });
    });

    this.y += cardH + 10;
  }

  /**
   * Tableau de comparaison des périodes + légende
   */
  _comparisonSection() {
    const { comparison } = this.data;
    this._sectionTitle('Comparison of periods');
    this._legendBox(LEGENDS.comparison);

    const rows = [
      ['Total clicks',     formatNumber(comparison.clicks.current),      formatNumber(comparison.clicks.previous),      formatVariation(comparison.clicks.variation, false)],
      ['Impressions',      formatNumber(comparison.impressions.current),  formatNumber(comparison.impressions.previous),  formatVariation(comparison.impressions.variation, false)],
      ['Average CTR',        formatCTR(comparison.ctr.current),             formatCTR(comparison.ctr.previous),             formatVariation(comparison.ctr.variation, false)],
      ['Average position', formatPosition(comparison.position.current),   formatPosition(comparison.position.previous),   formatVariation(comparison.position.variation, true)],
    ];

    this.doc.autoTable({
      startY: this.y,
      head: [['Metric', 'Current period', 'Previous period', 'Evolution']],
      body: rows.map(row => [row[0], row[1], row[2], row[3].text]),
      styles: { fontSize: 10, cellPadding: 4 },
      headStyles: { fillColor: COLORS.BLACK, textColor: COLORS.WHITE, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: COLORS.LIGHT_GRAY },
      columnStyles: {
        0: { fontStyle: 'bold' },
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
      },
      didParseCell: (hookData) => {
        if (hookData.column.index === 3 && hookData.section === 'body') {
          const variation = rows[hookData.row.index][3];
          if (variation.cls === 'positive') hookData.cell.styles.textColor = COLORS.POSITIVE;
          else if (variation.cls === 'negative') hookData.cell.styles.textColor = COLORS.NEGATIVE;
        }
      },
      margin: { left: PAGE.MARGIN, right: PAGE.MARGIN },
    });

    this.y = this.doc.lastAutoTable.finalY + 10;
  }

  /**
   * Tableau des top requêtes + légende
   */
  _topQueriesSection() {
    this._sectionTitle('Top 20 queries');
    this._legendBox(LEGENDS.queries);
    this._dataTable(this.data.queries, ['Query', 'Clicks', 'Impressions', 'CTR', 'Position'], true);
  }

  /**
   * Tableau des top pages + légende
   */
  _topPagesSection() {
    this._sectionTitle('Top 20 pages');
    this._legendBox(LEGENDS.pages);
    this._dataTable(this.data.pages, ['Page', 'Clicks', 'Impressions', 'CTR', 'Position'], true);
  }

  /**
   * Tableau des pays + légende
   */
  _countriesSection() {
    this._sectionTitle('Geographic distribution');
    this._legendBox(LEGENDS.countries);
    const rows = this.data.countries.map(r => [
      r.key ? r.key.toUpperCase() : '—',
      formatNumber(r.clicks),
      formatNumber(r.impressions),
      formatCTR(r.ctr),
    ]);
    this._renderAutoTable(['Country', 'Clicks', 'Impressions', 'CTR'], rows);
  }

  /**
   * Tableau des appareils + légende
   */
  _devicesSection() {
    this._checkNewPage(60);
    this._sectionTitle('Distribution by device');
    this._legendBox(LEGENDS.devices);
    const deviceLabels = { DESKTOP: 'Desktop', MOBILE: 'Mobile', TABLET: 'Tablet' };
    const rows = this.data.devices.map(r => [
      deviceLabels[r.key] || r.key,
      formatNumber(r.clicks),
      formatNumber(r.impressions),
      formatCTR(r.ctr),
    ]);
    this._renderAutoTable(['Device', 'Clicks', 'Impressions', 'CTR'], rows);
  }

  /**
   * Section conclusion
   */
  _conclusionSection() {
    this._checkNewPage(60);
    this._sectionTitle('Conclusion');

    const conclusion = generateConclusion(this.data);
    const lines = this.doc.splitTextToSize(conclusion, PAGE.CONTENT_W - 10);
    const boxH = lines.length * 6 + 14;

    this._rect(PAGE.MARGIN, this.y, PAGE.CONTENT_W, boxH, COLORS.LIGHT_GRAY);
    this.doc.setFontSize(10);
    this.doc.setFont('helvetica', 'normal');
    this.doc.setTextColor(...COLORS.DARK_GRAY);
    this.doc.text(lines, PAGE.MARGIN + 5, this.y + 9);

    this.y += boxH + 10;
  }

  /**
   * Génère un tableau autoTable générique avec numérotation
   */
  _dataTable(data, headers, withIndex = false) {
    if (!data || data.length === 0) {
      this._text('No data available.', PAGE.MARGIN, this.y, { color: COLORS.DARK_GRAY });
      this.y += 10;
      return;
    }

    const rows = data.map((row, i) => {
      const base = withIndex ? [i + 1] : [];
      return [
        ...base,
        row.key || '—',
        formatNumber(row.clicks),
        formatNumber(row.impressions),
        formatCTR(row.ctr),
        formatPosition(row.position),
      ];
    });

    const head = withIndex ? ['#', ...headers] : headers;
    this._renderAutoTable(head, rows, withIndex);
  }

  _renderAutoTable(head, rows, withIndex = false) {
    this.doc.autoTable({
      startY: this.y,
      head: [head],
      body: rows,
      styles: { fontSize: 8.5, cellPadding: 3, overflow: 'ellipsize' },
      headStyles: { fillColor: COLORS.BLACK, textColor: COLORS.WHITE, fontStyle: 'bold', fontSize: 9 },
      alternateRowStyles: { fillColor: COLORS.LIGHT_GRAY },
      columnStyles: {
        ...(withIndex ? { 0: { halign: 'center', cellWidth: 8 } } : {}),
      },
      margin: { left: PAGE.MARGIN, right: PAGE.MARGIN },
    });

    this.y = this.doc.lastAutoTable.finalY + 10;
  }

  /**
   * Numéros de page sur chaque page (sauf couverture et glossaire)
   */
  _addPageNumbers() {
    const totalPages = this.doc.internal.getNumberOfPages();
    // Pages 1 (couverture) et 2 (glossaire) sans numéro
    for (let i = 3; i <= totalPages; i++) {
      this.doc.setPage(i);
      this._text(
        `Page ${i - 2} / ${totalPages - 2}`,
        PAGE.W - PAGE.MARGIN,
        PAGE.H - 10,
        { size: 8, color: COLORS.MEDIUM_GRAY, align: 'right' }
      );
      this._text(
        this.data.siteUrl.replace(/^(sc-domain:|https?:\/\/)/, ''),
        PAGE.MARGIN,
        PAGE.H - 10,
        { size: 8, color: COLORS.MEDIUM_GRAY }
      );
    }
  }
}

/**
 * Point d'entrée : génère et télécharge le rapport PDF
 * @param {Object} data - Données complètes du rapport
 */
const generatePDF = async (data) => {
  const generator = new PDFGenerator(data);
  await generator.generate();
};

export { generatePDF };