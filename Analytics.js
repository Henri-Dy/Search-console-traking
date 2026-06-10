/**
 * analytics.js
 * Module de communication avec l'API Google Analytics 4 (Data API)
 * Récupère sessions, utilisateurs, pages vues, sources, comportement, conversions, pays
 */

import CONFIG from './config.js';

/**
 * Effectue une requête POST vers l'API GA4 Data
 * @param {string} propertyId - ID de la propriété GA4 (format: "123456789")
 * @param {Object} requestBody - Corps de la requête GA4
 * @returns {Promise<Object>}
 */
const _ga4Query = async (propertyId, requestBody) => {
  const token = gapi.client.getToken();
  if (!token) throw new Error('Token OAuth manquant');

  const response = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    }
  );

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message || `Erreur API GA4: ${response.status}`);
  }

  return response.json();
};

/**
 * Convertit les lignes GA4 en tableau d'objets clé/valeur
 * @param {Object} result - Réponse brute GA4
 * @returns {Array<Object>}
 */
const _parseRows = (result) => {
  if (!result.rows || result.rows.length === 0) return [];
  const dims = (result.dimensionHeaders || []).map(h => h.name);
  const mets = (result.metricHeaders || []).map(h => h.name);

  return result.rows.map(row => {
    const obj = {};
    (row.dimensionValues || []).forEach((v, i) => { obj[dims[i]] = v.value; });
    (row.metricValues || []).forEach((v, i) => { obj[mets[i]] = parseFloat(v.value) || 0; });
    return obj;
  });
};

/**
 * Récupère la liste des propriétés GA4 accessibles
 * Utilise l'API Admin GA4
 * @returns {Promise<Array<{ propertyId, displayName, websiteUrl }>>}
 */
const getGA4Properties = async () => {
  const token = gapi.client.getToken();
  if (!token) throw new Error('Token OAuth manquant');

  const response = await fetch(
    'https://analyticsadmin.googleapis.com/v1beta/accountSummaries',
    {
      headers: { 'Authorization': `Bearer ${token.access_token}` },
    }
  );

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message || `Erreur Admin GA4: ${response.status}`);
  }

  const data = await response.json();
  const properties = [];

  (data.accountSummaries || []).forEach(account => {
    (account.propertySummaries || []).forEach(prop => {
      properties.push({
        // L'ID seul, sans le préfixe "properties/"
        propertyId: prop.property.replace('properties/', ''),
        displayName: prop.displayName,
        websiteUrl: prop.websiteUri || '',
      });
    });
  });

  return properties;
};

// ─── API publique ────────────────────────────────────────────────────────────

