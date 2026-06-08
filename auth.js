/**
 * auth.js
 * Google OAuth 2.0 authentication management
 * Uses the Google Identity Services (GIS) library
 */

import CONFIG from './config.js';

/**
 * Authentication module — revealing module pattern
 */
const Auth = (() => {
  // ─── Internal state ────────────────────────────────────────────────────────
  let _tokenClient = null;     // GIS token client
  let _accessToken = null;     // Current access token
  let _tokenExpiry = null;     // Token expiration timestamp
  let _onAuthCallback = null;  // Callback invoked after successful authentication
  let _gapiReady = false;      // GAPI load state
  let _gisReady = false;       // GIS load state

  // ─── Initialization ────────────────────────────────────────────────────────

  /**
   * Initialize the GAPI (Google API Client)
   * Loads the Search Console discovery doc
   */
  const _initGapiClient = async () => {
    await new Promise((resolve, reject) => {
      gapi.load('client', { callback: resolve, onerror: reject });
    });

    await gapi.client.init({
      apiKey: CONFIG.GOOGLE_API_KEY,
      discoveryDocs: [CONFIG.DISCOVERY_DOC],
    });

    _gapiReady = true;
    console.log('[Auth] GAPI client initialized');
    _checkBothReady();
  };

  /**
   * Initialize the OAuth 2.0 client via Google Identity Services
   * Uses the "Authorization Code" flow with popup
   */
  const _initGisClient = () => {
    _tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: CONFIG.GOOGLE_CLIENT_ID,
      scope: CONFIG.SCOPES,
      callback: _handleTokenResponse,
    });

    _gisReady = true;
    console.log('[Auth] GIS client initialized');
    _checkBothReady();
  };

  /**
   * Check if both clients are ready and notify the application
   */
  const _checkBothReady = () => {
    if (_gapiReady && _gisReady) {
      console.log('[Auth] Both clients are ready');
      document.dispatchEvent(new CustomEvent('auth:ready'));
    }
  };

  /**
   * Handle the OAuth token response
   * @param {Object} response - Google Identity Services response
   */
  const _handleTokenResponse = (response) => {
    if (response.error) {
      console.error('[Auth] Token error:', response.error);
      document.dispatchEvent(new CustomEvent('auth:error', {
        detail: { message: _getErrorMessage(response.error) }
      }));
      return;
    }

    // Store token and its expiration
    _accessToken = response.access_token;
    _tokenExpiry = Date.now() + (response.expires_in * 1000);

    // Apply token to GAPI client
    gapi.client.setToken({ access_token: _accessToken });

    console.log('[Auth] Authentication successful, token valid for', response.expires_in, 'seconds');

    // Notify application
    if (_onAuthCallback) {
      _onAuthCallback(_accessToken);
    }

    document.dispatchEvent(new CustomEvent('auth:success', {
      detail: { token: _accessToken }
    }));
  };

  /**
   * Translate OAuth error codes into readable messages
   * @param {string} errorCode - OAuth error code
   * @returns {string} Error message
   */
  const _getErrorMessage = (errorCode) => {
    const messages = {
      'access_denied': 'Access denied. Please authorize access to Search Console.',
      'invalid_client': 'Invalid Client ID. Check your configuration in config.js.',
      'redirect_uri_mismatch': 'Unauthorized redirect URI. Add localhost to Google Cloud Console.',
      'invalid_scope': 'Invalid scope. Check the configured permissions.',
    };
    return messages[errorCode] || `Authentication error: ${errorCode}`;
  };

  // ─── Public API ────────────────────────────────────────────────────────────

  /**
   * Initialize both Google clients (GAPI + GIS)
   * Must be called once Google scripts are loaded
   * @param {Function} onAuthSuccess - Callback called after successful login
   */
  const init = (onAuthSuccess) => {
    _onAuthCallback = onAuthSuccess;

    // Initialize GAPI and GIS in parallel
    _initGapiClient().catch(err => {
      console.error('[Auth] GAPI init error:', err);
      document.dispatchEvent(new CustomEvent('auth:error', {
        detail: { message: 'Failed to load Google API library. Check your API key.' }
      }));
    });

    _initGisClient();
  };

  /**
   * Trigger the Google OAuth login flow
   * Opens a Google account selection popup
   */
  const signIn = () => {
    if (!_tokenClient) {
      console.error('[Auth] Token client not initialized');
      return;
    }

    // If a valid token already exists, reuse it directly
    if (_accessToken && _tokenExpiry && Date.now() < _tokenExpiry) {
      console.log('[Auth] Existing token reused');
      if (_onAuthCallback) _onAuthCallback(_accessToken);
      return;
    }

    // Request a new token
    _tokenClient.requestAccessToken({ prompt: 'consent' });
  };

  /**
   * Sign out user and revoke token
   */
  const signOut = () => {
    if (_accessToken) {
      google.accounts.oauth2.revoke(_accessToken, () => {
        console.log('[Auth] Token revoked');
      });
    }

    _accessToken = null;
    _tokenExpiry = null;
    gapi.client.setToken(null);

    document.dispatchEvent(new CustomEvent('auth:signout'));
    console.log('[Auth] Signed out');
  };

  /**
   * Check if user is logged in with a valid token
   * @returns {boolean}
   */
  const isSignedIn = () => {
    return !!_accessToken && _tokenExpiry && Date.now() < _tokenExpiry;
  };

  /**
   * Return the current access token
   * @returns {string|null}
   */
  const getAccessToken = () => _accessToken;

  return { init, signIn, signOut, isSignedIn, getAccessToken };
})();

export default Auth;