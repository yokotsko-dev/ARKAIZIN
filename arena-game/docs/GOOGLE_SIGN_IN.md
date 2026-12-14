# Google Sign-In setup (local Node server)

The old username/password registration and login endpoints have been removed. Google is the only account sign-in method; Guest Mode remains available for local/offline play.

## Configure Google

1. Create a project in Google Cloud Console.
2. Configure the OAuth consent screen for the app.
3. Create an OAuth Client ID with application type **Web application**.
4. Add the exact game origin to **Authorized JavaScript origins** (for local testing, `http://localhost:3000`). Add the eventual production game origin after deployment.
5. Copy the **Client ID** (not a client secret).
6. Set `GOOGLE_CLIENT_ID` in the server environment before starting the game.

For Windows Command Prompt, for the current terminal session:

```bat
set GOOGLE_CLIENT_ID=YOUR_WEB_CLIENT_ID
npm start
```

For PowerShell:

```powershell
$env:GOOGLE_CLIENT_ID="YOUR_WEB_CLIENT_ID"
npm start
```

The browser receives only the public Client ID. The backend verifies the signed Google ID token and then creates its own game session. The stable Google `sub` claim is used to identify the account; email matching is not used to merge accounts.

## Current scope

This enables Google-only authentication in the existing Node.js development server. It does not yet deploy the game to Cloudflare or move SQLite data to D1. Those are separate migration steps. Do not claim production hosting is ready until the Cloudflare Worker, D1, and multiplayer Durable Object migrations have been implemented and tested.
