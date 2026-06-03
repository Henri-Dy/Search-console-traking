/**
 * app.js
 * Point d'entrée principal — orchestrateur de l'application SEO Report Generator
 * Gère le cycle de vie complet : auth → sélection site → récupération données → rapport
 */

import CONFIG from './config.js';
import Auth from './auth.js';
import { SearchConsole } from './searchConsole.js';
import { ReportGenerator } from './reportGenerator.js';
import { generatePDF } from './pdfGenerator.js';

// ─── Éléments DOM ─────────────────────────────────────────────────────────────
const DOM = {
  // États de l'interface
  stateAuth: document.getElementById('state-auth'),
  stateForm: document.getElementById('state-form'),
  stateLoading: document.getElementById('state-loading'),
  stateReport: document.getElementById('state-report'),
  stateError: document.getElementById('state-error'),

  // Authentification
  btnSignIn: document.getElementById('btn-signin'),
  btnSignOut: document.getElementById('btn-signout'),

  // Formulaire
  siteSelect: document.getElementById('site-select'),
  dateStart: document.getElementById('date-start'),
  dateEnd: document.getElementById('date-end'),
  btnGenerate: document.getElementById('btn-generate'),

  // Rapport
  reportContainer: document.getElementById('report-container'),
  btnDownloadPDF: document.getElementById('btn-download-pdf'),
  btnDownloadJSON: document.getElementById('btn-download-json'),
  btnNewReport: document.getElementById('btn-new-report'),

  // Utilitaires
  loadingText: document.getElementById('loading-text'),
  errorMessage: document.getElementById('error-message'),
};

// ─── État de l'application ────────────────────────────────────────────────────
let _reportData = null; // Données du dernier rapport généré

// ─── Gestion des états de l'interface ─────────────────────────────────────────

/**
 * Affiche un seul état et masque tous les autres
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
 * Affiche un message d'erreur
 * @param {string} message
 */
const showError = (message) => {
  DOM.errorMessage.textContent = message;
  showState('error');
  console.error('[App]', message);
};

/**
 * Met à jour le texte de chargement
 * @param {string} text
 */
const setLoadingText = (text) => {
  DOM.loadingText.textContent = text;
};

// ─── Initialisation des dates par défaut ──────────────────────────────────────

/**
 * Calcule et définit les dates par défaut dans le formulaire
 * Fin = aujourd'hui - 3 jours (délai Search Console)
 * Début = fin - 28 jours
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

// ─── Chargement de la liste des sites ─────────────────────────────────────────

/**
 * Récupère les sites Search Console et peuple le select
 */
