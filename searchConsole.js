/**
 * searchConsole.js
 * Module de communication avec l'API Google Search Console
 * Récupère toutes les données SEO nécessaires au rapport
 */

import CONFIG from './config.js';

/**
 * Formate une date en string ISO pour l'API (YYYY-MM-DD)
 * @param {Date} date
 * @returns {string}
 */
const formatDate = (date) => {
  return date.toISOString().split('T')[0];
};

/**
 * Calcule la période précédente de même durée
 * @param {string} startDate - Date de début (YYYY-MM-DD)
 * @param {string} endDate - Date de fin (YYYY-MM-DD)
 * @returns {{ prevStart: string, prevEnd: string }}
 */
const getPreviousPeriod = (startDate, endDate) => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const durationMs = end.getTime() - start.getTime();
  const durationDays = Math.round(durationMs / (1000 * 60 * 60 * 24)) + 1;

  const prevEnd = new Date(start);
  prevEnd.setDate(prevEnd.getDate() - 1);

  const prevStart = new Date(prevEnd);
  prevStart.setDate(prevStart.getDate() - durationDays + 1);

  return {
    prevStart: formatDate(prevStart),
    prevEnd: formatDate(prevEnd),
  };
};

/**
 * Effectue une requête POST vers l'API Search Console (searchAnalytics)
 * @param {string} siteUrl - URL de la propriété Search Console
 * @param {Object} requestBody - Corps de la requête
 * @returns {Promise<Object>}
 */
const _searchAnalyticsQuery = async (siteUrl, requestBody) => {
  const response = await gapi.client.request({
    path: `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`,
    method: 'POST',
    body: requestBody,
  });
  return response.result;
};

/**
 * Récupère les métriques globales pour une période donnée
 * @param {string} siteUrl
 * @param {string} startDate
 * @param {string} endDate
 * @returns {Promise<{ clicks, impressions, ctr, position }>}
 */
const _getOverallMetrics = async (siteUrl, startDate, endDate) => {
  const result = await _searchAnalyticsQuery(siteUrl, {
    startDate,
    endDate,
    rowLimit: 1,
    searchType: CONFIG.API.SEARCH_TYPE,
  });

  // Si aucune donnée, retourner des zéros
  if (!result.rows || result.rows.length === 0) {
    return { clicks: 0, impressions: 0, ctr: 0, position: 0 };
  }

  const row = result.rows[0];
  return {
    clicks: row.clicks || 0,
    impressions: row.impressions || 0,
    ctr: row.ctr || 0,
    position: row.position || 0,
  };
};

/**
 * Récupère les données agrégées par une dimension spécifique
 * @param {string} siteUrl
 * @param {string} startDate
 * @param {string} endDate
 * @param {string} dimension - 'query', 'page', 'country', 'device', 'searchAppearance'
 * @param {number} rowLimit
 * @returns {Promise<Array>}
 */
const _getByDimension = async (siteUrl, startDate, endDate, dimension, rowLimit = 20) => {
  const result = await _searchAnalyticsQuery(siteUrl, {
    startDate,
    endDate,
    dimensions: [dimension],
    rowLimit,
    searchType: CONFIG.API.SEARCH_TYPE,
    orderBy: [{ fieldName: 'clicks', sortOrder: 'DESCENDING' }],
  });

  return result.rows || [];
};

// ─── API publique ────────────────────────────────────────────────────────────

