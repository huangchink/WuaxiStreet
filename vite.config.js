import { defineConfig } from 'vite';
import { quoteReader } from './server/quotes.mjs';
import { createLeaderboardStore, handleLeaderboardHttp } from './server/leaderboard.mjs';

function quotesApiPlugin() {
  const readQuotes = quoteReader();
  const leaderboard = createLeaderboardStore();
  const middleware = async (req, res, next) => {
    const urlObj = new URL(req.url ?? '/', 'http://localhost');
    if (urlObj.pathname === '/api/leaderboard') {
      await handleLeaderboardHttp(req, res, leaderboard);
      return;
    }
    if (urlObj.pathname !== '/api/quotes') {
      next();
      return;
    }
    if (req.method !== 'GET') {
      res.statusCode = 405;
      res.setHeader('Allow', 'GET');
      res.end();
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const rawSyms = urlObj.searchParams.get('symbols');
    const rawMarket = urlObj.searchParams.get('market');
    const market = rawMarket === 'tw' ? 'tw' : 'us';
    const extra = rawSyms ? rawSyms.split(',').map(s => s.trim().toUpperCase()).filter(Boolean) : undefined;
    const result = (extra?.length || market !== 'us') ? await readQuotes(extra, market) : await readQuotes();
    res.statusCode = result ? 200 : 503;
    res.end(JSON.stringify(result ?? { available: false }));
  };

  return {
    name: 'night-desk-quotes-api',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [quotesApiPlugin()],
  server: {
    allowedHosts: true,
  },
  preview: {
    allowedHosts: true,
  },
  build: {
    emptyOutDir: false,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/game.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
});