const Analytics = {

  /**
   * Récupère l'ensemble des données GA4 pour une période
   * @param {string} propertyId - ID numérique de la propriété GA4
   * @param {string} startDate - YYYY-MM-DD
   * @param {string} endDate   - YYYY-MM-DD
   * @param {string} prevStart - YYYY-MM-DD (période précédente)
   * @param {string} prevEnd   - YYYY-MM-DD
   * @returns {Promise<Object>}
   */
  fetchAllData: async (propertyId, startDate, endDate, prevStart, prevEnd) => {
    console.log(`[Analytics] Récupération GA4 propertyId=${propertyId} du ${startDate} au ${endDate}`);

    const dateRanges = [
      { startDate, endDate },
      { startDate: prevStart, endDate: prevEnd },
    ];

    // ── Toutes les requêtes en parallèle ──
    const [
      overviewResult,
      pagesResult,
      sourcesResult,
      behaviorResult,
      conversionsResult,
      countriesResult,
      devicesResult,
    ] = await Promise.all([

      // 1. Vue d'ensemble : sessions, utilisateurs, pages vues
      _ga4Query(propertyId, {
        dateRanges,
        metrics: [
          { name: 'sessions' },
          { name: 'totalUsers' },
          { name: 'screenPageViews' },
          { name: 'bounceRate' },
          { name: 'averageSessionDuration' },
        ],
      }),

      // 2. Top pages
      _ga4Query(propertyId, {
        dateRanges: [{ startDate, endDate }],
        dimensions: [{ name: 'pagePath' }],
        metrics: [
          { name: 'screenPageViews' },
          { name: 'totalUsers' },
          { name: 'averageSessionDuration' },
          { name: 'bounceRate' },
        ],
        limit: 20,
        orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
      }),

      // 3. Sources de trafic
      _ga4Query(propertyId, {
        dateRanges: [{ startDate, endDate }],
        dimensions: [{ name: 'sessionDefaultChannelGroup' }],
        metrics: [
          { name: 'sessions' },
          { name: 'totalUsers' },
          { name: 'bounceRate' },
        ],
        limit: 10,
        orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
      }),

      // 4. Comportement : taux de rebond + durée par page (top 10)
      _ga4Query(propertyId, {
        dateRanges: [{ startDate, endDate }],
        dimensions: [{ name: 'pagePath' }],
        metrics: [
          { name: 'bounceRate' },
          { name: 'averageSessionDuration' },
          { name: 'screenPageViews' },
        ],
        limit: 10,
        orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
      }),

      // 5. Conversions (événements clés)
      _ga4Query(propertyId, {
        dateRanges: [{ startDate, endDate }],
        dimensions: [{ name: 'eventName' }],
        metrics: [{ name: 'eventCount' }, { name: 'totalUsers' }],
        dimensionFilter: {
          filter: {
            fieldName: 'isKeyEvent',
            stringFilter: { value: 'true', matchType: 'EXACT' },
          },
        },
        limit: 10,
        orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }],
      }).catch(() => ({ rows: [] })), // Ne pas bloquer si pas de conversions

      // 6. Pays
      _ga4Query(propertyId, {
        dateRanges: [{ startDate, endDate }],
        dimensions: [{ name: 'country' }],
        metrics: [{ name: 'sessions' }, { name: 'totalUsers' }],
        limit: 20,
        orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
      }),

      // 7. Appareils
      _ga4Query(propertyId, {
        dateRanges: [{ startDate, endDate }],
        dimensions: [{ name: 'deviceCategory' }],
        metrics: [{ name: 'sessions' }, { name: 'totalUsers' }],
        limit: 5,
        orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
      }),
    ]);

    // ── Extraire les métriques globales (current vs previous) ──
    const current = Analytics._extractOverview(overviewResult, 0);
    const previous = Analytics._extractOverview(overviewResult, 1);
    const comparison = Analytics._calcComparison(current, previous);

    return {
      propertyId,
      period: { startDate, endDate },
      previousPeriod: { startDate: prevStart, endDate: prevEnd },
      current,
      previous,
      comparison,
      pages: _parseRows(pagesResult),
      sources: _parseRows(sourcesResult),
      behavior: _parseRows(behaviorResult),
      conversions: _parseRows(conversionsResult),
      countries: _parseRows(countriesResult),
      devices: _parseRows(devicesResult),
    };
  },

  /**
   * Extrait les métriques globales d'une période depuis la réponse overview
   * @param {Object} result - Réponse GA4
   * @param {number} rangeIndex - 0 = actuelle, 1 = précédente
   */
  _extractOverview: (result, rangeIndex) => {
    if (!result.rows || result.rows.length === 0) {
      return { sessions: 0, users: 0, pageViews: 0, bounceRate: 0, avgDuration: 0 };
    }
    // Quand on a 2 dateRanges, GA4 retourne les lignes avec un champ dateRange
    const row = result.rows.find(r =>
      r.dimensionValues?.[0]?.value === `date_range_${rangeIndex}`
    ) || result.rows[rangeIndex] || result.rows[0];

    const m = (row.metricValues || []);
    return {
      sessions:    parseFloat(m[0]?.value) || 0,
      users:       parseFloat(m[1]?.value) || 0,
      pageViews:   parseFloat(m[2]?.value) || 0,
      bounceRate:  parseFloat(m[3]?.value) || 0,
      avgDuration: parseFloat(m[4]?.value) || 0,
    };
  },

  /**
   * Calcule les variations entre deux périodes
   */
  _calcComparison: (current, previous) => {
    const v = (curr, prev) => {
      if (prev === 0) return curr > 0 ? 100 : 0;
      return ((curr - prev) / prev) * 100;
    };
    return {
      sessions:    { current: current.sessions,    previous: previous.sessions,    variation: v(current.sessions,    previous.sessions) },
      users:       { current: current.users,        previous: previous.users,        variation: v(current.users,        previous.users) },
      pageViews:   { current: current.pageViews,    previous: previous.pageViews,    variation: v(current.pageViews,    previous.pageViews) },
      bounceRate:  { current: current.bounceRate,   previous: previous.bounceRate,   variation: v(previous.bounceRate,  current.bounceRate) }, // invert: baisse = bien
      avgDuration: { current: current.avgDuration,  previous: previous.avgDuration,  variation: v(current.avgDuration,  previous.avgDuration) },
    };
  },
};

export { Analytics, getGA4Properties };