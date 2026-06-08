/**
 * searchConsole.js
 * Communication module with the Google Search Console API
 * Fetches all SEO data needed for the report
 */

import CONFIG from './config.js';

/**
 * Format a date as an ISO string for the API (YYYY-MM-DD)
 * @param {Date} date
 * @returns {string}
 */
const formatDate = (date) => {
  return date.toISOString().split('T')[0];
};

/**
 * Calculate the previous period of equal duration
 * @param {string} startDate - Start date (YYYY-MM-DD)
 * @param {string} endDate - End date (YYYY-MM-DD)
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
 * Perform a POST request to the Search Console API (searchAnalytics)
 * @param {string} siteUrl - Search Console property URL
 * @param {Object} requestBody - Request body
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
 * Fetch overall metrics for a given period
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

  // If no data, return zeros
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
 * Fetch data aggregated by a specific dimension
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

// ─── Public API ──────────────────────────────────────────────────────────────

const SearchConsole = {
  /**
   * Fetch the list of accessible Search Console sites
   * @returns {Promise<Array<{ siteUrl, permissionLevel }>>}
   */
  getSites: async () => {
    const response = await gapi.client.request({
      path: 'https://www.googleapis.com/webmasters/v3/sites',
      method: 'GET',
    });

    const sites = response.result.siteEntry || [];
    console.log(`[SearchConsole] ${sites.length} site(s) found`);
    return sites;
  },

  /**
   * Fetch all SEO data for a period
   * All requests are fired in parallel for optimal performance
   *
   * @param {string} siteUrl - Property URL
   * @param {string} startDate - Start date (YYYY-MM-DD)
   * @param {string} endDate - End date (YYYY-MM-DD)
   * @returns {Promise<Object>} Complete object with all metrics
   */
  fetchAllData: async (siteUrl, startDate, endDate) => {
    console.log(`[SearchConsole] Fetching data for ${siteUrl} from ${startDate} to ${endDate}`);

    // Calculate the previous period
    const { prevStart, prevEnd } = getPreviousPeriod(startDate, endDate);
    console.log(`[SearchConsole] Previous period: ${prevStart} → ${prevEnd}`);

    // Fire all requests in parallel
    const [
      currentMetrics,
      previousMetrics,
      queries,
      pages,
      countries,
      devices,
      searchAppearances,
    ] = await Promise.all([
      // Overall metrics — current period
      _getOverallMetrics(siteUrl, startDate, endDate),
      // Overall metrics — previous period
      _getOverallMetrics(siteUrl, prevStart, prevEnd),
      // Top queries
      _getByDimension(siteUrl, startDate, endDate, CONFIG.API.DIMENSIONS.QUERY, 20),
      // Top pages
      _getByDimension(siteUrl, startDate, endDate, CONFIG.API.DIMENSIONS.PAGE, 20),
      // Country breakdown
      _getByDimension(siteUrl, startDate, endDate, CONFIG.API.DIMENSIONS.COUNTRY, 20),
      // Device breakdown
      _getByDimension(siteUrl, startDate, endDate, CONFIG.API.DIMENSIONS.DEVICE, 10),
      // Search appearance (may not be available)
      _getByDimension(siteUrl, startDate, endDate, CONFIG.API.DIMENSIONS.SEARCH_APPEARANCE, 10)
        .catch(() => []), // Do not block if unavailable
    ]);

    // Calculate variations between the two periods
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
   * Calculate percentage variations between two periods
   * @param {Object} current - Current metrics
   * @param {Object} previous - Previous metrics
   * @returns {Object} Calculated variations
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
        // For position, a decrease is positive (ranking improves)
        variation: calcVariation(previous.position, current.position),
      },
    };
  },

  /**
   * Normalize rows returned by the API
   * @param {Array} rows - Raw API rows
   * @returns {Array} Normalized rows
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