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

  // Charger jsPDF
  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });

  // Charger jsPDF-AutoTable (tableaux dans le PDF)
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
  BLACK: [0, 0, 0],
  WHITE: [255, 255, 255],
  LIGHT_GRAY: [245, 245, 245],
  MEDIUM_GRAY: [180, 180, 180],
  DARK_GRAY: [80, 80, 80],
  POSITIVE: [34, 139, 34],    // Vert foncé
  NEGATIVE: [180, 30, 30],    // Rouge foncé
  NEUTRAL: [100, 100, 100],
  ACCENT: [20, 20, 20],       // Presque noir
};

const PAGE = {
  W: 210,
  H: 297,
  MARGIN: 20,
  CONTENT_W: 170, // 210 - 2*20
};

/**
 * Classe principale pour la génération du PDF
 */
class PDFGenerator {
  constructor(data) {
    this.data = data;
    this.doc = null;
    this.y = 0; // Curseur vertical courant
  }

  /**
   * Génère et télécharge le rapport PDF
   */
  async generate() {
    const jsPDF = await _loadJsPDF();
    this.doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    this.y = PAGE.MARGIN;

    // Générer chaque section
    this._coverPage();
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

    // Numéroter les pages
    this._addPageNumbers();

    // Télécharger le fichier
    const siteName = this.data.siteUrl.replace(/^(sc-domain:|https?:\/\/)/, '').replace(/\//g, '_');
    const dateStr = new Date().toISOString().split('T')[0];
    this.doc.save(`rapport-seo_${siteName}_${dateStr}.pdf`);
  }

  // ─── Utilitaires de dessin ──────────────────────────────────────────────────

  /**
   * Ajoute une nouvelle page et remet le curseur en haut
   */
  _addPage() {
    this.doc.addPage();
    this.y = PAGE.MARGIN;
  }

  /**
   * Vérifie si on a besoin d'une nouvelle page
   * @param {number} neededHeight - Hauteur nécessaire en mm
   */
  _checkNewPage(neededHeight = 20) {
    if (this.y + neededHeight > PAGE.H - PAGE.MARGIN) {
      this._addPage();
    }
  }

  /**
   * Écrit du texte avec une police et couleur données
   */
  _text(text, x, y, options = {}) {
    const { size = 10, bold = false, color = COLORS.BLACK, align = 'left' } = options;
    this.doc.setFontSize(size);
    this.doc.setFont('helvetica', bold ? 'bold' : 'normal');
    this.doc.setTextColor(...color);
    this.doc.text(String(text), x, y, { align });
  }

  /**
   * Dessine une ligne horizontale
   */
  _hLine(y, color = COLORS.MEDIUM_GRAY) {
    this.doc.setDrawColor(...color);
    this.doc.setLineWidth(0.3);
    this.doc.line(PAGE.MARGIN, y, PAGE.W - PAGE.MARGIN, y);
  }

  /**
   * Dessine un rectangle de fond
   */
  _rect(x, y, w, h, color) {
    this.doc.setFillColor(...color);
    this.doc.rect(x, y, w, h, 'F');
  }

  /**
   * Ajoute un titre de section
   */
  _sectionTitle(title) {
    this._checkNewPage(15);
    this.y += 5;
    this._text(title, PAGE.MARGIN, this.y, { size: 13, bold: true, color: COLORS.BLACK });
    this.y += 3;
    this._hLine(this.y, COLORS.BLACK);
    this.y += 7;
  }

  // ─── Sections du PDF ────────────────────────────────────────────────────────

  /**
   * Page de couverture
   */
  _coverPage() {
    const { siteUrl, period, previousPeriod } = this.data;
    const siteName = siteUrl.replace(/^(sc-domain:|https?:\/\/)/, '');
    const formatDate = (d) => new Date(d + 'T00:00:00').toLocaleDateString('fr-FR');

    // Fond noir total
    this._rect(0, 0, PAGE.W, PAGE.H, COLORS.BLACK);

    // Bande blanche centrale
    this._rect(PAGE.MARGIN, 90, PAGE.CONTENT_W, 90, COLORS.WHITE);

    // Label "RAPPORT SEO"
    this._text('RAPPORT SEO', PAGE.W / 2, 75, {
      size: 10,
      color: COLORS.MEDIUM_GRAY,
      align: 'center',
    });

    // Nom du site
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(22);
    this.doc.setTextColor(0, 0, 0);
    const lines = this.doc.splitTextToSize(siteName, PAGE.CONTENT_W - 20);
    this.doc.text(lines, PAGE.W / 2, 115, { align: 'center' });

    // Période analysée
    this._text(
      `${formatDate(period.startDate)} — ${formatDate(period.endDate)}`,
      PAGE.W / 2, 140,
      { size: 11, color: COLORS.DARK_GRAY, align: 'center' }
    );

    // Comparé à
    this._text(
      `Comparé au ${formatDate(previousPeriod.startDate)} — ${formatDate(previousPeriod.endDate)}`,
      PAGE.W / 2, 150,
      { size: 9, color: COLORS.NEUTRAL, align: 'center' }
    );

    // Date de génération en bas
    this._text(
      `Généré le ${new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}`,
      PAGE.W / 2, PAGE.H - 20,
      { size: 9, color: COLORS.MEDIUM_GRAY, align: 'center' }
    );
  }

  /**
   * Résumé exécutif avec les 4 KPIs
   */
  _executiveSummary() {
    const { current, comparison } = this.data;

    this._sectionTitle('Résumé exécutif');

    const kpis = [
      { label: 'Clics totaux', value: formatNumber(current.clicks), variation: comparison.clicks.variation, invert: false },
      { label: 'Impressions', value: formatNumber(current.impressions), variation: comparison.impressions.variation, invert: false },
      { label: 'CTR moyen', value: formatCTR(current.ctr), variation: comparison.ctr.variation, invert: false },
      { label: 'Position moy.', value: formatPosition(current.position), variation: comparison.position.variation, invert: true },
    ];

    const cardW = (PAGE.CONTENT_W - 9) / 4; // 4 cartes avec 3px d'espace
    const cardH = 30;

    kpis.forEach((kpi, i) => {
      const x = PAGE.MARGIN + i * (cardW + 3);
      const y = this.y;

      // Fond gris clair
      this._rect(x, y, cardW, cardH, COLORS.LIGHT_GRAY);

      // Label
      this._text(kpi.label, x + cardW / 2, y + 7, { size: 8, color: COLORS.DARK_GRAY, align: 'center' });

      // Valeur principale
      this._text(kpi.value, x + cardW / 2, y + 16, { size: 14, bold: true, color: COLORS.BLACK, align: 'center' });

      // Variation
      const { text, cls } = formatVariation(kpi.variation, kpi.invert);
      const varColor = cls === 'positive' ? COLORS.POSITIVE : cls === 'negative' ? COLORS.NEGATIVE : COLORS.NEUTRAL;
      this._text(text, x + cardW / 2, y + 25, { size: 9, color: varColor, align: 'center' });
    });

    this.y += cardH + 10;
  }

  /**
   * Tableau de comparaison des périodes
   */
  _comparisonSection() {
    const { comparison } = this.data;
    this._sectionTitle('Comparaison des périodes');

    const rows = [
      ['Clics totaux', formatNumber(comparison.clicks.current), formatNumber(comparison.clicks.previous), formatVariation(comparison.clicks.variation, false)],
      ['Impressions', formatNumber(comparison.impressions.current), formatNumber(comparison.impressions.previous), formatVariation(comparison.impressions.variation, false)],
      ['CTR moyen', formatCTR(comparison.ctr.current), formatCTR(comparison.ctr.previous), formatVariation(comparison.ctr.variation, false)],
      ['Position moyenne', formatPosition(comparison.position.current), formatPosition(comparison.position.previous), formatVariation(comparison.position.variation, true)],
    ];

    this.doc.autoTable({
      startY: this.y,
      head: [['Métrique', 'Période actuelle', 'Période précédente', 'Évolution']],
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
        // Coloriser la colonne variation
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
   * Tableau des top requêtes
   */
  _topQueriesSection() {
    this._sectionTitle('Top 20 requêtes');
    this._dataTable(this.data.queries, ['Requête', 'Clics', 'Impressions', 'CTR', 'Position'], true);
  }

  /**
   * Tableau des top pages
   */
  _topPagesSection() {
    this._sectionTitle('Top 20 pages');
    this._dataTable(this.data.pages, ['URL', 'Clics', 'Impressions', 'CTR', 'Position'], true);
  }

  /**
   * Tableau des pays
   */
  _countriesSection() {
    this._sectionTitle('Répartition géographique');
    const rows = this.data.countries.map(r => [
      r.key ? r.key.toUpperCase() : '—',
      formatNumber(r.clicks),
      formatNumber(r.impressions),
      formatCTR(r.ctr),
    ]);
    this._renderAutoTable(['Pays', 'Clics', 'Impressions', 'CTR'], rows);
  }

  /**
   * Tableau des appareils
   */
  _devicesSection() {
    this._checkNewPage(60);
    this._sectionTitle('Répartition par appareil');
    const deviceLabels = { DESKTOP: 'Desktop', MOBILE: 'Mobile', TABLET: 'Tablette' };
    const rows = this.data.devices.map(r => [
      deviceLabels[r.key] || r.key,
      formatNumber(r.clicks),
      formatNumber(r.impressions),
      formatCTR(r.ctr),
    ]);
    this._renderAutoTable(['Appareil', 'Clics', 'Impressions', 'CTR'], rows);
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
   * @param {Array} data - Tableau de lignes
   * @param {Array} headers - En-têtes
   * @param {boolean} withIndex - Ajouter une colonne de rang
   */
  _dataTable(data, headers, withIndex = false) {
    if (!data || data.length === 0) {
      this._text('Aucune donnée disponible.', PAGE.MARGIN, this.y, { color: COLORS.DARK_GRAY });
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

  /**
   * Rendu d'un tableau via autoTable
   */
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
   * Ajoute les numéros de page sur chaque page (sauf couverture)
   */
  _addPageNumbers() {
    const totalPages = this.doc.internal.getNumberOfPages();
    for (let i = 2; i <= totalPages; i++) {
      this.doc.setPage(i);
      this._text(
        `Page ${i - 1} / ${totalPages - 1}`,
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
