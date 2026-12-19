# Firebase RSVP setup

The RSVP form stores replies in Cloud Firestore project `weddingapps-dd588` (region `asia-southeast3`, Bangkok). Public guests can create a validated RSVP record; only the verified Google account `khantlynn2012@gmail.com` can read the response list. Updates and deletes are denied.

The Firebase project, standard Firestore database, Google Authentication provider, GitHub Pages auth domain, and restricted Firestore rules have been configured. The production Google OAuth web client is authorized for `https://khantlinoo.github.io`; Firebase Auth also allows the site domain.

## Deployment configuration

The GitHub Actions workflow builds the Vite app and deploys `dist` to GitHub Pages. It reads the public Firebase web app configuration from repository Actions variables:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_GOOGLE_CLIENT_ID`

These values are public client configuration, not server credentials. The Firebase API key should be restricted to the invitation's web origins and the Firebase Authentication and Firestore APIs in Google Cloud Console. Never put a service account key in the repository or frontend.

For local development, copy `.env.example` to `.env`. Guest submissions are available on the invitation page; the private admin response book is at `/#admin`.