const SearchConsole = {
  /**
   * Récupère la liste des sites Search Console accessibles
   * @returns {Promise<Array<{ siteUrl, permissionLevel }>>}
   */
  getSites: async () => {
    const response = await gapi.client.request({
      path: 'https://www.googleapis.com/webmasters/v3/sites',
      method: 'GET',
    });

    const sites = response.result.siteEntry || [];
    console.log(`[SearchConsole] ${sites.length} site(s) trouvé(s)`);
    return sites;
  },

  /**
   * Récupère l'ensemble des données SEO pour une période
   * Effectue toutes les requêtes en parallèle pour optimiser les performances
   *
   * @param {string} siteUrl - URL de la propriété
   * @param {string} startDate - Date début (YYYY-MM-DD)
   * @param {string} endDate - Date fin (YYYY-MM-DD)
   * @returns {Promise<Object>} Objet complet avec toutes les métriques
   */
  fetchAllData: async (siteUrl, startDate, endDate) => {
    console.log(`[SearchConsole] Récupération des données pour ${siteUrl} du ${startDate} au ${endDate}`);

    // Calculer la période précédente
    const { prevStart, prevEnd } = getPreviousPeriod(startDate, endDate);
    console.log(`[SearchConsole] Période précédente: ${prevStart} → ${prevEnd}`);

    // Lancer toutes les requêtes en parallèle
    const [
      currentMetrics,
      previousMetrics,
      queries,
      pages,
      countries,
      devices,
      searchAppearances,
    ] = await Promise.all([
      // Métriques globales période actuelle
      _getOverallMetrics(siteUrl, startDate, endDate),
      // Métriques globales période précédente
      _getOverallMetrics(siteUrl, prevStart, prevEnd),
      // Top requêtes
      _getByDimension(siteUrl, startDate, endDate, CONFIG.API.DIMENSIONS.QUERY, 20),
      // Top pages
      _getByDimension(siteUrl, startDate, endDate, CONFIG.API.DIMENSIONS.PAGE, 20),
      // Répartition par pays
      _getByDimension(siteUrl, startDate, endDate, CONFIG.API.DIMENSIONS.COUNTRY, 20),
      // Répartition par appareil
      _getByDimension(siteUrl, startDate, endDate, CONFIG.API.DIMENSIONS.DEVICE, 10),
      // Apparence dans les résultats (peut ne pas être disponible)
      _getByDimension(siteUrl, startDate, endDate, CONFIG.API.DIMENSIONS.SEARCH_APPEARANCE, 10)
        .catch(() => []), // Ne pas bloquer si non disponible
    ]);

    // Calculer les variations entre les deux périodes
    const comparison = SearchConsole.calculateVariations(currentMetrics, previousMetrics);

    return {
      siteUrl,
      period: { startDate, endDate },
      previousPeriod: { startDate: prevStart, endDate: prevEnd },
      current: currentMetrics,
      previous: previousMetrics,
      comparison,
      queries: SearchConsole.formatRows(queries),
      pages: SearchConsole.formatRows(pages),
      countries: SearchConsole.formatRows(countries),
      devices: SearchConsole.formatRows(devices),
      searchAppearances: SearchConsole.formatRows(searchAppearances),
      generatedAt: new Date().toISOString(),
    };
  },

  /**
   * Calcule les variations en pourcentage entre deux périodes
   * @param {Object} current - Métriques actuelles
   * @param {Object} previous - Métriques précédentes
   * @returns {Object} Variations calculées
   */
  calculateVariations: (current, previous) => {
    const calcVariation = (curr, prev) => {
      if (prev === 0) return curr > 0 ? 100 : 0;
      return ((curr - prev) / prev) * 100;
    };

    return {
      clicks: {
        current: current.clicks,
        previous: previous.clicks,
        variation: calcVariation(current.clicks, previous.clicks),
      },
      impressions: {
        current: current.impressions,
        previous: previous.impressions,
        variation: calcVariation(current.impressions, previous.impressions),
      },
      ctr: {
        current: current.ctr,
        previous: previous.ctr,
        variation: calcVariation(current.ctr, previous.ctr),
      },
      position: {
        current: current.position,
        previous: previous.position,
        // Pour la position, une baisse est positive (on remonte)
        variation: calcVariation(previous.position, current.position),
      },
    };
  },

  /**
   * Normalise les lignes retournées par l'API
   * @param {Array} rows - Lignes brutes de l'API
   * @returns {Array} Lignes normalisées
   */
  formatRows: (rows) => {
    return rows.map((row) => ({
      key: row.keys ? row.keys[0] : 'N/A',
      clicks: row.clicks || 0,
      impressions: row.impressions || 0,
      ctr: row.ctr || 0,
      position: row.position || 0,
    }));
  },
};

export { SearchConsole, getPreviousPeriod, formatDate };
