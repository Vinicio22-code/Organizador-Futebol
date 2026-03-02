import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { fetchWithAuth } from '../lib/api';
import { Play, Pause, Plus, AlertCircle, CheckCircle2, Trash2, History, X, Edit2 } from 'lucide-react';
import { clsx } from 'clsx';

interface Player {
  id: number;
  first_name: string;
  last_name: string;
}

interface Participant {
  participant_id: number;
  team: 'A' | 'B';
  player_id: number;
  first_name: string;
  last_name: string;
}

interface Goal {
  id: number;
  scorer_id: number;
  assist_id: number | null;
  minute: number;
  team: 'A' | 'B';
}

interface Match {
  id: number;
  start_time: string;
  duration_minutes: number;
  time_left_seconds: number | null;
  color_team_a: string;
  color_team_b: string;
  status: string;
  participants: Participant[];
  goals: Goal[];
}

export default function Match() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  
  const [match, setMatch] = useState<Match | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Timer state
  const [timeLeft, setTimeLeft] = useState(0); // in seconds
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedMinutes, setElapsedMinutes] = useState(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Goal modal state
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [goalTeam, setGoalTeam] = useState<'A' | 'B' | null>(null);
  const [scorerId, setScorerId] = useState<number | ''>('');
  const [assistId, setAssistId] = useState<number | ''>('');
  const [editingGoalId, setEditingGoalId] = useState<number | null>(null);

  // Confirm dialog state
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({ isOpen: false, title: '', message: '', onConfirm: () => {} });

  const confirmAction = (title: string, message: string, onConfirm: () => void) => {
    setConfirmDialog({ isOpen: true, title, message, onConfirm });
  };

  useEffect(() => {
    loadMatch();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [id]);

  useEffect(() => {
    if (isRunning && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            setIsRunning(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (!isRunning && timerRef.current) {
      clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRunning, timeLeft]);

  // Sync time to backend
  useEffect(() => {
    if (isRunning && timeLeft > 0 && timeLeft % 5 === 0) {
      fetchWithAuth(`/matches/${id}/time`, {
        method: 'PATCH',
        body: JSON.stringify({ time_left_seconds: timeLeft }),
      }).catch(console.error);
    }
  }, [timeLeft, isRunning, id]);

  // Calculate elapsed minutes based on duration and timeLeft
  useEffect(() => {
    if (match) {
      const totalSeconds = match.duration_minutes * 60;
      const elapsedSeconds = totalSeconds - timeLeft;
      setElapsedMinutes(Math.floor(elapsedSeconds / 60));
    }
  }, [timeLeft, match]);

  const loadMatch = async () => {
    try {
      const data = await fetchWithAuth(`/matches/${id}`);
      setMatch(data);
      if (data.status === 'pending') {
        setTimeLeft(data.duration_minutes * 60);
      } else if (data.status === 'in_progress' || data.status === 'paused') {
        setTimeLeft(data.time_left_seconds != null ? data.time_left_seconds : data.duration_minutes * 60);
      } else {
        setTimeLeft(0);
      }
    } catch (err: any) {
      setError('Erro ao carregar partida');
    } finally {
      setLoading(false);
    }
  };

  const updateMatchStatus = async (status: string, time_left_seconds?: number) => {
    try {
      await fetchWithAuth(`/matches/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, time_left_seconds }),
      });
      setMatch((prev) => prev ? { ...prev, status, time_left_seconds: time_left_seconds ?? prev.time_left_seconds } : null);
    } catch (err) {
      console.error('Failed to update status');
    }
  };

  const handleStartPause = () => {
    if (!match) return;
    
    if (match.status === 'pending') {
      updateMatchStatus('in_progress', timeLeft);
    } else if (isRunning) {
      // Pausing
      fetchWithAuth(`/matches/${id}/time`, {
        method: 'PATCH',
        body: JSON.stringify({ time_left_seconds: timeLeft }),
      }).catch(console.error);
    }
    
    setIsRunning(!isRunning);
  };

  const handleFinish = () => {
    confirmAction('Encerrar Partida', 'Tem certeza que deseja encerrar a partida?', () => {
      setIsRunning(false);
      setTimeLeft(0);
      updateMatchStatus('finished', 0);
    });
  };

  const handleCancelMatch = () => {
    confirmAction('Cancelar Partida', 'Tem certeza que deseja cancelar esta partida?', () => {
      setIsRunning(false);
      setTimeLeft(0);
      updateMatchStatus('cancelled', 0);
      navigate('/');
    });
  };

  const handleAddExtraTime = (minutes: number) => {
    setTimeLeft((prev) => prev + minutes * 60);
  };

  const handleOpenGoalModal = (team: 'A' | 'B', goal?: Goal) => {
    setGoalTeam(team);
    if (goal) {
      setEditingGoalId(goal.id);
      setScorerId(goal.scorer_id);
      setAssistId(goal.assist_id || '');
    } else {
      setEditingGoalId(null);
      setScorerId('');
      setAssistId('');
    }
    setShowGoalModal(true);
  };

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!match || !goalTeam || !scorerId) return;

    try {
      if (editingGoalId) {
        await fetchWithAuth(`/matches/${id}/goals/${editingGoalId}`, {
          method: 'PUT',
          body: JSON.stringify({
            scorer_id: Number(scorerId),
            assist_id: assistId ? Number(assistId) : null,
          }),
        });

        setMatch((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            goals: prev.goals.map(g => g.id === editingGoalId ? {
              ...g,
              scorer_id: Number(scorerId),
              assist_id: assistId ? Number(assistId) : null,
            } : g),
          };
        });
      } else {
        const newGoal = await fetchWithAuth(`/matches/${id}/goals`, {
          method: 'POST',
          body: JSON.stringify({
            scorer_id: Number(scorerId),
            assist_id: assistId ? Number(assistId) : null,
            minute: elapsedMinutes,
            team: goalTeam,
          }),
        });

        setMatch((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            goals: [...prev.goals, newGoal],
          };
        });
      }
      setShowGoalModal(false);
      setEditingGoalId(null);
    } catch (err) {
      alert('Erro ao salvar gol');
    }
  };

  const handleDeleteGoal = async (goalId: number) => {
    confirmAction('Remover Gol', 'Tem certeza que deseja remover este gol?', async () => {
      try {
        await fetchWithAuth(`/matches/${id}/goals/${goalId}`, {
          method: 'DELETE',
        });
        setMatch((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            goals: prev.goals.filter(g => g.id !== goalId),
          };
        });
      } catch (err) {
        alert('Erro ao remover gol');
      }
    });
  };

  if (loading) return <div className="p-8 text-center text-zinc-500">Carregando...</div>;
  if (error || !match) return <div className="p-8 text-center text-red-500">{error || 'Partida não encontrada'}</div>;

  const teamAGoals = match.goals.filter((g) => g.team === 'A').length;
  const teamBGoals = match.goals.filter((g) => g.team === 'B').length;
  
  const teamAPlayers = match.participants.filter((p) => p.team === 'A');
  const teamBPlayers = match.participants.filter((p) => p.team === 'B');

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header / Timer */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 text-center shadow-xl">
        <div className="text-6xl font-mono font-bold tracking-tighter text-zinc-100 mb-6 font-variant-numeric">
          {formatTime(timeLeft)}
        </div>
        
        {match.status !== 'finished' ? (
          <div className="flex flex-col gap-4">
            <div className="flex justify-center gap-3">
              <button
                onClick={handleStartPause}
                className={clsx(
                  "flex items-center justify-center gap-2 px-8 py-4 rounded-2xl font-bold text-lg transition-all shadow-lg",
                  isRunning 
                    ? "bg-amber-500 hover:bg-amber-400 text-amber-950 shadow-amber-500/20" 
                    : "bg-emerald-500 hover:bg-emerald-400 text-emerald-950 shadow-emerald-500/20"
                )}
              >
                {isRunning ? <><Pause size={24} /> Pausar</> : <><Play size={24} /> {match.status === 'pending' ? 'Iniciar' : 'Retomar'}</>}
              </button>
            </div>
            
            <div className="flex justify-center gap-2">
              <button onClick={() => handleAddExtraTime(1)} className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-sm font-medium transition-colors">+1 min</button>
              <button onClick={() => handleAddExtraTime(2)} className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-sm font-medium transition-colors">+2 min</button>
              <button onClick={() => handleAddExtraTime(5)} className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-sm font-medium transition-colors">+5 min</button>
            </div>
            
            <div className="flex justify-center gap-4 mt-2">
              <button 
                onClick={handleFinish}
                className="text-sm text-zinc-500 hover:text-emerald-400 transition-colors"
              >
                Encerrar Partida
              </button>
              <button 
                onClick={handleCancelMatch}
                className="text-sm text-zinc-500 hover:text-red-400 transition-colors"
              >
                Cancelar Partida
              </button>
            </div>
          </div>
        ) : (
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-zinc-800 text-zinc-400 rounded-full text-sm font-medium">
            <CheckCircle2 size={18} /> Partida Encerrada
          </div>
        )}
      </div>

      {/* Scoreboard */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex-1 text-center">
            <div className="w-12 h-12 mx-auto rounded-full border-4 border-zinc-900 shadow-lg mb-3" style={{ backgroundColor: match.color_team_a }} />
            <h3 className="text-sm font-bold text-zinc-300 uppercase tracking-wider mb-2">{match.color_team_a}</h3>
            <div className="text-5xl font-black text-zinc-100">{teamAGoals}</div>
            {match.status !== 'finished' && match.status !== 'cancelled' && (
              <button
                onClick={() => handleOpenGoalModal('A')}
                className="mt-4 w-full py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-1"
              >
                <Plus size={16} /> Gol
              </button>
            )}
          </div>
          
          <div className="px-6 text-2xl font-black text-zinc-700">X</div>
          
          <div className="flex-1 text-center">
            <div className="w-12 h-12 mx-auto rounded-full border-4 border-zinc-900 shadow-lg mb-3" style={{ backgroundColor: match.color_team_b }} />
            <h3 className="text-sm font-bold text-zinc-300 uppercase tracking-wider mb-2">{match.color_team_b}</h3>
            <div className="text-5xl font-black text-zinc-100">{teamBGoals}</div>
            {match.status !== 'finished' && match.status !== 'cancelled' && (
              <button
                onClick={() => handleOpenGoalModal('B')}
                className="mt-4 w-full py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-1"
              >
                <Plus size={16} /> Gol
              </button>
            )}
          </div>
        </div>
        
        {match.goals.length > 0 && (
          <div className="mt-6 pt-6 border-t border-zinc-800 flex justify-center">
            <button
              onClick={() => setShowHistoryModal(true)}
              className="flex items-center gap-2 text-sm font-medium text-zinc-400 hover:text-zinc-200 transition-colors"
            >
              <History size={16} />
              Histórico de Gols
            </button>
          </div>
        )}
      </div>

      {/* Players List */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
          <div className="p-3 bg-zinc-800/50 border-b border-zinc-800 text-center">
            <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">{match.color_team_a}</span>
          </div>
          <ul className="divide-y divide-zinc-800/50">
            {teamAPlayers.map((p) => {
              const goals = match.goals.filter(g => g.scorer_id === p.player_id).length;
              return (
                <li key={p.participant_id} className="p-3 flex items-center justify-between text-sm">
                  <span className="text-zinc-300 truncate">{p.first_name}</span>
                  {goals > 0 && <span className="text-xs font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full">{goals}</span>}
                </li>
              );
            })}
          </ul>
        </div>
        
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
          <div className="p-3 bg-zinc-800/50 border-b border-zinc-800 text-center">
            <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">{match.color_team_b}</span>
          </div>
          <ul className="divide-y divide-zinc-800/50">
            {teamBPlayers.map((p) => {
              const goals = match.goals.filter(g => g.scorer_id === p.player_id).length;
              return (
                <li key={p.participant_id} className="p-3 flex items-center justify-between text-sm">
                  <span className="text-zinc-300 truncate">{p.first_name}</span>
                  {goals > 0 && <span className="text-xs font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full">{goals}</span>}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Goal Modal */}
      {showGoalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 w-full max-w-sm shadow-2xl">
            <h3 className="text-xl font-bold text-zinc-100 mb-6 text-center">
              {editingGoalId ? 'Editar Gol do ' : 'Gol do '}
              {goalTeam === 'A' ? match.color_team_a : match.color_team_b}
            </h3>
            
            <form onSubmit={handleAddGoal} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-zinc-400 mb-2">Quem fez o gol?</label>
                <select
                  required
                  value={scorerId}
                  onChange={(e) => setScorerId(e.target.value ? Number(e.target.value) : '')}
                  className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 appearance-none"
                >
                  <option value="">Selecione o jogador...</option>
                  {(goalTeam === 'A' ? teamAPlayers : teamBPlayers).map(p => (
                    <option key={p.player_id} value={p.player_id}>{p.first_name} {p.last_name}</option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-zinc-400 mb-2">Assistência (Opcional)</label>
                <select
                  value={assistId}
                  onChange={(e) => setAssistId(e.target.value ? Number(e.target.value) : '')}
                  className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 appearance-none"
                >
                  <option value="">Nenhuma assistência...</option>
                  {(goalTeam === 'A' ? teamAPlayers : teamBPlayers)
                    .filter(p => p.player_id !== Number(scorerId))
                    .map(p => (
                    <option key={p.player_id} value={p.player_id}>{p.first_name} {p.last_name}</option>
                  ))}
                </select>
              </div>
              
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowGoalModal(false)}
                  className="flex-1 py-3 px-4 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-medium rounded-xl transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!scorerId}
                  className="flex-1 py-3 px-4 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Confirmar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* History Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 w-full max-w-md shadow-2xl max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
                <History size={20} className="text-emerald-500" />
                Histórico de Gols
              </h3>
              <button onClick={() => setShowHistoryModal(false)} className="text-zinc-500 hover:text-zinc-300">
                <X size={24} />
              </button>
            </div>
            
            <div className="overflow-y-auto flex-1 pr-2 space-y-3 scrollbar-thin scrollbar-thumb-zinc-700">
              {match.goals.length === 0 ? (
                <p className="text-center text-zinc-500 py-4">Nenhum gol registrado.</p>
              ) : (
                match.goals.map((goal) => {
                  const scorer = match.participants.find(p => p.player_id === goal.scorer_id);
                  const assist = match.participants.find(p => p.player_id === goal.assist_id);
                  const teamColor = goal.team === 'A' ? match.color_team_a : match.color_team_b;
                  
                  return (
                    <div key={goal.id} className="bg-zinc-800/50 border border-zinc-800 rounded-xl p-3 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: teamColor }} />
                        <div>
                          <p className="text-sm font-bold text-zinc-200">
                            {scorer?.first_name} {scorer?.last_name}
                          </p>
                          {assist && (
                            <p className="text-xs text-zinc-500">
                              Assist: {assist.first_name} {assist.last_name}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-zinc-500 mr-2">{goal.minute}'</span>
                        <button
                          onClick={() => {
                            setShowHistoryModal(false);
                            handleOpenGoalModal(goal.team, goal);
                          }}
                          className="p-2 text-zinc-500 hover:text-blue-400 hover:bg-zinc-800 rounded-lg transition-colors"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteGoal(goal.id)}
                          className="p-2 text-zinc-500 hover:text-red-400 hover:bg-zinc-800 rounded-lg transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
      {/* Confirm Dialog */}
      {confirmDialog.isOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 w-full max-w-sm shadow-2xl">
            <h3 className="text-xl font-bold text-zinc-100 mb-2">{confirmDialog.title}</h3>
            <p className="text-zinc-400 mb-6">{confirmDialog.message}</p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmDialog({ ...confirmDialog, isOpen: false })}
                className="flex-1 py-3 px-4 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-medium rounded-xl transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  confirmDialog.onConfirm();
                  setConfirmDialog({ ...confirmDialog, isOpen: false });
                }}
                className="flex-1 py-3 px-4 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold rounded-xl transition-colors"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
