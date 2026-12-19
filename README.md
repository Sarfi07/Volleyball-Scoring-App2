# Volleyball Studio 1.3 Cloud Edition

## Local mode (Ubuntu)
Install Node.js 22+, run `npm install`, `npm test`, `npm start`. Open http://localhost:3000 and use http://localhost:3000/overlay.html in OBS (1280x720, 30 FPS). Phones on the same trusted LAN can use the laptop's private IPv4 address (hostname -I). Local mode retains JSON persistence and Socket.IO; it does not require Supabase or internet after installation. It is a separate match store, not an automatic offline replica of cloud matches. Do not expose the local server to the public internet.

## Cloud setup
1. Create a Supabase project at https://supabase.com/dashboard. In SQL Editor run cloud/schema.sql once on a fresh project.
2. In Authentication enable email/password. Set the site URL to your eventual Vercel HTTPS domain and configure allowed redirect URLs. Register accounts and confirm email if required.
3. Push this project directory to a private GitHub repository (do not commit secrets). Import it into Vercel, framework Other, Node 22, root directory containing package.json. vercel.json configures the static output and API functions.
4. Set environment variables SUPABASE_URL (project URL), SUPABASE_ANON_KEY (legacy anon key or publishable key), SUPABASE_SERVICE_ROLE_KEY (legacy service_role key). The last is server-only; never expose it in frontend code. Redeploy.
5. Open the deployed root URL. Register/sign in, then Create match. Bookmark the resulting /?match=UUID URL. The overlay link is /overlay.html?match=UUID. Use it as an OBS Browser Source, 1280x720, 30 FPS.
6. Other operators register and send their user UUID (shown in account panel). Owner opens the match and selects Assign role, enters UUID and scorer, graphics or viewer. Share match link. Owner can perform all actions; scorer handles points, serve, timeout, next and undo; graphics handles graphics, ads, branding and logos; viewer is read-only. Overlay and score state are public, not confidential. UI controls are not hidden by role; API rejects unauthorized actions.
7. For each new independent match use Create match. Start new match in the existing scoring panel resets that match ID. Cloud and local matches are independent; no automatic migration or merge.

## Reliability and testing
Cloud uses server-side scoring, optimistic version checks, Supabase Realtime notifications and a 2-second polling fallback. A conflicting or failed action is not automatically replayed; check the displayed score before retrying. On loss of connectivity the cloud overlay retains last known state. Cloud requires internet, including CDN access for Supabase JS. Local mode is the offline alternative. Logo files are resized by existing UI and uploaded to a public bucket; old files are not garbage-collected. Public state is readable by anyone; match UUID is not authentication. Realtime delivery with column grants must be verified on the deployed project; polling is the fallback. Cloud history grows with actions; intended for small tournaments. No production load/security audit or live deployment has been performed.

Run npm test for engine and role tests. Test sign-in, role rejection, two simultaneous scorers, refresh, logo uploads, timeout expiration, reconnect, OBS rendering and all graphics on a staging match before use. Vercel and Supabase plan limits and commercial-use terms apply.
