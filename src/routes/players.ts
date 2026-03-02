import express from 'express';
import db from '../db/index.js';
import { authenticateToken } from './auth.js';

const router = express.Router();

router.use(authenticateToken);

router.get('/', (req: any, res) => {
  const userId = req.user.userId;
  const stmt = db.prepare('SELECT * FROM players WHERE user_id = ? ORDER BY first_name, last_name');
  const players = stmt.all(userId);
  res.json(players);
});

router.post('/', (req: any, res) => {
  const userId = req.user.userId;
  const { first_name, last_name } = req.body;

  if (!first_name || !last_name) {
    return res.status(400).json({ error: 'First name and last name are required' });
  }

  const stmt = db.prepare('INSERT INTO players (user_id, first_name, last_name) VALUES (?, ?, ?)');
  const info = stmt.run(userId, first_name, last_name);

  res.json({ id: info.lastInsertRowid, user_id: userId, first_name, last_name });
});

router.delete('/:id', (req: any, res) => {
  const userId = req.user.userId;
  const playerId = req.params.id;

  // Check if player exists and belongs to user
  const checkStmt = db.prepare('SELECT id FROM players WHERE id = ? AND user_id = ?');
  const player = checkStmt.get(playerId, userId);

  if (!player) {
    return res.status(404).json({ error: 'Player not found' });
  }

  // Delete player
  const stmt = db.prepare('DELETE FROM players WHERE id = ? AND user_id = ?');
  stmt.run(playerId, userId);

  res.json({ success: true });
});

export default router;
