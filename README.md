# Description:
- This is a locally-hosted web app that provides an alternative UI for sorting YouTube playlists.

# Setup: 
- Follow Step 1 in the [YouTube API JS Quickstart Guide](https://developers.google.com/youtube/v3/quickstart/js)
  - Note down your Client ID
  - Make sure to also fill out your APIs & Services > Credentials > Branding, Audience, and Data Access pages.
    - Add the YouTube scopes in your Data Access page.
- Replace the `clientId` in `PlaylistOrganizer` in `src/scripts/index.js` with your own Client ID.
- Run `npm install`
- Run `live-server --host=localhost --port=8000`