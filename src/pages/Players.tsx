import React, { useState, useEffect } from 'react';
import { fetchWithAuth } from '../lib/api';
import { Trash2, UserPlus } from 'lucide-react';

interface Player {
  id: number;
  first_name: string;
  last_name: string;
}

export default function Players() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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
    loadPlayers();
  }, []);

  const loadPlayers = async () => {
    try {
      const data = await fetchWithAuth('/players');
      setPlayers(data);
    } catch (err: any) {
      setError('Erro ao carregar jogadores');
    } finally {
      setLoading(false);
    }
  };

  const handleAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) return;

    try {
      const newPlayer = await fetchWithAuth('/players', {
        method: 'POST',
        body: JSON.stringify({ first_name: firstName, last_name: lastName }),
      });
      setPlayers([...players, newPlayer]);
      setFirstName('');
      setLastName('');
    } catch (err: any) {
      setError('Erro ao adicionar jogador');
    }
  };

  const handleDeletePlayer = async (id: number) => {
    confirmAction('Excluir Jogador', 'Tem certeza que deseja excluir este jogador?', async () => {
      try {
        await fetchWithAuth(`/players/${id}`, { method: 'DELETE' });
        setPlayers(players.filter((p) => p.id !== id));
      } catch (err: any) {
        setError('Erro ao excluir jogador');
      }
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-zinc-100">Jogadores</h2>
        <p className="text-sm text-zinc-400">Gerencie o elenco das suas partidas</p>
      </div>

      {error && (
        <div className="bg-red-900/50 border border-red-500/50 text-red-200 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleAddPlayer} className="bg-zinc-900 p-4 rounded-xl border border-zinc-800 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">Nome</label>
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-sm"
              placeholder="Ex: João"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">Sobrenome</label>
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-sm"
              placeholder="Ex: Silva"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={!firstName.trim() || !lastName.trim()}
          className="w-full flex items-center justify-center gap-2 py-2 px-4 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-medium rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm"
        >
          <UserPlus size={18} />
          <span>Adicionar Jogador</span>
        </button>
      </form>

      <div className="bg-zinc-900 rounded-xl border border-zinc-800 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-zinc-500">Carregando...</div>
        ) : players.length === 0 ? (
          <div className="p-8 text-center text-zinc-500 text-sm">Nenhum jogador cadastrado.</div>
        ) : (
          <ul className="divide-y divide-zinc-800">
            {players.map((player) => (
              <li key={player.id} className="flex items-center justify-between p-4 hover:bg-zinc-800/50 transition-colors">
                <span className="font-medium text-zinc-200">
                  {player.first_name} {player.last_name}
                </span>
                <button
                  onClick={() => handleDeletePlayer(player.id)}
                  className="p-2 text-zinc-500 hover:text-red-400 transition-colors rounded-lg hover:bg-zinc-800"
                >
                  <Trash2 size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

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
