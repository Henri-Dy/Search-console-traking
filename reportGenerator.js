/**
 * reportGenerator.js
 * Generates the HTML rendering of the SEO report in the interface
 * Also handles automatic textual conclusion generation
 */

/**
 * Format a number with thousands separator
 * @param {number} n
 * @returns {string}
 */
const formatNumber = (n) => {
  if (n === null || n === undefined) return '—';
  return Math.round(n).toLocaleString('en-US');
};

/**
 * Format a CTR as a percentage (2 decimal places)
 * @param {number} ctr - Raw value (0.05 = 5%)
 * @returns {string}
 */
const formatCTR = (ctr) => {
  if (ctr === null || ctr === undefined) return '—';
  return (ctr * 100).toFixed(2) + '%';
};

/**
 * Format an average position (1 decimal place)
 * @param {number} pos
 * @returns {string}
 */
const formatPosition = (pos) => {
  if (!pos) return '—';
  return pos.toFixed(1);
};

/**
 * Format a percentage variation with sign and CSS class
 * @param {number} variation - Variation in %
 * @param {boolean} invertColors - If true, a negative variation is positive (e.g. position)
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
 * Generate the HTML for a variation cell
 * @param {number} variation
 * @param {boolean} invertColors
 * @returns {string}
 */
const variationCell = (variation, invertColors = false) => {
  const { text, cls } = formatVariation(variation, invertColors);
  return `<span class="variation ${cls}">${text}</span>`;
};

/**
 * Generate the HTML for a metrics table row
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
 * Generate a data table (queries, pages, countries, devices)
 * @param {Array} rows
 * @param {Array<{key, label, formatter}>} columns
 * @returns {string}
 */
