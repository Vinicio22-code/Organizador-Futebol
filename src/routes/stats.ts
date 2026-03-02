import express from 'express';
import db from '../db/index.js';
import { authenticateToken } from './auth.js';

const router = express.Router();

router.use(authenticateToken);

// Get daily stats
router.get('/daily/:date', (req: any, res) => {
  const userId = req.user.userId;
  const date = req.params.date;

  const matchDayStmt = db.prepare('SELECT id FROM match_days WHERE user_id = ? AND date = ?');
  const matchDay = matchDayStmt.get(userId, date) as any;

  if (!matchDay) {
    return res.json({ topScorer: null, topAssist: null });
  }

  const dayId = matchDay.id;

  const topScorerStmt = db.prepare(`
    SELECT p.id, p.first_name, p.last_name, COUNT(g.id) as goals
    FROM goal_events g
    JOIN players p ON g.scorer_id = p.id
    JOIN matches m ON g.match_id = m.id
    WHERE m.match_day_id = ?
    GROUP BY p.id
    ORDER BY goals DESC
    LIMIT 1
  `);
  const topScorer = topScorerStmt.get(dayId);

  const topAssistStmt = db.prepare(`
    SELECT p.id, p.first_name, p.last_name, COUNT(g.id) as assists
    FROM goal_events g
    JOIN players p ON g.assist_id = p.id
    JOIN matches m ON g.match_id = m.id
    WHERE m.match_day_id = ? AND g.assist_id IS NOT NULL
    GROUP BY p.id
    ORDER BY assists DESC
    LIMIT 1
  `);
  const topAssist = topAssistStmt.get(dayId);

  res.json({ topScorer, topAssist });
});

export default router;
