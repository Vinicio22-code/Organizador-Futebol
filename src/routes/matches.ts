import express from 'express';
import db from '../db/index.js';
import { authenticateToken } from './auth.js';

const router = express.Router();

router.use(authenticateToken);

// Get match days
router.get('/days', (req: any, res) => {
  const userId = req.user.userId;
  const stmt = db.prepare(`
    SELECT DISTINCT md.* 
    FROM match_days md
    JOIN matches m ON md.id = m.match_day_id
    WHERE md.user_id = ? 
    ORDER BY md.date DESC
  `);
  res.json(stmt.all(userId));
});

// Create match day
router.post('/days', (req: any, res) => {
  const userId = req.user.userId;
  const { date } = req.body;

  if (!date) return res.status(400).json({ error: 'Date is required' });

  // Check if exists
  const checkStmt = db.prepare('SELECT * FROM match_days WHERE user_id = ? AND date = ?');
  let matchDay = checkStmt.get(userId, date) as any;

  if (!matchDay) {
    const insertStmt = db.prepare('INSERT INTO match_days (user_id, date) VALUES (?, ?)');
    const info = insertStmt.run(userId, date);
    matchDay = { id: info.lastInsertRowid, user_id: userId, date };
  }

  res.json(matchDay);
});

// Get matches for a day
router.get('/days/:dayId/matches', (req: any, res) => {
  const userId = req.user.userId;
  const dayId = req.params.dayId;

  // Verify ownership
  const checkStmt = db.prepare('SELECT id FROM match_days WHERE id = ? AND user_id = ?');
  if (!checkStmt.get(dayId, userId)) {
    return res.status(404).json({ error: 'Match day not found' });
  }

  const stmt = db.prepare('SELECT * FROM matches WHERE match_day_id = ? ORDER BY start_time');
  const matches = stmt.all(dayId);
  res.json(matches);
});

