# SEO Report Generator

Générateur automatique de rapports SEO à partir des données **Google Search Console**.

---

## Structure du projet

```
seo-report-app/
├── index.html          # Interface principale
├── styles.css          # Feuille de styles
├── config.js           # Configuration Google Cloud
├── app.js              # Orchestrateur principal
├── auth.js             # Authentification OAuth 2.0
├── searchConsole.js    # Appels API Search Console
├── reportGenerator.js  # Rendu HTML du rapport
└── pdfGenerator.js     # Export PDF (jsPDF)
```

---

## Installation rapide

### 1. Configurer Google Cloud

Suivez le guide détaillé dans `config.js` (commentaires en tête de fichier).

Résumé :

1. Créez un projet sur [console.cloud.google.com](https://console.cloud.google.com)
2. Activez **Google Search Console API**
3. Créez un écran de consentement OAuth (type "Externe")
   - Ajoutez le scope : `https://www.googleapis.com/auth/webmasters.readonly`
4. Créez un **ID client OAuth 2.0** (Application Web)
   - Origines autorisées : `http://localhost:8080`
   - URI de redirection : `http://localhost:8080`
5. Créez une **clé API**

### 2. Configurer l'application

Ouvrez `config.js` et remplacez :

```js
GOOGLE_CLIENT_ID: 'VOTRE_CLIENT_ID.apps.googleusercontent.com',
GOOGLE_API_KEY:   'VOTRE_API_KEY',
```

### 3. Lancer un serveur local

**Python 3 (recommandé) :**
```bash
cd seo-report-app
python3 -m http.server 8080
```

**Node.js :**
```bash
npx serve . -p 8080
```

**VS Code :**
Installez l'extension *Live Server* → clic droit sur `index.html` → *Open with Live Server*

### 4. Ouvrir l'application

→ [http://localhost:8080](http://localhost:8080)

> ⚠️ Ne jamais ouvrir `index.html` directement via `file://` — Google OAuth ne fonctionne qu'avec un serveur HTTP.

---

## Utilisation

1. Cliquez **Se connecter avec Google**
2. Autorisez l'accès Search Console dans la popup
3. Sélectionnez votre propriété dans la liste déroulante
4. Choisissez la période d'analyse (par défaut : les 28 derniers jours)
5. Cliquez **Générer le rapport**
6. Téléchargez le rapport en **PDF** ou exportez les données brutes en **JSON**

---

## Données générées

| Section | Contenu |
|---------|---------|
| Vue d'ensemble | Clics, impressions, CTR, position moyenne |
| Comparaison | Évolution vs période précédente équivalente |
| Top 20 requêtes | Requête, clics, impressions, CTR, position |
| Top 20 pages | URL, clics, impressions, CTR, position |
| Géographie | Répartition par pays |
| Appareils | Desktop / Mobile / Tablette |
| Conclusion | Analyse automatique textuelle |

---

## Technologies utilisées

- HTML5 / CSS3 / JavaScript Vanilla (ES6 modules)
- Google Identity Services (OAuth 2.0)
- Google API Client (GAPI)
- Google Search Console API v3
- jsPDF + jsPDF-AutoTable (chargés dynamiquement depuis CDN pour l'export PDF)

---

## Notes

- Les données Search Console ont un délai d'environ **2 à 3 jours**. La date de fin par défaut est donc fixée à aujourd'hui − 3 jours.
- En mode "Test" sur Google Cloud, seuls les utilisateurs explicitement ajoutés comme testeurs peuvent se connecter.
- Pour passer en production (accès à tous), vous devrez soumettre l'application à la vérification Google.