const loadSites = async () => {
  try {
    DOM.siteSelect.innerHTML = '<option value="">Chargement des sites…</option>';
    DOM.siteSelect.disabled = true;

    const sites = await SearchConsole.getSites();

    DOM.siteSelect.innerHTML = '';

    if (sites.length === 0) {
      DOM.siteSelect.innerHTML = '<option value="">Aucun site trouvé dans Search Console</option>';
      return;
    }

    // Option par défaut
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = `— Sélectionnez un site (${sites.length} disponible${sites.length > 1 ? 's' : ''}) —`;
    DOM.siteSelect.appendChild(defaultOption);

    // Ajouter chaque site
    sites.forEach(site => {
      const option = document.createElement('option');
      option.value = site.siteUrl;

      // Affichage lisible de l'URL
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

    // Si un seul site, le sélectionner automatiquement
    if (sites.length === 1) {
      DOM.siteSelect.value = sites[0].siteUrl;
    }

  } catch (err) {
    console.error('[App] Erreur chargement sites:', err);
    DOM.siteSelect.innerHTML = '<option value="">Erreur de chargement</option>';
  }
};

// ─── Génération du rapport ────────────────────────────────────────────────────

/**
 * Valide les champs du formulaire avant génération
 * @returns {{ valid: boolean, error?: string }}
 */
const validateForm = () => {
  const siteUrl = DOM.siteSelect.value;
  const startDate = DOM.dateStart.value;
  const endDate = DOM.dateEnd.value;

  if (!siteUrl) return { valid: false, error: 'Veuillez sélectionner un site.' };
  if (!startDate) return { valid: false, error: 'Veuillez saisir une date de début.' };
  if (!endDate) return { valid: false, error: 'Veuillez saisir une date de fin.' };
  if (startDate >= endDate) return { valid: false, error: 'La date de fin doit être postérieure à la date de début.' };

  const start = new Date(startDate);
  const end = new Date(endDate);
  const diffDays = (end - start) / (1000 * 60 * 60 * 24);

  if (diffDays < 3) return { valid: false, error: 'La période doit être d\'au moins 3 jours.' };
  if (diffDays > 500) return { valid: false, error: 'La période ne peut pas dépasser 500 jours.' };

  return { valid: true };
};

/**
 * Lance la récupération des données et le rendu du rapport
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
    setLoadingText('Connexion à Google Search Console…');
    await new Promise(r => setTimeout(r, 300));

    setLoadingText('Récupération des métriques globales…');
    const data = await SearchConsole.fetchAllData(siteUrl, startDate, endDate);
    _reportData = data;

    setLoadingText('Génération du rapport…');
    await new Promise(r => setTimeout(r, 200));

    // Rendre le rapport HTML
    ReportGenerator.render(DOM.reportContainer, data);

    showState('report');
    window.scrollTo({ top: 0, behavior: 'smooth' });

  } catch (err) {
    console.error('[App] Erreur génération rapport:', err);
    const msg = err.result?.error?.message || err.message || 'Erreur inconnue lors de la récupération des données.';
    showError(`Impossible de générer le rapport : ${msg}`);
  }
};

// ─── Export JSON ──────────────────────────────────────────────────────────────

/**
 * Télécharge les données brutes au format JSON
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
  link.download = `rapport-seo_${siteName}_${dateStr}.json`;
  link.click();

  URL.revokeObjectURL(url);
};

// ─── Gestionnaires d'événements ────────────────────────────────────────────────

/**
 * Après authentification réussie : charger les sites et afficher le formulaire
 */
const onAuthSuccess = async () => {
  showState('loading');
  setLoadingText('Chargement de vos propriétés Search Console…');

  try {
    await loadSites();
    initDefaultDates();
    showState('form');
  } catch (err) {
    showError('Impossible de charger les propriétés Search Console. Vérifiez vos permissions.');
  }
};

// Connexion
DOM.btnSignIn.addEventListener('click', () => {
  Auth.signIn();
});

// Déconnexion
DOM.btnSignOut.addEventListener('click', () => {
  Auth.signOut();
  _reportData = null;
  showState('auth');
});

// Génération du rapport
DOM.btnGenerate.addEventListener('click', generateReport);

// Permettre la soumission avec Entrée dans les champs de date
[DOM.dateStart, DOM.dateEnd].forEach(el => {
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') generateReport();
  });
});

// Téléchargement PDF
DOM.btnDownloadPDF.addEventListener('click', async () => {
  if (!_reportData) return;
  DOM.btnDownloadPDF.textContent = 'Génération…';
  DOM.btnDownloadPDF.disabled = true;

  try {
    await generatePDF(_reportData);
  } catch (err) {
    console.error('[App] Erreur PDF:', err);
    alert('Erreur lors de la génération du PDF : ' + err.message);
  } finally {
    DOM.btnDownloadPDF.textContent = 'Télécharger PDF';
    DOM.btnDownloadPDF.disabled = false;
  }
});

// Export JSON
DOM.btnDownloadJSON.addEventListener('click', downloadJSON);

// Nouveau rapport
DOM.btnNewReport.addEventListener('click', () => {
  showState('form');
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// Retour depuis l'erreur
document.getElementById('btn-retry').addEventListener('click', () => {
  if (Auth.isSignedIn()) {
    showState('form');
  } else {
    showState('auth');
  }
});

// ─── Événements Auth ───────────────────────────────────────────────────────────

document.addEventListener('auth:ready', () => {
  console.log('[App] Auth prêt');
  DOM.btnSignIn.disabled = false;
  DOM.btnSignIn.textContent = 'Se connecter avec Google';
});

document.addEventListener('auth:success', () => {
  onAuthSuccess();
});

document.addEventListener('auth:error', (e) => {
  showError(e.detail?.message || 'Erreur d\'authentification Google');
});

document.addEventListener('auth:signout', () => {
  showState('auth');
});

// ─── Initialisation ────────────────────────────────────────────────────────────

/**
 * Appelé par les scripts Google une fois chargés
 * Défini globalement pour être accessible depuis index.html
 */
window.initGoogleAPIs = () => {
  console.log('[App] Initialisation des APIs Google');
  Auth.init(onAuthSuccess);
};

// Afficher l'état initial (connexion)
showState('auth');

// Vérifier la configuration
if (CONFIG.GOOGLE_CLIENT_ID === 'VOTRE_CLIENT_ID.apps.googleusercontent.com') {
  console.warn('[App] ⚠️ CONFIGURATION REQUISE : Remplacez GOOGLE_CLIENT_ID dans config.js');
  setTimeout(() => {
    const notice = document.getElementById('config-notice');
    if (notice) notice.hidden = false;
  }, 500);
}