// Create match
router.post('/days/:dayId/matches', (req: any, res) => {
  const userId = req.user.userId;
  const dayId = req.params.dayId;
  const { start_time, duration_minutes, players_per_team, color_team_a, color_team_b, participants } = req.body;

  // Verify ownership
  const checkStmt = db.prepare('SELECT id FROM match_days WHERE id = ? AND user_id = ?');
  if (!checkStmt.get(dayId, userId)) {
    return res.status(404).json({ error: 'Match day not found' });
  }

  if (!participants || participants.length !== players_per_team * 2) {
    return res.status(400).json({ error: 'Invalid number of participants' });
  }

  const insertMatchStmt = db.prepare(`
    INSERT INTO matches (match_day_id, start_time, duration_minutes, players_per_team, color_team_a, color_team_b, status, time_left_seconds)
    VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
  `);

  const insertParticipantStmt = db.prepare(`
    INSERT INTO participants (match_id, player_id, team) VALUES (?, ?, ?)
  `);

  const transaction = db.transaction(() => {
    const info = insertMatchStmt.run(dayId, start_time, duration_minutes, players_per_team, color_team_a, color_team_b, duration_minutes * 60);
    const matchId = info.lastInsertRowid;

    for (const p of participants) {
      insertParticipantStmt.run(matchId, p.player_id, p.team);
    }

    return matchId;
  });

  try {
    const matchId = transaction();
    res.json({ id: matchId, match_day_id: dayId, start_time, duration_minutes, players_per_team, color_team_a, color_team_b, status: 'pending' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create match' });
  }
});

// Get match details
router.get('/:id', (req: any, res) => {
  const userId = req.user.userId;
  const matchId = req.params.id;

  const matchStmt = db.prepare(`
    SELECT m.* FROM matches m
    JOIN match_days md ON m.match_day_id = md.id
    WHERE m.id = ? AND md.user_id = ?
  `);
  const match = matchStmt.get(matchId, userId) as any;

  if (!match) return res.status(404).json({ error: 'Match not found' });

  const participantsStmt = db.prepare(`
    SELECT p.id as participant_id, p.team, pl.id as player_id, pl.first_name, pl.last_name
    FROM participants p
    JOIN players pl ON p.player_id = pl.id
    WHERE p.match_id = ?
  `);
  const participants = participantsStmt.all(matchId);

  const goalsStmt = db.prepare(`
    SELECT * FROM goal_events WHERE match_id = ? ORDER BY minute ASC, timestamp ASC
  `);
  const goals = goalsStmt.all(matchId);

  res.json({ ...match, participants, goals });
});

// Update match status
router.patch('/:id/status', (req: any, res) => {
  const userId = req.user.userId;
  const matchId = req.params.id;
  const { status, time_left_seconds } = req.body;

  const matchStmt = db.prepare(`
    SELECT m.id FROM matches m
    JOIN match_days md ON m.match_day_id = md.id
    WHERE m.id = ? AND md.user_id = ?
  `);
  if (!matchStmt.get(matchId, userId)) return res.status(404).json({ error: 'Match not found' });

  if (time_left_seconds !== undefined) {
    const updateStmt = db.prepare('UPDATE matches SET status = ?, time_left_seconds = ? WHERE id = ?');
    updateStmt.run(status, time_left_seconds, matchId);
  } else {
    const updateStmt = db.prepare('UPDATE matches SET status = ? WHERE id = ?');
    updateStmt.run(status, matchId);
  }

  res.json({ success: true });
});

// Update match time
router.patch('/:id/time', (req: any, res) => {
  const userId = req.user.userId;
  const matchId = req.params.id;
  const { time_left_seconds } = req.body;

  const matchStmt = db.prepare(`
    SELECT m.id FROM matches m
    JOIN match_days md ON m.match_day_id = md.id
    WHERE m.id = ? AND md.user_id = ?
  `);
  if (!matchStmt.get(matchId, userId)) return res.status(404).json({ error: 'Match not found' });

  const updateStmt = db.prepare('UPDATE matches SET time_left_seconds = ? WHERE id = ?');
  updateStmt.run(time_left_seconds, matchId);

  res.json({ success: true });
});

// Delete match
router.delete('/:id', (req: any, res) => {
  const userId = req.user.userId;
  const matchId = req.params.id;

  const matchStmt = db.prepare(`
    SELECT m.id FROM matches m
    JOIN match_days md ON m.match_day_id = md.id
    WHERE m.id = ? AND md.user_id = ?
  `);
  if (!matchStmt.get(matchId, userId)) return res.status(404).json({ error: 'Match not found' });

  const transaction = db.transaction(() => {
    db.prepare('DELETE FROM participants WHERE match_id = ?').run(matchId);
    db.prepare('DELETE FROM goal_events WHERE match_id = ?').run(matchId);
    db.prepare('DELETE FROM matches WHERE id = ?').run(matchId);
  });

  try {
    transaction();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete match' });
  }
});

// Add goal
router.post('/:id/goals', (req: any, res) => {
  const userId = req.user.userId;
  const matchId = req.params.id;
  const { scorer_id, assist_id, minute, team } = req.body;

  const matchStmt = db.prepare(`
    SELECT m.id FROM matches m
    JOIN match_days md ON m.match_day_id = md.id
    WHERE m.id = ? AND md.user_id = ?
  `);
  if (!matchStmt.get(matchId, userId)) return res.status(404).json({ error: 'Match not found' });

  const insertStmt = db.prepare(`
    INSERT INTO goal_events (match_id, scorer_id, assist_id, minute, timestamp, team)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const info = insertStmt.run(matchId, scorer_id, assist_id || null, minute, new Date().toISOString(), team);

  res.json({ id: info.lastInsertRowid, match_id: matchId, scorer_id, assist_id, minute, team });
});

// Delete goal
router.delete('/:id/goals/:goalId', (req: any, res) => {
  const userId = req.user.userId;
  const matchId = req.params.id;
  const goalId = req.params.goalId;

  const matchStmt = db.prepare(`
    SELECT m.id FROM matches m
    JOIN match_days md ON m.match_day_id = md.id
    WHERE m.id = ? AND md.user_id = ?
  `);
  if (!matchStmt.get(matchId, userId)) return res.status(404).json({ error: 'Match not found' });

  const deleteStmt = db.prepare('DELETE FROM goal_events WHERE id = ? AND match_id = ?');
  deleteStmt.run(goalId, matchId);

  res.json({ success: true });
});

// Update goal
router.put('/:id/goals/:goalId', (req: any, res) => {
  const userId = req.user.userId;
  const matchId = req.params.id;
  const goalId = req.params.goalId;
  const { scorer_id, assist_id } = req.body;

  const matchStmt = db.prepare(`
    SELECT m.id FROM matches m
    JOIN match_days md ON m.match_day_id = md.id
    WHERE m.id = ? AND md.user_id = ?
  `);
  if (!matchStmt.get(matchId, userId)) return res.status(404).json({ error: 'Match not found' });

  const updateStmt = db.prepare('UPDATE goal_events SET scorer_id = ?, assist_id = ? WHERE id = ? AND match_id = ?');
  updateStmt.run(scorer_id, assist_id || null, goalId, matchId);

  res.json({ success: true });
});

export default router;
