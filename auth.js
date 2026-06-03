/**
 * auth.js
 * Gestion de l'authentification Google OAuth 2.0
 * Utilise la bibliothèque Google Identity Services (GIS)
 */

import CONFIG from './config.js';

/**
 * Module d'authentification — pattern module révélateur
 */
const Auth = (() => {
  // ─── État interne ──────────────────────────────────────────────────────────
  let _tokenClient = null;     // Client de token GIS
  let _accessToken = null;     // Token d'accès courant
  let _tokenExpiry = null;     // Timestamp d'expiration du token
  let _onAuthCallback = null;  // Callback appelé après authentification réussie
  let _gapiReady = false;      // État de chargement de gapi
  let _gisReady = false;       // État de chargement de GIS

  // ─── Initialisation ────────────────────────────────────────────────────────

  /**
   * Initialise le client GAPI (Google API Client)
   * Charge le discovery doc de Search Console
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
    console.log('[Auth] GAPI client initialisé');
    _checkBothReady();
  };

  /**
   * Initialise le client OAuth 2.0 via Google Identity Services
   * Utilise le flux "Authorization Code" avec popup
   */
  const _initGisClient = () => {
    _tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: CONFIG.GOOGLE_CLIENT_ID,
      scope: CONFIG.SCOPES,
      callback: _handleTokenResponse,
    });

    _gisReady = true;
    console.log('[Auth] GIS client initialisé');
    _checkBothReady();
  };

  /**
   * Vérifie si les deux clients sont prêts et signale l'application
   */
  const _checkBothReady = () => {
    if (_gapiReady && _gisReady) {
      console.log('[Auth] Les deux clients sont prêts');
      document.dispatchEvent(new CustomEvent('auth:ready'));
    }
  };

  /**
   * Traite la réponse du token OAuth
   * @param {Object} response - Réponse de Google Identity Services
   */
  const _handleTokenResponse = (response) => {
    if (response.error) {
      console.error('[Auth] Erreur token:', response.error);
      document.dispatchEvent(new CustomEvent('auth:error', {
        detail: { message: _getErrorMessage(response.error) }
      }));
      return;
    }

    // Stocker le token et son expiration
    _accessToken = response.access_token;
    _tokenExpiry = Date.now() + (response.expires_in * 1000);

    // Appliquer le token au client GAPI
    gapi.client.setToken({ access_token: _accessToken });

    console.log('[Auth] Authentification réussie, token valide pour', response.expires_in, 'secondes');

    // Notifier l'application
    if (_onAuthCallback) {
      _onAuthCallback(_accessToken);
    }

    document.dispatchEvent(new CustomEvent('auth:success', {
      detail: { token: _accessToken }
    }));
  };

  /**
   * Traduit les codes d'erreur OAuth en messages lisibles
   * @param {string} errorCode - Code d'erreur OAuth
   * @returns {string} Message d'erreur en français
   */
  const _getErrorMessage = (errorCode) => {
    const messages = {
      'access_denied': 'Accès refusé. Veuillez autoriser l\'accès à Search Console.',
      'invalid_client': 'Client ID invalide. Vérifiez votre configuration dans config.js.',
      'redirect_uri_mismatch': 'URI de redirection non autorisée. Ajoutez localhost à Google Cloud Console.',
      'invalid_scope': 'Scope invalide. Vérifiez les permissions configurées.',
    };
    return messages[errorCode] || `Erreur d'authentification: ${errorCode}`;
  };

  // ─── API publique ──────────────────────────────────────────────────────────

  /**
   * Initialise les deux clients Google (GAPI + GIS)
   * Doit être appelé une fois que les scripts Google sont chargés
   * @param {Function} onAuthSuccess - Callback appelé après connexion réussie
   */
  const init = (onAuthSuccess) => {
    _onAuthCallback = onAuthSuccess;

    // Initialiser GAPI et GIS en parallèle
    _initGapiClient().catch(err => {
      console.error('[Auth] Erreur init GAPI:', err);
      document.dispatchEvent(new CustomEvent('auth:error', {
        detail: { message: 'Impossible de charger la bibliothèque Google API. Vérifiez votre clé API.' }
      }));
    });

    _initGisClient();
  };

  /**
   * Déclenche le flux de connexion Google OAuth
   * Ouvre une popup de sélection de compte Google
   */
  const signIn = () => {
    if (!_tokenClient) {
      console.error('[Auth] Token client non initialisé');
      return;
    }

    // Si un token valide existe déjà, le réutiliser directement
    if (_accessToken && _tokenExpiry && Date.now() < _tokenExpiry) {
      console.log('[Auth] Token existant réutilisé');
      if (_onAuthCallback) _onAuthCallback(_accessToken);
      return;
    }

    // Demander un nouveau token
    _tokenClient.requestAccessToken({ prompt: 'consent' });
  };

  /**
   * Déconnecte l'utilisateur et révoque le token
   */
  const signOut = () => {
    if (_accessToken) {
      google.accounts.oauth2.revoke(_accessToken, () => {
        console.log('[Auth] Token révoqué');
      });
    }

    _accessToken = null;
    _tokenExpiry = null;
    gapi.client.setToken(null);

    document.dispatchEvent(new CustomEvent('auth:signout'));
    console.log('[Auth] Déconnexion effectuée');
  };

  /**
   * Vérifie si l'utilisateur est connecté avec un token valide
   * @returns {boolean}
   */
  const isSignedIn = () => {
    return !!_accessToken && _tokenExpiry && Date.now() < _tokenExpiry;
  };

  /**
   * Retourne le token d'accès courant
   * @returns {string|null}
   */
  const getAccessToken = () => _accessToken;

  return { init, signIn, signOut, isSignedIn, getAccessToken };
})();

export default Auth;
