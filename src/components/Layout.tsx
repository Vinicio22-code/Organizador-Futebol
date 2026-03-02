import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { Home, Users, PlusCircle, LogOut } from 'lucide-react';
import { clsx } from 'clsx';

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const navItems = [
    { path: '/', icon: Home, label: 'Início' },
    { path: '/players', icon: Users, label: 'Jogadores' },
    { path: '/new-match', icon: PlusCircle, label: 'Nova Partida' },
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50 flex flex-col">
      <header className="bg-zinc-900 border-b border-zinc-800 p-4 flex justify-between items-center sticky top-0 z-10">
        <h1 className="text-xl font-bold tracking-tight text-emerald-500">FutManager</h1>
        <button onClick={handleLogout} className="p-2 text-zinc-400 hover:text-zinc-100 transition-colors">
          <LogOut size={20} />
        </button>
      </header>

      <main className="flex-1 overflow-y-auto p-4 pb-24">
        <div className="max-w-md mx-auto w-full">
          <Outlet />
        </div>
      </main>

      <nav className="bg-zinc-900 border-t border-zinc-800 fixed bottom-0 w-full pb-safe">
        <div className="flex justify-around items-center h-16 max-w-md mx-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={clsx(
                  'flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors',
                  isActive ? 'text-emerald-500' : 'text-zinc-500 hover:text-zinc-300'
                )}
              >
                <Icon size={24} strokeWidth={isActive ? 2.5 : 2} />
                <span className="text-[10px] font-medium">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
