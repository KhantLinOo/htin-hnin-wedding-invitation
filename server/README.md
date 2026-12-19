# RSVP service and private guest list

The site calls a Cloudflare Worker, which writes responses to a Google Sheet. The `/#admin` page uses Google Identity Services; the Worker validates the Google ID token signature and only returns guest data to the email configured as `ADMIN_EMAIL`. Secrets never go in the website bundle.

## One-time setup

1. Create a Google Sheet and add a tab named `RSVPs`. Put these headers in row 1, in order: `Submitted at`, `Guest name`, `Email`, `Phone`, `Guests`, `Attendance`, `Meal`, `Message`, `Language`.
2. In Google Cloud, enable the Google Sheets API. Create a service account and a Web application OAuth client. Add the deployed GitHub Pages origin (for example `https://khantlinoo.github.io`) and `http://localhost:5173` as authorized JavaScript origins for the OAuth client.
3. Share the sheet with the service account email as an Editor. Copy the spreadsheet ID from its URL.
4. Set `GOOGLE_CLIENT_ID`, `ADMIN_EMAIL`, `SHEET_ID`, and `ALLOWED_ORIGINS` in `server/wrangler.toml`. Use comma-separated origins, without trailing slashes. Set the private key JSON as a Worker secret; never add it to this repository:

   ```sh
   cd server
   npx wrangler secret put GOOGLE_SERVICE_ACCOUNT
   npx wrangler deploy
   ```

   Paste the complete service account JSON when Wrangler prompts. The Worker needs the service account's `client_email` and `private_key` fields.
5. Set the website's `VITE_RSVP_ENDPOINT` to the Worker base URL and `VITE_GOOGLE_CLIENT_ID` to the same OAuth client ID. For a local preview, put them in the workspace `.env` file. For GitHub Pages, set them in the repository's Actions variables and use them in the Pages build workflow; rebuild and redeploy after changing them.
6. Open `https://<site-origin>/<repo-path>/#admin`, choose **Sign in with Google**, and review replies. The Worker checks the ID token and the exact `ADMIN_EMAIL` allowlist before reading the sheet.

Guest submissions support both attendance choices. The admin list is newest first. If the Worker or its environment is not configured, the RSVP form shows an error and does not claim that a response was saved.
