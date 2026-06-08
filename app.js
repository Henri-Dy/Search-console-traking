/**
 * app.js
 * Main entry point — application orchestrator for SEO Report Generator
 * Manages the full lifecycle: auth → site selection → data fetching → report
 */

import CONFIG from './config.js';
import Auth from './auth.js';
import { SearchConsole } from './searchConsole.js';
import { ReportGenerator } from './reportGenerator.js';
import { generatePDF } from './pdfGenerator.js';

// ─── DOM Elements ──────────────────────────────────────────────────────────────
const DOM = {
  // Interface states
  stateAuth: document.getElementById('state-auth'),
  stateForm: document.getElementById('state-form'),
  stateLoading: document.getElementById('state-loading'),
  stateReport: document.getElementById('state-report'),
  stateError: document.getElementById('state-error'),

  // Authentication
  btnSignIn: document.getElementById('btn-signin'),
  btnSignOut: document.getElementById('btn-signout'),

  // Form
  siteSelect: document.getElementById('site-select'),
  dateStart: document.getElementById('date-start'),
  dateEnd: document.getElementById('date-end'),
  btnGenerate: document.getElementById('btn-generate'),

  // Report
  reportContainer: document.getElementById('report-container'),
  btnDownloadPDF: document.getElementById('btn-download-pdf'),
  btnDownloadJSON: document.getElementById('btn-download-json'),
  btnNewReport: document.getElementById('btn-new-report'),

  // Utilities
  loadingText: document.getElementById('loading-text'),
  errorMessage: document.getElementById('error-message'),
};

// ─── Application state ─────────────────────────────────────────────────────────
let _reportData = null; // Data from the last generated report

// ─── Interface state management ───────────────────────────────────────────────

/**
 * Show a single state and hide all others
 * @param {'auth'|'form'|'loading'|'report'|'error'} state
 */
const showState = (state) => {
  const states = ['auth', 'form', 'loading', 'report', 'error'];
  states.forEach(s => {
    const el = DOM[`state${s.charAt(0).toUpperCase() + s.slice(1)}`];
    if (el) el.hidden = (s !== state);
  });
};

/**
 * Display an error message
 * @param {string} message
 */
const showError = (message) => {
  DOM.errorMessage.textContent = message;
  showState('error');
  console.error('[App]', message);
};

/**
 * Update the loading text
 * @param {string} text
 */
const setLoadingText = (text) => {
  DOM.loadingText.textContent = text;
};

// ─── Default date initialization ──────────────────────────────────────────────

/**
 * Calculate and set default dates in the form
 * End = today - 3 days (Search Console data delay)
 * Start = end - 28 days
 */
const initDefaultDates = () => {
  const today = new Date();
  const endDate = new Date(today);
  endDate.setDate(endDate.getDate() - CONFIG.UI.DATE_OFFSET_DAYS);

  const startDate = new Date(endDate);
  startDate.setDate(startDate.getDate() - CONFIG.UI.DEFAULT_PERIOD_DAYS + 1);

  const toISO = (d) => d.toISOString().split('T')[0];

  DOM.dateStart.value = toISO(startDate);
  DOM.dateEnd.value = toISO(endDate);
  DOM.dateEnd.max = toISO(endDate);
};

// ─── Site list loading ─────────────────────────────────────────────────────────

/**
 * Fetch Search Console sites and populate the select element
 */
