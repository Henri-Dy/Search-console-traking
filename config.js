/**
 * config.js
 * Configuration centrale de l'application SEO Report Generator
 *
 * ============================================================
 * GUIDE DE CONFIGURATION GOOGLE CLOUD
 * ============================================================
 *
 * ÉTAPE 1 — Créer un projet Google Cloud
 * ----------------------------------------
 * 1. Rendez-vous sur https://console.cloud.google.com/
 * 2. Cliquez sur le sélecteur de projet (en haut à gauche)
 * 3. Cliquez sur "Nouveau projet"
 * 4. Donnez un nom au projet (ex: "SEO Report Generator")
 * 5. Cliquez sur "Créer"
 * 6. Attendez la création et sélectionnez ce nouveau projet
 *
 * ÉTAPE 2 — Activer l'API Google Search Console
 * -----------------------------------------------
 * 1. Dans le menu latéral, allez dans "API et services" > "Bibliothèque"
 * 2. Recherchez "Google Search Console API"
 * 3. Cliquez sur le résultat "Google Search Console API"
 * 4. Cliquez sur "Activer"
 * 5. Attendez l'activation (quelques secondes)
 *
 * ÉTAPE 3 — Configurer l'écran de consentement OAuth
 * ---------------------------------------------------
 * 1. Allez dans "API et services" > "Écran de consentement OAuth"
 * 2. Choisissez "Externe" si vous testez avec des comptes Google personnels
 * 3. Remplissez les champs obligatoires :
 *    - Nom de l'application : "SEO Report Generator"
 *    - E-mail d'assistance utilisateur : votre email
 *    - Coordonnées du développeur : votre email
 * 4. Cliquez sur "Enregistrer et continuer"
 * 5. Sur l'écran "Champs d'application", cliquez "Ajouter ou supprimer des champs d'application"
 *    - Ajoutez : https://www.googleapis.com/auth/webmasters.readonly
 *    - Ajoutez : https://www.googleapis.com/auth/webmasters
 * 6. Cliquez "Enregistrer et continuer"
 * 7. Ajoutez votre adresse email comme "Utilisateur test"
 * 8. Finalisez la configuration
 *
 * ÉTAPE 4 — Créer les identifiants OAuth 2.0
 * -------------------------------------------
 * 1. Allez dans "API et services" > "Identifiants"
 * 2. Cliquez sur "+ CRÉER DES IDENTIFIANTS" > "ID client OAuth"
 * 3. Type d'application : "Application Web"
 * 4. Nom : "SEO Report Web Client"
 * 5. Sous "Origines JavaScript autorisées", ajoutez :
 *    - http://localhost (pour les tests)
 *    - http://localhost:8080
 *    - http://127.0.0.1:8080
 * 6. Sous "URI de redirection autorisés", ajoutez :
 *    - http://localhost:8080
 *    - http://localhost:8080/index.html
 * 7. Cliquez sur "Créer"
 * 8. Copiez le "Client ID" affiché → collez-le dans GOOGLE_CLIENT_ID ci-dessous
 *
 * ÉTAPE 5 — Créer une clé API
 * ----------------------------
 * 1. Allez dans "API et services" > "Identifiants"
 * 2. Cliquez sur "+ CRÉER DES IDENTIFIANTS" > "Clé API"
 * 3. Copiez la clé générée → collez-la dans GOOGLE_API_KEY ci-dessous
 * 4. (Recommandé) Cliquez sur "Restreindre la clé" :
 *    - Restrictions d'application : "Référents HTTP" → ajoutez localhost:8080
 *    - Restrictions d'API : sélectionnez "Google Search Console API"
 *
 * ÉTAPE 6 — Lancer l'application en local
 * ----------------------------------------
 * Option A — Python (recommandé) :
 *   cd seo-report-app
 *   python3 -m http.server 8080
 *   → Ouvrez http://localhost:8080
 *
 * Option B — Node.js :
 *   npx serve . -p 8080
 *   → Ouvrez http://localhost:8080
 *
 * Option C — VS Code :
 *   Installez l'extension "Live Server"
 *   Clic droit sur index.html > "Open with Live Server"
 *
 * IMPORTANT : Ne jamais ouvrir index.html directement via file:// dans le navigateur,
 * Google OAuth ne fonctionne pas sans un serveur HTTP.
 * ============================================================
 */

const CONFIG = {
  // ─── Identifiants Google OAuth 2.0 ─────────────────────────────────────────
  // Remplacez ces valeurs par vos propres identifiants Google Cloud

  /** Votre Client ID OAuth 2.0 (format: xxxx.apps.googleusercontent.com) */
  GOOGLE_CLIENT_ID: '844543231282-ud248fa0scavrdkuljhl8vd2qqj5mqbp.apps.googleusercontent.com',

  /** Votre clé API Google Cloud */
  GOOGLE_API_KEY: 'AIzaSyDW4tNRPUKI92a7T6UawQoxLZ5-irlV0Ag',

  // ─── Scopes OAuth (permissions demandées) ──────────────────────────────────
  /** Accès en lecture seule aux données Search Console */
  SCOPES: 'https://www.googleapis.com/auth/webmasters.readonly',

  // ─── URL de découverte de l'API ─────────────────────────────────────────────
  /** Document de découverte de l'API Search Console */
  DISCOVERY_DOC: 'https://www.googleapis.com/discovery/v1/apis/searchconsole/v1/rest',

  // ─── Paramètres de l'API Search Console ────────────────────────────────────
  API: {
    /** Nombre maximum de résultats par requête (max: 25000) */
    ROW_LIMIT: 20,

    /** Dimensions disponibles pour les requêtes */
    DIMENSIONS: {
      QUERY: 'query',
      PAGE: 'page',
      COUNTRY: 'country',
      DEVICE: 'device',
      SEARCH_APPEARANCE: 'searchAppearance',
    },

    /** Types de recherche */
    SEARCH_TYPE: 'web',
  },

  // ─── Paramètres de l'interface ──────────────────────────────────────────────
  UI: {
    /** Nombre de jours par défaut dans la période d'analyse */
    DEFAULT_PERIOD_DAYS: 28,

    /** Décalage en jours depuis aujourd'hui pour la date de fin (les données ont ~2j de délai) */
    DATE_OFFSET_DAYS: 3,
  },
};

export default CONFIG;
