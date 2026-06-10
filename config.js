// Configuration centrale — SEO + Analytics Report Generator
//  *
//  * ============================================================
//  * GUIDE DE CONFIGURATION GOOGLE CLOUD — ACCÈS PUBLIC
//  * ============================================================
//  *
//  * ÉTAPE 1 — Créer un projet Google Cloud
//  * ----------------------------------------
//  * 1. Rendez-vous sur https://console.cloud.google.com/
//  * 2. Cliquez sur le sélecteur de projet (en haut à gauche)
//  * 3. Cliquez sur "Nouveau projet"
//  * 4. Donnez un nom (ex: "SEO Analytics Report")
//  * 5. Cliquez sur "Créer"
//  *
//  * ÉTAPE 2 — Activer les APIs nécessaires
//  * ----------------------------------------
//  * Dans "API et services" > "Bibliothèque", activez ces 3 APIs :
//  *   ① Google Search Console API
//  *   ② Google Analytics Data API
//  *   ③ Google Analytics Admin API
//  *
//  * ÉTAPE 3 — Configurer l'écran de consentement OAuth (ACCÈS PUBLIC)
//  * ------------------------------------------------------------------
//  * 1. "API et services" > "Écran de consentement OAuth"
//  * 2. Choisissez "Externe" → "Créer"
//  * 3. Remplissez les champs obligatoires (nom, emails)
//  * 4. Sur l'écran "Champs d'application", ajoutez :
//  *    - https://www.googleapis.com/auth/webmasters.readonly
//  *    - https://www.googleapis.com/auth/analytics.readonly
//  *    - https://www.googleapis.com/auth/analytics.edit  (pour lire les propriétés Admin)
//  * 5. Finalisez la configuration
//  * 6. Revenez au tableau de bord OAuth et cliquez :
//  *    ★ "PUBLIER L'APPLICATION" → confirmez
//  *    → Le statut passe de "Test" à "En production"
//  *    → N'importe quel utilisateur Google peut se connecter
//  *
//  * NOTE : Google peut exiger une vérification pour >100 utilisateurs.
//  * En dessous, un avertissement "Application non vérifiée" s'affiche —
//  * l'utilisateur peut l'ignorer via "Paramètres avancés" > "Accéder à l'application".
//  *
//  * ÉTAPE 4 — Créer les identifiants OAuth 2.0
//  * -------------------------------------------
//  * 1. "API et services" > "Identifiants" > "+ CRÉER" > "ID client OAuth"
//  * 2. Type : "Application Web"
//  * 3. Origines JavaScript autorisées :
//  *    - http://localhost:8080
//  *    - http://localhost:5500
//  *    - http://127.0.0.1:8080
//  *    - https://votre-domaine.com  (en production)
//  * 4. URI de redirection autorisés : mêmes URLs
//  * 5. Copiez le Client ID → GOOGLE_CLIENT_ID ci-dessous
//  *
//  * ÉTAPE 5 — Créer une clé API
//  * ----------------------------
//  * 1. "Identifiants" > "+ CRÉER" > "Clé API"
//  * 2. "Modifier la clé" :
//  *    - Restrictions d'application : "Aucune" (ou "Référents HTTP" avec votre domaine)
//  *    - Restrictions d'API : cochez les 3 APIs activées à l'étape 2
//  * 3. Copiez la clé → GOOGLE_API_KEY ci-dessous
//  *
//  * ÉTAPE 6 — Déployer (accès public)
//  * -----------------------------------
//  * Option A — GitHub Pages (gratuit) :
//  *   git init && git add . && git commit -m "init"
//  *   → Créez un repo GitHub, poussez, activez Pages dans Settings > Pages
//  *   → Ajoutez l'URL GitHub Pages dans les origines OAuth
//  *
//  * Option B — Netlify (gratuit) :
//  *   → Glissez le dossier sur https://app.netlify.com/drop
//  *   → Ajoutez l'URL Netlify dans les origines OAuth
//  *
//  * Option C — Local (tests) :
//  *   python3 -m http.server 8080  →  http://localhost:8080
//  * ============================================================
//  */

const CONFIG = {
  // ─── Identifiants Google OAuth 2.0 ─────────────────────────────────────────
  /** Client ID OAuth 2.0 (format: xxxx.apps.googleusercontent.com) */
  GOOGLE_CLIENT_ID: '657515771050-06m1b85ud8v0ltp6irq6h9s6o3sllgs9.apps.googleusercontent.com',

  /** Clé API Google Cloud */
  GOOGLE_API_KEY: 'AIzaSyAxiHoYo6Uyn1L1IBkW50Nes6tDYdQUdzE',

  // ─── Scopes OAuth — Search Console + Analytics ─────────────────────────────
  SCOPES: [
    'https://www.googleapis.com/auth/webmasters.readonly',
    'https://www.googleapis.com/auth/analytics.readonly',
    'https://www.googleapis.com/auth/analytics.edit',
  ].join(' '),

  // ─── Discovery docs (GAPI) ──────────────────────────────────────────────────
  DISCOVERY_DOC: 'https://www.googleapis.com/discovery/v1/apis/searchconsole/v1/rest',

  // ─── Paramètres Search Console ─────────────────────────────────────────────
  API: {
    ROW_LIMIT: 20,
    DIMENSIONS: {
      QUERY: 'query',
      PAGE: 'page',
      COUNTRY: 'country',
      DEVICE: 'device',
      SEARCH_APPEARANCE: 'searchAppearance',
    },
    SEARCH_TYPE: 'web',
  },

  // ─── Paramètres de l'interface ──────────────────────────────────────────────
  UI: {
    DEFAULT_PERIOD_DAYS: 28,
    DATE_OFFSET_DAYS: 3,
  },
};

export default CONFIG;