const loadSites = async () => {
  try {
    DOM.siteSelect.innerHTML = '<option value="">Loading sites…</option>';
    DOM.siteSelect.disabled = true;

    const sites = await SearchConsole.getSites();

    DOM.siteSelect.innerHTML = '';

    if (sites.length === 0) {
      DOM.siteSelect.innerHTML = '<option value="">No sites found in Search Console</option>';
      return;
    }

    // Default option
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = `— Select a site (${sites.length} available) —`;
    DOM.siteSelect.appendChild(defaultOption);

    // Add each site
    sites.forEach(site => {
      const option = document.createElement('option');
      option.value = site.siteUrl;

      // Human-readable URL display
      const displayUrl = site.siteUrl
        .replace('sc-domain:', '')
        .replace(/^https?:\/\//, '');

      option.textContent = displayUrl;
      if (site.permissionLevel) {
        option.textContent += ` (${site.permissionLevel})`;
      }
      DOM.siteSelect.appendChild(option);
    });

    DOM.siteSelect.disabled = false;

    // If only one site, auto-select it
    if (sites.length === 1) {
      DOM.siteSelect.value = sites[0].siteUrl;
    }

  } catch (err) {
    console.error('[App] Error loading sites:', err);
    DOM.siteSelect.innerHTML = '<option value="">Loading error</option>';
  }
};

// ─── Report generation ─────────────────────────────────────────────────────────

/**
 * Validate the form fields before generation
 * @returns {{ valid: boolean, error?: string }}
 */
const validateForm = () => {
  const siteUrl = DOM.siteSelect.value;
  const startDate = DOM.dateStart.value;
  const endDate = DOM.dateEnd.value;

  if (!siteUrl) return { valid: false, error: 'Please select a site.' };
  if (!startDate) return { valid: false, error: 'Please enter a start date.' };
  if (!endDate) return { valid: false, error: 'Please enter an end date.' };
  if (startDate >= endDate) return { valid: false, error: 'The end date must be after the start date.' };

  const start = new Date(startDate);
  const end = new Date(endDate);
  const diffDays = (end - start) / (1000 * 60 * 60 * 24);

  if (diffDays < 3) return { valid: false, error: 'The period must be at least 3 days.' };
  if (diffDays > 500) return { valid: false, error: 'The period cannot exceed 500 days.' };

  return { valid: true };
};

/**
 * Start data fetching and report rendering
 */
const generateReport = async () => {
  const validation = validateForm();
  if (!validation.valid) {
    alert(validation.error);
    return;
  }

  const siteUrl = DOM.siteSelect.value;
  const startDate = DOM.dateStart.value;
  const endDate = DOM.dateEnd.value;

  showState('loading');

  try {
    setLoadingText('Connecting to Google Search Console…');
    await new Promise(r => setTimeout(r, 300));

    setLoadingText('Fetching overall metrics…');
    const data = await SearchConsole.fetchAllData(siteUrl, startDate, endDate);
    _reportData = data;

    setLoadingText('Generating report…');
    await new Promise(r => setTimeout(r, 200));

    // Render the HTML report
    ReportGenerator.render(DOM.reportContainer, data);

    showState('report');
    window.scrollTo({ top: 0, behavior: 'smooth' });

  } catch (err) {
    console.error('[App] Report generation error:', err);
    const msg = err.result?.error?.message || err.message || 'Unknown error while fetching data.';
    showError(`Unable to generate the report: ${msg}`);
  }
};

// ─── JSON export ───────────────────────────────────────────────────────────────

/**
 * Download raw data as JSON
 */
const downloadJSON = () => {
  if (!_reportData) return;

  const json = JSON.stringify(_reportData, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const siteName = _reportData.siteUrl.replace(/^(sc-domain:|https?:\/\/)/, '').replace(/\//g, '_');
  const dateStr = new Date().toISOString().split('T')[0];

  const link = document.createElement('a');
  link.href = url;
  link.download = `seo-report_${siteName}_${dateStr}.json`;
  link.click();

  URL.revokeObjectURL(url);
};

// ─── Event handlers ────────────────────────────────────────────────────────────

/**
 * After successful authentication: load sites and show the form
 */
const onAuthSuccess = async () => {
  showState('loading');
  setLoadingText('Loading Google Search Console properties…');

  try {
    await loadSites();
    initDefaultDates();
    showState('form');
  } catch (err) {
    showError('Failed to load Google Search Console properties. Check your permissions.');
  }
};

// Sign in
DOM.btnSignIn.addEventListener('click', () => {
  Auth.signIn();
});

// Sign out
DOM.btnSignOut.addEventListener('click', () => {
  Auth.signOut();
  _reportData = null;
  showState('auth');
});

// Generate report
DOM.btnGenerate.addEventListener('click', generateReport);

// Allow form submission with Enter key in date fields
[DOM.dateStart, DOM.dateEnd].forEach(el => {
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') generateReport();
  });
});

// Download PDF
DOM.btnDownloadPDF.addEventListener('click', async () => {
  if (!_reportData) return;
  DOM.btnDownloadPDF.textContent = 'Generating…';
  DOM.btnDownloadPDF.disabled = true;

  try {
    await generatePDF(_reportData);
  } catch (err) {
    console.error('[App] PDF error:', err);
    alert('Error generating PDF: ' + err.message);
  } finally {
    DOM.btnDownloadPDF.textContent = 'Download PDF';
    DOM.btnDownloadPDF.disabled = false;
  }
});

// JSON export
DOM.btnDownloadJSON.addEventListener('click', downloadJSON);

// New report
DOM.btnNewReport.addEventListener('click', () => {
  showState('form');
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// Retry from error state
document.getElementById('btn-retry').addEventListener('click', () => {
  if (Auth.isSignedIn()) {
    showState('form');
  } else {
    showState('auth');
  }
});

// ─── Auth events ───────────────────────────────────────────────────────────────

document.addEventListener('auth:ready', () => {
  console.log('[App] Auth ready');
  DOM.btnSignIn.disabled = false;
  DOM.btnSignIn.textContent = 'Sign in with Google';
});

document.addEventListener('auth:success', () => {
  onAuthSuccess();
});

document.addEventListener('auth:error', (e) => {
  showError(e.detail?.message || 'Google authentication error');
});

document.addEventListener('auth:signout', () => {
  showState('auth');
});

// ─── Initialization ────────────────────────────────────────────────────────────

/**
 * Called by Google scripts once loaded
 * Defined globally to be accessible from index.html
 */
window.initGoogleAPIs = () => {
  console.log('[App] Initializing Google APIs');
  Auth.init(onAuthSuccess);
};

// Show initial state (sign-in)
showState('auth');

// Check configuration
if (CONFIG.GOOGLE_CLIENT_ID === 'YOUR_CLIENT_ID.apps.googleusercontent.com') {
  console.warn('[App] ⚠️ CONFIGURATION REQUIRED: Replace GOOGLE_CLIENT_ID in config.js');
  setTimeout(() => {
    const notice = document.getElementById('config-notice');
    if (notice) notice.hidden = false;
  }, 500);
}