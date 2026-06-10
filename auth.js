/**
 * auth.js
 * Authentification Google OAuth 2.0
 * Gère Search Console + Analytics (scopes combinés)
 */

import CONFIG from './config.js';

const Auth = (() => {
  let _tokenClient  = null;
  let _accessToken  = null;
  let _tokenExpiry  = null;
  let _onAuthCallback = null;
  let _gapiReady    = false;
  let _gisReady     = false;

  const _initGapiClient = async () => {
    await new Promise((resolve, reject) => {
      gapi.load('client', { callback: resolve, onerror: reject });
    });
    await gapi.client.init({
      apiKey: CONFIG.GOOGLE_API_KEY,
      discoveryDocs: [CONFIG.DISCOVERY_DOC],
    });
    _gapiReady = true;
    console.log('[Auth] GAPI initialisé');
    _checkBothReady();
  };

  const _initGisClient = () => {
    _tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: CONFIG.GOOGLE_CLIENT_ID,
      // Scopes Search Console + Analytics réunis
      scope: CONFIG.SCOPES,
      callback: _handleTokenResponse,
    });
    _gisReady = true;
    console.log('[Auth] GIS initialisé');
    _checkBothReady();
  };

  const _checkBothReady = () => {
    if (_gapiReady && _gisReady) {
      document.dispatchEvent(new CustomEvent('auth:ready'));
    }
  };

  const _handleTokenResponse = (response) => {
    if (response.error) {
      document.dispatchEvent(new CustomEvent('auth:error', {
        detail: { message: _getErrorMessage(response.error) }
      }));
      return;
    }
    _accessToken = response.access_token;
    _tokenExpiry = Date.now() + (response.expires_in * 1000);
    gapi.client.setToken({ access_token: _accessToken });
    console.log('[Auth] Connecté, token valide', response.expires_in, 's');
    if (_onAuthCallback) _onAuthCallback(_accessToken);
    document.dispatchEvent(new CustomEvent('auth:success', { detail: { token: _accessToken } }));
  };

  const _getErrorMessage = (code) => {
    const msgs = {
      'access_denied': 'Accès refusé. Veuillez autoriser l\'accès à Search Console et Analytics.',
      'invalid_client': 'Client ID invalide. Vérifiez config.js.',
      'redirect_uri_mismatch': 'Origine non autorisée. Ajoutez votre URL dans Google Cloud Console.',
      'invalid_scope': 'Scope invalide. Vérifiez les permissions dans Google Cloud Console.',
    };
    return msgs[code] || `Erreur d'authentification : ${code}`;
  };

  const init = (onAuthSuccess) => {
    _onAuthCallback = onAuthSuccess;
    _initGapiClient().catch(err => {
      console.error('[Auth] Erreur GAPI:', err);
      document.dispatchEvent(new CustomEvent('auth:error', {
        detail: { message: 'Impossible de charger l\'API Google. Vérifiez votre clé API.' }
      }));
    });
    _initGisClient();
  };

  const signIn = () => {
    if (!_tokenClient) return;
    if (_accessToken && _tokenExpiry && Date.now() < _tokenExpiry) {
      if (_onAuthCallback) _onAuthCallback(_accessToken);
      return;
    }
    _tokenClient.requestAccessToken({ prompt: 'consent' });
  };

  const signOut = () => {
    if (_accessToken) google.accounts.oauth2.revoke(_accessToken, () => {});
    _accessToken = null;
    _tokenExpiry = null;
    gapi.client.setToken(null);
    document.dispatchEvent(new CustomEvent('auth:signout'));
  };

  const isSignedIn  = () => !!_accessToken && _tokenExpiry && Date.now() < _tokenExpiry;
  const getAccessToken = () => _accessToken;

  return { init, signIn, signOut, isSignedIn, getAccessToken };
})();

export default Auth;
