# Amazona frontend

Use Node.js 24 and npm. The React application runs with Vite and retains the existing Redux store and styles.

From this directory, run `npm ci`, then `npm start`. The development server uses port 3000. The backend must be available on port 5000. The Vite proxy handles API, support chat and upload requests.

Run `npm test` for the Vitest suite or `npm run build` to generate the production bundle in `build/`. The Express server serves that bundle in production.

See [deployment and verification](../DEPLOYMENT.md) for environment variables and operational checks.
