/**
 * reportGenerator.js
 * Génère le rendu HTML du rapport SEO dans l'interface
 * Gère également la génération automatique de la conclusion textuelle
 */

/**
 * Formate un nombre avec séparateur de milliers
 * @param {number} n
 * @returns {string}
 */
const formatNumber = (n) => {
  if (n === null || n === undefined) return '—';
  return Math.round(n).toLocaleString('fr-FR');
};

/**
 * Formate un CTR en pourcentage (2 décimales)
 * @param {number} ctr - Valeur brute (0.05 = 5%)
 * @returns {string}
 */
const formatCTR = (ctr) => {
  if (ctr === null || ctr === undefined) return '—';
  return (ctr * 100).toFixed(2) + '%';
};

/**
 * Formate une position moyenne (1 décimale)
 * @param {number} pos
 * @returns {string}
 */
const formatPosition = (pos) => {
  if (!pos) return '—';
  return pos.toFixed(1);
};

/**
 * Formate une variation en pourcentage avec signe et classe CSS
 * @param {number} variation - Variation en %
 * @param {boolean} invertColors - Si true, une variation négative est positive (ex: position)
 * @returns {{ text: string, cls: string }}
 */
const formatVariation = (variation, invertColors = false) => {
  if (variation === null || variation === undefined) return { text: '—', cls: '' };

  const rounded = parseFloat(variation.toFixed(1));
  const sign = rounded > 0 ? '+' : '';
  const text = `${sign}${rounded}%`;

  let isPositive = rounded > 0;
  if (invertColors) isPositive = !isPositive;

  if (rounded === 0) return { text: '0%', cls: 'neutral' };
  return { text, cls: isPositive ? 'positive' : 'negative' };
};

/**
 * Génère le code HTML d'une cellule de variation
 * @param {number} variation
 * @param {boolean} invertColors
 * @returns {string}
 */
const variationCell = (variation, invertColors = false) => {
  const { text, cls } = formatVariation(variation, invertColors);
  return `<span class="variation ${cls}">${text}</span>`;
};

/**
 * Génère le HTML d'une ligne de tableau de métriques
 * @param {string} label
 * @param {*} current
 * @param {*} previous
 * @param {number} variation
 * @param {Function} formatter
 * @param {boolean} invertColors
 * @returns {string}
 */
const metricsRow = (label, current, previous, variation, formatter, invertColors = false) => {
  return `
    <tr>
      <td>${label}</td>
      <td class="num">${formatter(current)}</td>
      <td class="num">${formatter(previous)}</td>
      <td class="num">${variationCell(variation, invertColors)}</td>
    </tr>`;
};

/**
 * Génère un tableau de données (requêtes, pages, pays, appareils)
 * @param {Array} rows
 * @param {Array<{key, label, formatter}>} columns
 * @returns {string}
 */
const dataTable = (rows, columns) => {
  if (!rows || rows.length === 0) {
    return '<p class="no-data">Aucune donnée disponible pour cette période.</p>';
  }

  const headers = columns.map(c => `<th>${c.label}</th>`).join('');
  const bodyRows = rows.map((row, i) => {
    const cells = columns.map(c => {
      const val = row[c.key];
      const formatted = c.formatter ? c.formatter(val) : val;
      const cls = c.numeric ? 'num' : '';
      return `<td class="${cls}">${formatted}</td>`;
    }).join('');
    return `<tr><td class="num rank">${i + 1}</td>${cells}</tr>`;
  }).join('');

  return `
    <div class="table-wrapper">
      <table class="data-table">
        <thead><tr><th>#</th>${headers}</tr></thead>
        <tbody>${bodyRows}</tbody>
      </table>
    </div>`;
};

/**
 * Génère la conclusion automatique basée sur les données
 * @param {Object} data - Données complètes du rapport
 * @returns {string} Texte de conclusion
 */
