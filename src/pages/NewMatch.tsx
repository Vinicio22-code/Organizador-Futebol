import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchWithAuth } from '../lib/api';
import { Users, Clock, Calendar as CalendarIcon, Palette } from 'lucide-react';

interface Player {
  id: number;
  first_name: string;
  last_name: string;
}

export default function NewMatch() {
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState('19:00');
  const [duration, setDuration] = useState(60);
  const [playersPerTeam, setPlayersPerTeam] = useState(5);
  const [colorTeamA, setColorTeamA] = useState('Vermelho');
  const [colorTeamB, setColorTeamB] = useState('Azul');
  const [players, setPlayers] = useState<Player[]>([]);
  const [selectedPlayers, setSelectedPlayers] = useState<{ id: number; team: 'A' | 'B' }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    loadPlayers();
  }, []);

  const loadPlayers = async () => {
    try {
      const data = await fetchWithAuth('/players');
      setPlayers(data);
    } catch (err) {
      setError('Erro ao carregar jogadores');
    } finally {
      setLoading(false);
    }
  };

  const handlePlayerToggle = (playerId: number, team: 'A' | 'B') => {
    setSelectedPlayers((prev) => {
      const existing = prev.find((p) => p.id === playerId);
      if (existing) {
        if (existing.team === team) {
          return prev.filter((p) => p.id !== playerId); // Remove
        }
        return prev.map((p) => (p.id === playerId ? { ...p, team } : p)); // Change team
      }
      return [...prev, { id: playerId, team }]; // Add
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const teamA = selectedPlayers.filter((p) => p.team === 'A');
    const teamB = selectedPlayers.filter((p) => p.team === 'B');

    if (teamA.length !== playersPerTeam || teamB.length !== playersPerTeam) {
      return setError(`Selecione exatamente ${playersPerTeam} jogadores para cada time.`);
    }

    try {
      // Create or get match day
      const day = await fetchWithAuth('/matches/days', {
        method: 'POST',
        body: JSON.stringify({ date }),
      });

      // Create match
      const match = await fetchWithAuth(`/matches/days/${day.id}/matches`, {
        method: 'POST',
        body: JSON.stringify({
          start_time: startTime,
          duration_minutes: duration,
          players_per_team: playersPerTeam,
          color_team_a: colorTeamA,
          color_team_b: colorTeamB,
          participants: selectedPlayers.map((p) => ({ player_id: p.id, team: p.team })),
        }),
      });

      navigate(`/match/${match.id}`);
    } catch (err: any) {
      setError(err.message || 'Erro ao criar partida');
    }
  };

  const teamACount = selectedPlayers.filter((p) => p.team === 'A').length;
  const teamBCount = selectedPlayers.filter((p) => p.team === 'B').length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-zinc-100">Nova Partida</h2>
        <p className="text-sm text-zinc-400">Configure os detalhes do jogo</p>
      </div>

      {error && (
        <div className="bg-red-900/50 border border-red-500/50 text-red-200 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Configurações Básicas */}
        <div className="bg-zinc-900 p-5 rounded-2xl border border-zinc-800 space-y-5">
          <h3 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider flex items-center gap-2">
            <CalendarIcon size={16} className="text-emerald-500" />
            Detalhes
          </h3>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">Data</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">Horário</label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1 flex items-center gap-1">
                <Clock size={12} /> Duração (min)
              </label>
              <input
                type="number"
                required
                min="1"
                max="120"
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1 flex items-center gap-1">
                <Users size={12} /> Jogadores/Time
              </label>
              <input
                type="number"
                required
                min="3"
                max="11"
                value={playersPerTeam}
                onChange={(e) => setPlayersPerTeam(Number(e.target.value))}
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-sm"
              />
            </div>
          </div>
        </div>

        {/* Times */}
        <div className="bg-zinc-900 p-5 rounded-2xl border border-zinc-800 space-y-5">
          <h3 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider flex items-center gap-2">
            <Palette size={16} className="text-emerald-500" />
            Cores dos Times
          </h3>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">Time A</label>
              <input
                type="text"
                required
                value={colorTeamA}
                onChange={(e) => setColorTeamA(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-sm"
                placeholder="Ex: Vermelho"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">Time B</label>
              <input
                type="text"
                required
                value={colorTeamB}
                onChange={(e) => setColorTeamB(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-sm"
                placeholder="Ex: Azul"
              />
            </div>
          </div>
        </div>

        {/* Seleção de Jogadores */}
        <div className="bg-zinc-900 p-5 rounded-2xl border border-zinc-800 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider flex items-center gap-2">
              <Users size={16} className="text-emerald-500" />
              Escalação
            </h3>
            <div className="flex gap-3 text-xs font-medium">
              <span className={teamACount === playersPerTeam ? 'text-emerald-500' : 'text-zinc-400'}>
                {colorTeamA}: {teamACount}/{playersPerTeam}
              </span>
              <span className={teamBCount === playersPerTeam ? 'text-emerald-500' : 'text-zinc-400'}>
                {colorTeamB}: {teamBCount}/{playersPerTeam}
              </span>
            </div>
          </div>

          {loading ? (
            <div className="text-center text-sm text-zinc-500 py-4">Carregando jogadores...</div>
          ) : players.length === 0 ? (
            <div className="text-center text-sm text-zinc-500 py-4">
              Nenhum jogador cadastrado. Vá para a aba Jogadores.
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-zinc-700">
              {players.map((player) => {
                const selected = selectedPlayers.find((p) => p.id === player.id);
                return (
                  <div
                    key={player.id}
                    className="flex items-center justify-between p-3 bg-zinc-800/50 rounded-xl border border-zinc-800/50"
                  >
                    <span className="text-sm font-medium text-zinc-200">
                      {player.first_name} {player.last_name}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handlePlayerToggle(player.id, 'A')}
                        className={`w-8 h-8 rounded-full text-xs font-bold transition-colors ${
                          selected?.team === 'A'
                            ? 'bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-500/20'
                            : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700 border border-zinc-700'
                        }`}
                      >
                        A
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePlayerToggle(player.id, 'B')}
                        className={`w-8 h-8 rounded-full text-xs font-bold transition-colors ${
                          selected?.team === 'B'
                            ? 'bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-500/20'
                            : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700 border border-zinc-700'
                        }`}
                      >
                        B
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={teamACount !== playersPerTeam || teamBCount !== playersPerTeam}
          className="w-full py-4 px-4 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-lg shadow-emerald-500/20"
        >
          Criar Partida
        </button>
      </form>
    </div>
  );
}
