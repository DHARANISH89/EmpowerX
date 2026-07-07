import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { 
  Languages, 
  Eye, 
  Mic,
  History as HistoryIcon, 
  Settings as SettingsIcon, 
  LogOut, 
  User as UserIcon, 
  Sparkles,
  Wallet
} from 'lucide-react'

export const Layout = ({ children }) => {
  const { user, walletAddress, clearAuth } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()

  const handleLogout = () => {
    clearAuth()
    navigate('/login')
  }

  const navItems = [
    { name: 'Live Translation', path: '/', icon: Languages },
    { name: 'Discover Me', path: '/discover', icon: Eye },
    { name: 'Speech to Text', path: '/speech', icon: Mic },
    { name: 'Session History', path: '/history', icon: HistoryIcon },
    { name: 'Settings & Premium', path: '/settings', icon: SettingsIcon },
  ]

  return (
    <div className="min-h-screen flex bg-dark-950 text-slate-100">
      {/* Sidebar Panel */}
      <aside className="w-64 glass-panel flex flex-col justify-between shrink-0 select-none hidden md:flex">
        <div className="flex flex-col gap-8 py-6 px-4">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-3 px-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-brand-600 to-accent-violet flex items-center justify-center text-white shadow-lg glow-indigo">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="flex flex-col">
              <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-indigo-400 to-violet-300 bg-clip-text text-transparent">EmpowerX</span>
              <span className="text-[10px] text-dark-400 font-semibold tracking-wider uppercase">Accessibility</span>
            </div>
          </Link>

          {/* Navigation Links */}
          <nav className="flex flex-col gap-1.5">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path
              const Icon = item.icon
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 group ${
                    isActive
                      ? 'bg-brand-600 text-white shadow-lg shadow-brand-600/15 glow-indigo'
                      : 'text-dark-300 hover:text-slate-100 hover:bg-dark-900/50'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${isActive ? 'text-white' : 'text-dark-400 group-hover:text-brand-400'}`} />
                  <span>{item.name}</span>
                </Link>
              )
            })}
          </nav>
        </div>

        {/* User profile card & Logout */}
        <div className="flex flex-col gap-4 p-4 border-t border-dark-800/60 bg-dark-900/20">
          <div className="flex items-center gap-3 px-2 py-1.5">
            <div className="h-10 w-10 rounded-lg bg-dark-800 flex items-center justify-center text-brand-400 border border-dark-700">
              <UserIcon className="h-5 w-5" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-semibold truncate text-slate-200">{user?.email}</span>
              <span className="text-xs text-brand-400 capitalize flex items-center gap-1 font-medium">
                {user?.role === 'admin' ? 'System Admin' : user?.role === 'premium_user' ? 'Premium (DB)' : 'Standard Plan'}
              </span>
            </div>
          </div>

          {walletAddress && (
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-indigo-500/5 border border-indigo-500/10 text-[11px] text-indigo-300 font-mono">
              <Wallet className="h-3 w-3 shrink-0 text-brand-400" />
              <span className="truncate">{walletAddress}</span>
            </div>
          )}

          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-4 py-2.5 w-full rounded-xl text-sm font-medium text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors duration-200"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="h-16 flex md:hidden items-center justify-between px-6 border-b border-dark-800/60 bg-dark-950/80 backdrop-blur-md sticky top-0 z-50">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-brand-600 to-accent-violet flex items-center justify-center text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <span className="font-extrabold text-md tracking-tight bg-gradient-to-r from-indigo-400 to-violet-300 bg-clip-text text-transparent">EmpowerX</span>
          </Link>
          
          <button
            onClick={handleLogout}
            className="h-8 w-8 rounded-lg flex items-center justify-center text-rose-400 hover:bg-rose-500/10 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </header>

        {/* Inner Content Grid */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8 max-w-7xl w-full mx-auto animate-fade-in">
          {children}
        </main>
      </div>
    </div>
  )
}
export default Layout