const generateConclusion = (data) => {
  const { comparison, current, queries, pages } = data;
  const lines = [];

  // Analyse des clics
  const clicksVar = comparison.clicks.variation;
  if (clicksVar > 10) {
    lines.push(`Le trafic organique est en forte hausse avec +${clicksVar.toFixed(1)}% de clics par rapport à la période précédente.`);
  } else if (clicksVar > 0) {
    lines.push(`Le trafic organique progresse légèrement avec +${clicksVar.toFixed(1)}% de clics.`);
  } else if (clicksVar < -10) {
    lines.push(`Le trafic organique enregistre une baisse significative de ${clicksVar.toFixed(1)}% de clics.`);
  } else if (clicksVar < 0) {
    lines.push(`Le trafic organique est en légère baisse avec ${clicksVar.toFixed(1)}% de clics.`);
  } else {
    lines.push(`Le trafic organique est stable par rapport à la période précédente.`);
  }

  // Analyse des impressions
  const impVar = comparison.impressions.variation;
  if (Math.abs(impVar) > 5) {
    const sens = impVar > 0 ? 'augmenté' : 'diminué';
    lines.push(`La visibilité dans les résultats de recherche a ${sens} de ${Math.abs(impVar).toFixed(1)}% en termes d'impressions.`);
  }

  // Analyse du CTR
  const ctrVar = comparison.ctr.variation;
  if (ctrVar > 5) {
    lines.push(`Le taux de clic (CTR) s'améliore (+${ctrVar.toFixed(1)}%), indiquant que les titres et méta-descriptions sont mieux perçus.`);
  } else if (ctrVar < -5) {
    lines.push(`Le taux de clic (CTR) a baissé (${ctrVar.toFixed(1)}%), ce qui suggère d'optimiser les balises title et méta-descriptions.`);
  }

  // Analyse de la position
  const posVar = comparison.position.variation;
  if (posVar > 5) {
    lines.push(`Le positionnement moyen s'est amélioré de ${posVar.toFixed(1)}% (position ${current.position.toFixed(1)}), reflétant une meilleure visibilité SEO.`);
  } else if (posVar < -5) {
    lines.push(`Le positionnement moyen a reculé de ${Math.abs(posVar).toFixed(1)}% (position ${current.position.toFixed(1)}), nécessitant une attention particulière.`);
  }

  // Recommandation finale
  if (queries && queries.length > 0) {
    lines.push(`Le site génère du trafic sur ${queries.length} requêtes analysées, avec "${queries[0].key}" comme principale source de clics (${formatNumber(queries[0].clicks)} clics).`);
  }

  if (pages && pages.length > 0) {
    lines.push(`La page la plus performante est ${pages[0].key} avec ${formatNumber(pages[0].clicks)} clics sur la période.`);
  }

  return lines.join(' ');
};

/**
 * Rend l'intégralité du rapport dans le conteneur DOM fourni
 * @param {HTMLElement} container - Élément DOM cible
 * @param {Object} data - Données complètes du rapport Search Console
 */
