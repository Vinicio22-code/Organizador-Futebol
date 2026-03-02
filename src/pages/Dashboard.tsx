import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { fetchWithAuth } from '../lib/api';
import { Calendar, Trophy, Medal, Plus, ChevronRight, Trash2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface MatchDay {
  id: number;
  date: string;
}

interface Match {
  id: number;
  start_time: string;
  duration_minutes: number;
  color_team_a: string;
  color_team_b: string;
  status: string;
}

interface Stats {
  topScorer: { first_name: string; last_name: string; goals: number } | null;
  topAssist: { first_name: string; last_name: string; assists: number } | null;
}

export default function Dashboard() {
  const [matchDays, setMatchDays] = useState<MatchDay[]>([]);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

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
    loadMatchDays();
  }, []);

  useEffect(() => {
    if (selectedDay) {
      loadDayDetails(selectedDay);
    }
  }, [selectedDay]);

  const loadMatchDays = async () => {
    try {
      const days = await fetchWithAuth('/matches/days');
      setMatchDays(days);
      if (days.length > 0) {
        setSelectedDay(days[0].id);
      } else {
        setLoading(false);
      }
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  };

  const loadDayDetails = async (dayId: number) => {
    setLoading(true);
    try {
      const day = matchDays.find((d) => d.id === dayId);
      if (!day) return;

      const [matchesData, statsData] = await Promise.all([
        fetchWithAuth(`/matches/days/${dayId}/matches`),
        fetchWithAuth(`/stats/daily/${day.date}`),
      ]);

      setMatches(matchesData);
      setStats(statsData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteMatch = async (matchId: number, e: React.MouseEvent) => {
    e.preventDefault(); // Prevent navigating to match details
    e.stopPropagation();
    
    confirmAction('Excluir Partida', 'Tem certeza que deseja excluir esta partida? Todos os gols e dados serão perdidos.', async () => {
      try {
        await fetchWithAuth(`/matches/${matchId}`, {
          method: 'DELETE',
        });
        // Reload the match days to update the list (in case it was the last match of the day)
        loadMatchDays();
        // Reload the day details to update the list
        if (selectedDay) {
          loadDayDetails(selectedDay);
        }
      } catch (err) {
        alert('Erro ao excluir partida');
      }
    });
  };

  const formatDate = (dateString: string) => {
    try {
      return format(parseISO(dateString), "dd 'de' MMMM, yyyy", { locale: ptBR });
    } catch {
      return dateString;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-zinc-100">Visão Geral</h2>
          <p className="text-sm text-zinc-400">Acompanhe suas partidas e estatísticas</p>
        </div>
        <Link
          to="/new-match"
          className="p-2 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 rounded-full transition-colors shadow-lg shadow-emerald-500/20"
        >
          <Plus size={24} />
        </Link>
      </div>

      {matchDays.length === 0 && !loading ? (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 text-center space-y-4">
          <div className="w-16 h-16 bg-zinc-800 rounded-full flex items-center justify-center mx-auto text-zinc-500">
            <Calendar size={32} />
          </div>
          <div>
            <h3 className="text-lg font-medium text-zinc-200">Nenhuma partida ainda</h3>
            <p className="text-sm text-zinc-400 mt-1">Crie sua primeira partida para começar a gerenciar.</p>
          </div>
          <Link
            to="/new-match"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-medium rounded-xl transition-colors text-sm"
          >
            <Plus size={18} />
            <span>Criar Partida</span>
          </Link>
        </div>
      ) : (
        <>
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
            {matchDays.map((day) => (
              <button
                key={day.id}
                onClick={() => setSelectedDay(day.id)}
                className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                  selectedDay === day.id
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:bg-zinc-800'
                }`}
              >
                {formatDate(day.date)}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="p-8 text-center text-zinc-500">Carregando...</div>
          ) : (
            <div className="space-y-6">
              {/* Stats Cards */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex flex-col items-center text-center">
                  <div className="w-10 h-10 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center mb-3">
                    <Trophy size={20} />
                  </div>
                  <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider mb-1">Artilheiro</span>
                  {stats?.topScorer ? (
                    <>
                      <span className="text-sm font-bold text-zinc-200 line-clamp-1">
                        {stats.topScorer.first_name} {stats.topScorer.last_name}
                      </span>
                      <span className="text-xs text-emerald-500 font-medium mt-1">{stats.topScorer.goals} gols</span>
                    </>
                  ) : (
                    <span className="text-sm text-zinc-500 italic">-</span>
                  )}
                </div>

                <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex flex-col items-center text-center">
                  <div className="w-10 h-10 rounded-full bg-blue-500/10 text-blue-500 flex items-center justify-center mb-3">
                    <Medal size={20} />
                  </div>
                  <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider mb-1">Assistências</span>
                  {stats?.topAssist ? (
                    <>
                      <span className="text-sm font-bold text-zinc-200 line-clamp-1">
                        {stats.topAssist.first_name} {stats.topAssist.last_name}
                      </span>
                      <span className="text-xs text-blue-500 font-medium mt-1">{stats.topAssist.assists} assist.</span>
                    </>
                  ) : (
                    <span className="text-sm text-zinc-500 italic">-</span>
                  )}
                </div>
              </div>

              {/* Matches List */}
              <div>
                <h3 className="text-lg font-bold text-zinc-200 mb-4">Partidas do Dia</h3>
                <div className="space-y-3">
                  {matches.map((match) => (
                    <Link
                      key={match.id}
                      to={`/match/${match.id}`}
                      className="block bg-zinc-900 border border-zinc-800 rounded-2xl p-4 hover:bg-zinc-800/80 transition-colors group"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-medium px-2.5 py-1 bg-zinc-800 text-zinc-300 rounded-md">
                          {match.start_time}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full ${
                            match.status === 'finished'
                              ? 'bg-zinc-800 text-zinc-500'
                              : match.status === 'in_progress'
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-blue-500/20 text-blue-400'
                          }`}
                        >
                          {match.status === 'finished'
                            ? 'Finalizada'
                            : match.status === 'in_progress'
                            ? 'Em Andamento'
                            : 'Pendente'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex -space-x-2">
                            <div
                              className="w-6 h-6 rounded-full border-2 border-zinc-900 shadow-sm"
                              style={{ backgroundColor: match.color_team_a }}
                            />
                            <div
                              className="w-6 h-6 rounded-full border-2 border-zinc-900 shadow-sm"
                              style={{ backgroundColor: match.color_team_b }}
                            />
                          </div>
                          <span className="text-sm font-medium text-zinc-300">
                            {match.color_team_a} vs {match.color_team_b}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={(e) => handleDeleteMatch(match.id, e)}
                            className="p-2 text-zinc-500 hover:text-red-400 hover:bg-zinc-800 rounded-lg transition-colors"
                          >
                            <Trash2 size={16} />
                          </button>
                          <ChevronRight size={18} className="text-zinc-600 group-hover:text-zinc-400 transition-colors" />
                        </div>
                      </div>
                    </Link>
                  ))}
                  {matches.length === 0 && (
                    <div className="text-center text-sm text-zinc-500 py-4">Nenhuma partida registrada neste dia.</div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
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
                className="flex-1 py-3 px-4 bg-red-500 hover:bg-red-400 text-zinc-950 font-bold rounded-xl transition-colors"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
