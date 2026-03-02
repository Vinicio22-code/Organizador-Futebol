import express from 'express';
import { createServer as createViteServer } from 'vite';
import authRoutes from './src/routes/auth.js';
import playersRoutes from './src/routes/players.js';
import matchesRoutes from './src/routes/matches.js';
import statsRoutes from './src/routes/stats.js';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/players', playersRoutes);
  app.use('/api/matches', matchesRoutes);
  app.use('/api/stats', statsRoutes);

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
    app.get('*', (req, res) => {
      res.sendFile('dist/index.html', { root: '.' });
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
