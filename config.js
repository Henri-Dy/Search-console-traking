/**
 * config.js
 * Central configuration for the SEO Report Generator application
 *
 * ============================================================
 * GOOGLE CLOUD CONFIGURATION GUIDE — PUBLIC ACCESS
 * ============================================================
 *
 * STEP 1 — Create a Google Cloud project
 * ----------------------------------------
 * 1. Go to https://console.cloud.google.com/
 * 2. Click on the project selector (top left)
 * 3. Click "New project"
 * 4. Give the project a name (e.g. "SEO Report Generator")
 * 5. Click "Create"
 * 6. Wait for creation and select this new project
 *
 * STEP 2 — Enable the Google Search Console API
 * -----------------------------------------------
 * 1. In the side menu, go to "APIs & Services" > "Library"
 * 2. Search for "Google Search Console API"
 * 3. Click on the "Google Search Console API" result
 * 4. Click "Enable"
 *
 * STEP 3 — Configure the OAuth consent screen (PUBLIC ACCESS)
 * ------------------------------------------------------------
 * 1. Go to "APIs & Services" > "OAuth consent screen"
 * 2. Choose "External" → click "Create"
 * 3. Fill in the required fields:
 *    - App name: "SEO Report Generator"
 *    - User support email: your email
 *    - Developer contact info: your email
 * 4. Click "Save and continue"
 * 5. On the "Scopes" screen:
 *    - Click "Add or remove scopes"
 *    - Add: https://www.googleapis.com/auth/webmasters.readonly
 *    - Click "Update" then "Save and continue"
 * 6. On the "Test users" screen: skip and click "Save and continue"
 * 7. Back on the OAuth dashboard, click:
 *    ★ "PUBLISH APP" → confirm with "Confirm"
 *    → Status changes from "Testing" to "In production"
 *    → Any Google user can now sign in
 *
 * NOTE: Google may request app verification if you use "sensitive" scopes.
 * For webmasters.readonly, verification is generally required above 100 users.
 * Below that threshold, the app works with an "App not verified" warning that
 * the user can bypass by clicking "Advanced" > "Go to SEO Report Generator".
 *
 * STEP 4 — Create OAuth 2.0 credentials
 * ----------------------------------------
 * 1. Go to "APIs & Services" > "Credentials"
 * 2. Click "+ CREATE CREDENTIALS" > "OAuth client ID"
 * 3. Application type: "Web application"
 * 4. Name: "SEO Report Web Client"
 * 5. Under "Authorized JavaScript origins", add YOUR production domain:
 *    - https://your-domain.com
 *    - https://www.your-domain.com
 *    And for local testing:
 *    - http://localhost:8080
 * 6. Under "Authorized redirect URIs", add:
 *    - https://your-domain.com
 *    - https://your-domain.com/index.html
 *    - http://localhost:8080  (for testing)
 *    ⚠️ Do NOT add domain restrictions on the Client ID itself in Google Cloud
 *       Console — authorized origins are sufficient.
 * 7. Click "Create"
 * 8. Copy the "Client ID" → paste it into GOOGLE_CLIENT_ID below
 *
 * STEP 5 — Create an API key WITHOUT restrictions
 * -------------------------------------------------
 * 1. Go to "APIs & Services" > "Credentials"
 * 2. Click "+ CREATE CREDENTIALS" > "API key"
 * 3. Copy the generated key → paste it into GOOGLE_API_KEY below
 * 4. Click "Edit API key"
 *    - Under "Application restrictions": choose "None"
 *      (or "HTTP referrers" with your domain to limit abuse)
 *    - Under "API restrictions": select "Restrict key"
 *      → check only "Google Search Console API"
 *    → This allows any visitor to use the key for Discovery,
 *      but it can only call Search Console (not Gmail, Drive, etc.)
 *
 * STEP 6 — Deploy to public hosting
 * ------------------------------------
 * Option A — GitHub Pages (free):
 *   git init && git add . && git commit -m "init"
 *   → Create a GitHub repo, push, enable Pages in Settings > Pages
 *   → Add https://your-username.github.io to OAuth origins
 *
 * Option B — Netlify (free):
 *   → Drag and drop the folder onto https://app.netlify.com/drop
 *   → Add the Netlify URL to OAuth origins
 *
 * Option C — Local server for testing:
 *   python3 -m http.server 8080
 *   → http://localhost:8080
 *
 * ============================================================
 */

const CONFIG = {
  // ─── Google OAuth 2.0 Credentials ──────────────────────────────────────────
  // Replace these values with your own Google Cloud credentials

  /** Your OAuth 2.0 Client ID (format: xxxx.apps.googleusercontent.com) */
  GOOGLE_CLIENT_ID: '111727413246-n3fvrmj11t850teuoqg62jks3jag27vj.apps.googleusercontent.com',

  /** Your Google Cloud API key (no application restriction for public access) */
  GOOGLE_API_KEY: 'AIzaSyD57aCtr2nlVnmvTuWayRE9-Og_fER4ltg',
  

  // ─── OAuth Scopes (requested permissions) ──────────────────────────────────
  /** Read-only access to Search Console data */
  SCOPES: 'https://www.googleapis.com/auth/webmasters.readonly',

  // ─── API Discovery URL ──────────────────────────────────────────────────────
  /** Search Console API discovery document */
  DISCOVERY_DOC: 'https://www.googleapis.com/discovery/v1/apis/searchconsole/v1/rest',

  // ─── Search Console API Settings ───────────────────────────────────────────
  API: {
    /** Maximum number of results per request */
    ROW_LIMIT: 20,

    /** Available dimensions for queries */
    DIMENSIONS: {
      QUERY: 'query',
      PAGE: 'page',
      COUNTRY: 'country',
      DEVICE: 'device',
      SEARCH_APPEARANCE: 'searchAppearance',
    },

    /** Search type */
    SEARCH_TYPE: 'web',
  },

  // ─── UI Settings ────────────────────────────────────────────────────────────
  UI: {
    /** Default number of days in the analysis period */
    DEFAULT_PERIOD_DAYS: 28,

    /** Day offset from today for the end date (Search Console data has ~2 day delay) */
    DATE_OFFSET_DAYS: 3,
  },
};

export default CONFIG;