const ReportGenerator = {
  render: (container, data) => {
    const { siteUrl, period, previousPeriod, comparison, current, previous } = data;

    const formattedSite = siteUrl.replace(/^(sc-domain:|https?:\/\/)/, '');
    const formatDateDisplay = (d) => new Date(d + 'T00:00:00').toLocaleDateString('fr-FR');

    container.innerHTML = `
      <!-- ─── En-tête du rapport ──────────────────────────────────────── -->
      <div class="report-header">
        <div class="report-title-group">
          <p class="report-label">Rapport SEO</p>
          <h1 class="report-site">${formattedSite}</h1>
        </div>
        <div class="report-meta">
          <div class="report-meta-item">
            <span class="meta-label">Période analysée</span>
            <span class="meta-value">${formatDateDisplay(period.startDate)} → ${formatDateDisplay(period.endDate)}</span>
          </div>
          <div class="report-meta-item">
            <span class="meta-label">Période précédente</span>
            <span class="meta-value">${formatDateDisplay(previousPeriod.startDate)} → ${formatDateDisplay(previousPeriod.endDate)}</span>
          </div>
          <div class="report-meta-item">
            <span class="meta-label">Généré le</span>
            <span class="meta-value">${new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}</span>
          </div>
        </div>
      </div>

      <!-- ─── KPIs principaux ───────────────────────────────────────────── -->
      <section class="section">
        <h2 class="section-title">Vue d'ensemble</h2>
        <div class="kpi-grid">
          ${ReportGenerator._kpiCard('Clics', current.clicks, comparison.clicks.variation, formatNumber, false)}
          ${ReportGenerator._kpiCard('Impressions', current.impressions, comparison.impressions.variation, formatNumber, false)}
          ${ReportGenerator._kpiCard('CTR moyen', current.ctr * 100, comparison.ctr.variation, (v) => v.toFixed(2) + '%', false)}
          ${ReportGenerator._kpiCard('Position moy.', current.position, comparison.position.variation, (v) => v.toFixed(1), true)}
        </div>
      </section>

      <!-- ─── Comparaison détaillée ────────────────────────────────────── -->
      <section class="section">
        <h2 class="section-title">Comparaison des périodes</h2>
        <div class="table-wrapper">
          <table class="data-table comparison-table">
            <thead>
              <tr>
                <th>Métrique</th>
                <th>Période actuelle</th>
                <th>Période précédente</th>
                <th>Évolution</th>
              </tr>
            </thead>
            <tbody>
              ${metricsRow('Clics totaux', comparison.clicks.current, comparison.clicks.previous, comparison.clicks.variation, formatNumber)}
              ${metricsRow('Impressions totales', comparison.impressions.current, comparison.impressions.previous, comparison.impressions.variation, formatNumber)}
              ${metricsRow('CTR moyen', comparison.ctr.current, comparison.ctr.previous, comparison.ctr.variation, formatCTR)}
              ${metricsRow('Position moyenne', comparison.position.current, comparison.position.previous, comparison.position.variation, formatPosition, true)}
            </tbody>
          </table>
        </div>
      </section>

      <!-- ─── Top requêtes ─────────────────────────────────────────────── -->
      <section class="section">
        <h2 class="section-title">Top 20 requêtes</h2>
        ${dataTable(data.queries, [
          { key: 'key', label: 'Requête', numeric: false },
          { key: 'clicks', label: 'Clics', numeric: true, formatter: formatNumber },
          { key: 'impressions', label: 'Impressions', numeric: true, formatter: formatNumber },
          { key: 'ctr', label: 'CTR', numeric: true, formatter: formatCTR },
          { key: 'position', label: 'Position', numeric: true, formatter: formatPosition },
        ])}
      </section>

      <!-- ─── Top pages ────────────────────────────────────────────────── -->
      <section class="section">
        <h2 class="section-title">Top 20 pages</h2>
        ${dataTable(data.pages, [
          { key: 'key', label: 'URL', numeric: false },
          { key: 'clicks', label: 'Clics', numeric: true, formatter: formatNumber },
          { key: 'impressions', label: 'Impressions', numeric: true, formatter: formatNumber },
          { key: 'ctr', label: 'CTR', numeric: true, formatter: formatCTR },
          { key: 'position', label: 'Position', numeric: true, formatter: formatPosition },
        ])}
      </section>

      <!-- ─── Pays ──────────────────────────────────────────────────────── -->
      <section class="section">
        <h2 class="section-title">Répartition géographique</h2>
        ${dataTable(data.countries, [
          { key: 'key', label: 'Pays', numeric: false, formatter: (v) => v ? v.toUpperCase() : '—' },
          { key: 'clicks', label: 'Clics', numeric: true, formatter: formatNumber },
          { key: 'impressions', label: 'Impressions', numeric: true, formatter: formatNumber },
          { key: 'ctr', label: 'CTR', numeric: true, formatter: formatCTR },
        ])}
      </section>

      <!-- ─── Appareils ─────────────────────────────────────────────────── -->
      <section class="section">
        <h2 class="section-title">Répartition par appareil</h2>
        ${dataTable(data.devices, [
          { key: 'key', label: 'Appareil', numeric: false, formatter: (v) => {
            const labels = { DESKTOP: 'Desktop', MOBILE: 'Mobile', TABLET: 'Tablette' };
            return labels[v] || v;
          }},
          { key: 'clicks', label: 'Clics', numeric: true, formatter: formatNumber },
          { key: 'impressions', label: 'Impressions', numeric: true, formatter: formatNumber },
          { key: 'ctr', label: 'CTR', numeric: true, formatter: formatCTR },
        ])}
      </section>

      <!-- ─── Apparences dans les résultats ──────────────────────────────── -->
      ${data.searchAppearances && data.searchAppearances.length > 0 ? `
      <section class="section">
        <h2 class="section-title">Apparence dans les résultats</h2>
        ${dataTable(data.searchAppearances, [
          { key: 'key', label: 'Type', numeric: false },
          { key: 'clicks', label: 'Clics', numeric: true, formatter: formatNumber },
          { key: 'impressions', label: 'Impressions', numeric: true, formatter: formatNumber },
          { key: 'ctr', label: 'CTR', numeric: true, formatter: formatCTR },
        ])}
      </section>` : ''}

      <!-- ─── Conclusion automatique ────────────────────────────────────── -->
      <section class="section">
        <h2 class="section-title">Conclusion</h2>
        <div class="conclusion-box">
          <p>${generateConclusion(data)}</p>
        </div>
      </section>
    `;
  },

  /**
   * Génère le HTML d'une carte KPI
   * @private
   */
  _kpiCard: (label, value, variation, formatter, invertColors) => {
    const { text: varText, cls: varCls } = formatVariation(variation, invertColors);
    return `
      <div class="kpi-card">
        <span class="kpi-label">${label}</span>
        <span class="kpi-value">${formatter(value)}</span>
        <span class="kpi-variation ${varCls}">${varText}</span>
      </div>`;
  },
};

export { ReportGenerator, formatNumber, formatCTR, formatPosition, formatVariation, generateConclusion };
