# Firebase RSVP setup

The website stores guest replies in Cloud Firestore. Guests can create a validated RSVP record without an account. Only the verified Google account allowlisted in `firestore.rules` can read the response list. There is no third-party worker or service-account key in the browser.

## One-time Firebase setup

1. Create a Firebase project at [Firebase Console](https://console.firebase.google.com/) and add a **Web app**. Copy its Web API key and project ID.
2. In **Build → Firestore Database**, create a Native mode database.
3. In **Build → Authentication → Sign-in method**, enable Google. In **Settings → Authorized domains**, add the website's deployed hostname and `localhost` for local development.
4. Add the Google OAuth web client ID to the site configuration. Its authorized JavaScript origins must include the deployed website origin and `http://localhost:5173` for local work.
5. Replace `YOUR_GOOGLE_ADMIN_EMAIL` in `firestore.rules` with the exact Google account email that should view the RSVP list. Publish these rules in **Firestore Database → Rules**.
6. Copy `.env.example` to `.env` and set `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, and `VITE_GOOGLE_CLIENT_ID`.
7. For GitHub Pages, add those same three values as repository **Actions variables**, then expose them to the Vite build in the Pages workflow and redeploy. Vite variables are public client configuration; restrict the Firebase API key by HTTP referrer in Google Cloud Console. Never put a service account key in the repository or frontend.

The admin response book is at `/#admin`. Submissions and admin reads are live only after the Firebase project, OAuth domain, and published Firestore rules are configured. The rules limit public writes to the RSVP collection and prevent edits/deletes; do not replace them with unrestricted test rules.