const dataTable = (rows, columns) => {
  if (!rows || rows.length === 0) {
    return '<p class="no-data">No data available for this period.</p>';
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
 * Generate an automatic conclusion based on the data
 * @param {Object} data - Complete report data
 * @returns {string} Conclusion text
 */
const generateConclusion = (data) => {
  const { comparison, current, queries, pages } = data;
  const lines = [];

  // Clicks analysis
  const clicksVar = comparison.clicks.variation;
  if (clicksVar > 10) {
    lines.push(`Organic traffic is strongly up with +${clicksVar.toFixed(1)}% clicks compared to the previous period.`);
  } else if (clicksVar > 0) {
    lines.push(`Organic traffic is slightly up with +${clicksVar.toFixed(1)}% clicks.`);
  } else if (clicksVar < -10) {
    lines.push(`Organic traffic recorded a significant drop of ${clicksVar.toFixed(1)}% in clicks.`);
  } else if (clicksVar < 0) {
    lines.push(`Organic traffic is slightly down with ${clicksVar.toFixed(1)}% clicks.`);
  } else {
    lines.push(`Organic traffic is stable compared to the previous period.`);
  }

  // Impressions analysis
  const impVar = comparison.impressions.variation;
  if (Math.abs(impVar) > 5) {
    const direction = impVar > 0 ? 'increased' : 'decreased';
    lines.push(`Search result visibility has ${direction} by ${Math.abs(impVar).toFixed(1)}% in terms of impressions.`);
  }

  // CTR analysis
  const ctrVar = comparison.ctr.variation;
  if (ctrVar > 5) {
    lines.push(`The click-through rate (CTR) is improving (+${ctrVar.toFixed(1)}%), indicating that titles and meta descriptions are resonating better.`);
  } else if (ctrVar < -5) {
    lines.push(`The click-through rate (CTR) has declined (${ctrVar.toFixed(1)}%), suggesting a review of title and meta description tags.`);
  }

  // Position analysis
  const posVar = comparison.position.variation;
  if (posVar > 5) {
    lines.push(`The average position has improved by ${posVar.toFixed(1)}% (position ${current.position.toFixed(1)}), reflecting better SEO visibility.`);
  } else if (posVar < -5) {
    lines.push(`The average position has declined by ${Math.abs(posVar).toFixed(1)}% (position ${current.position.toFixed(1)}), requiring attention.`);
  }

  // Final recommendation
  if (queries && queries.length > 0) {
    lines.push(`The site generates traffic across ${queries.length} analyzed queries, with "${queries[0].key}" as the main traffic source (${formatNumber(queries[0].clicks)} clicks).`);
  }

  if (pages && pages.length > 0) {
    lines.push(`The top-performing page is ${pages[0].key} with ${formatNumber(pages[0].clicks)} clicks over the period.`);
  }

  return lines.join(' ');
};

/**
 * Renders the full report inside the provided DOM container
 * @param {HTMLElement} container - Target DOM element
 * @param {Object} data - Complete Search Console report data
 */
const ReportGenerator = {
  render: (container, data) => {
    const { siteUrl, period, previousPeriod, comparison, current, previous } = data;

    const formattedSite = siteUrl.replace(/^(sc-domain:|https?:\/\/)/, '');
    const formatDateDisplay = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric'
    });

    container.innerHTML = `
      <!-- ─── Report header ──────────────────────────────────────────── -->
      <div class="report-header">
        <div class="report-title-group">
          <p class="report-label">SEO Report</p>
          <h1 class="report-site">${formattedSite}</h1>
        </div>
        <div class="report-meta">
          <div class="report-meta-item">
            <span class="meta-label">Analysis period</span>
            <span class="meta-value">${formatDateDisplay(period.startDate)} → ${formatDateDisplay(period.endDate)}</span>
          </div>
          <div class="report-meta-item">
            <span class="meta-label">Previous period</span>
            <span class="meta-value">${formatDateDisplay(previousPeriod.startDate)} → ${formatDateDisplay(previousPeriod.endDate)}</span>
          </div>
          <div class="report-meta-item">
            <span class="meta-label">Generated on</span>
            <span class="meta-value">${new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'long', year: 'numeric' })}</span>
          </div>
        </div>
      </div>

      <!-- ─── Main KPIs ─────────────────────────────────────────────── -->
      <section class="section">
        <h2 class="section-title">Overview</h2>
        <div class="kpi-grid">
          ${ReportGenerator._kpiCard('Clicks', current.clicks, comparison.clicks.variation, formatNumber, false)}
          ${ReportGenerator._kpiCard('Impressions', current.impressions, comparison.impressions.variation, formatNumber, false)}
          ${ReportGenerator._kpiCard('Avg. CTR', current.ctr * 100, comparison.ctr.variation, (v) => v.toFixed(2) + '%', false)}
          ${ReportGenerator._kpiCard('Avg. Position', current.position, comparison.position.variation, (v) => v.toFixed(1), true)}
        </div>
      </section>

      <!-- ─── Detailed comparison ───────────────────────────────────── -->
      <section class="section">
        <h2 class="section-title">Period Comparison</h2>
        <div class="table-wrapper">
          <table class="data-table comparison-table">
            <thead>
              <tr>
                <th>Metric</th>
                <th>Current period</th>
                <th>Previous period</th>
                <th>Change</th>
              </tr>
            </thead>
            <tbody>
              ${metricsRow('Total clicks', comparison.clicks.current, comparison.clicks.previous, comparison.clicks.variation, formatNumber)}
              ${metricsRow('Total impressions', comparison.impressions.current, comparison.impressions.previous, comparison.impressions.variation, formatNumber)}
              ${metricsRow('Avg. CTR', comparison.ctr.current, comparison.ctr.previous, comparison.ctr.variation, formatCTR)}
              ${metricsRow('Avg. position', comparison.position.current, comparison.position.previous, comparison.position.variation, formatPosition, true)}
            </tbody>
          </table>
        </div>
      </section>

      <!-- ─── Top queries ───────────────────────────────────────────── -->
      <section class="section">
        <h2 class="section-title">Top 20 Queries</h2>
        ${dataTable(data.queries, [
          { key: 'key', label: 'Query', numeric: false },
          { key: 'clicks', label: 'Clicks', numeric: true, formatter: formatNumber },
          { key: 'impressions', label: 'Impressions', numeric: true, formatter: formatNumber },
          { key: 'ctr', label: 'CTR', numeric: true, formatter: formatCTR },
          { key: 'position', label: 'Position', numeric: true, formatter: formatPosition },
        ])}
      </section>

      <!-- ─── Top pages ─────────────────────────────────────────────── -->
      <section class="section">
        <h2 class="section-title">Top 20 Pages</h2>
        ${dataTable(data.pages, [
          { key: 'key', label: 'URL', numeric: false },
          { key: 'clicks', label: 'Clicks', numeric: true, formatter: formatNumber },
          { key: 'impressions', label: 'Impressions', numeric: true, formatter: formatNumber },
          { key: 'ctr', label: 'CTR', numeric: true, formatter: formatCTR },
          { key: 'position', label: 'Position', numeric: true, formatter: formatPosition },
        ])}
      </section>

      <!-- ─── Countries ─────────────────────────────────────────────── -->
      <section class="section">
        <h2 class="section-title">Geographic Breakdown</h2>
        ${dataTable(data.countries, [
          { key: 'key', label: 'Country', numeric: false, formatter: (v) => v ? v.toUpperCase() : '—' },
          { key: 'clicks', label: 'Clicks', numeric: true, formatter: formatNumber },
          { key: 'impressions', label: 'Impressions', numeric: true, formatter: formatNumber },
          { key: 'ctr', label: 'CTR', numeric: true, formatter: formatCTR },
        ])}
      </section>

      <!-- ─── Devices ───────────────────────────────────────────────── -->
      <section class="section">
        <h2 class="section-title">Device Breakdown</h2>
        ${dataTable(data.devices, [
          { key: 'key', label: 'Device', numeric: false, formatter: (v) => {
            const labels = { DESKTOP: 'Desktop', MOBILE: 'Mobile', TABLET: 'Tablet' };
            return labels[v] || v;
          }},
          { key: 'clicks', label: 'Clicks', numeric: true, formatter: formatNumber },
          { key: 'impressions', label: 'Impressions', numeric: true, formatter: formatNumber },
          { key: 'ctr', label: 'CTR', numeric: true, formatter: formatCTR },
        ])}
      </section>

      <!-- ─── Search appearances ────────────────────────────────────── -->
      ${data.searchAppearances && data.searchAppearances.length > 0 ? `
      <section class="section">
        <h2 class="section-title">Search Appearance</h2>
        ${dataTable(data.searchAppearances, [
          { key: 'key', label: 'Type', numeric: false },
          { key: 'clicks', label: 'Clicks', numeric: true, formatter: formatNumber },
          { key: 'impressions', label: 'Impressions', numeric: true, formatter: formatNumber },
          { key: 'ctr', label: 'CTR', numeric: true, formatter: formatCTR },
        ])}
      </section>` : ''}

      <!-- ─── Automatic conclusion ──────────────────────────────────── -->
      <section class="section">
        <h2 class="section-title">Conclusion</h2>
        <div class="conclusion-box">
          <p>${generateConclusion(data)}</p>
        </div>
      </section>
    `;
  },

  /**
   * Generate the HTML for a KPI card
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