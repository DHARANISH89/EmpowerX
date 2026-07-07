import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Sparkles, Mail, Lock, AlertCircle, ArrowRight, UserCheck, Shield } from 'lucide-react'
import axios from 'axios'

export const Register = () => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('user') // 'user' or 'premium_user'
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'

    try {
      const response = await axios.post(`${baseURL}/auth/register`, {
        email,
        password,
        role: role,
      })

      const data = response.data
      if (data.success) {
        // Automatically redirect to login page after successful registration
        navigate('/login')
      } else {
        setError(data.error || 'Registration failed')
      }
    } catch (err) {
      console.error(err)
      setError(err.response?.data?.detail || 'Could not connect to authentication server.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-dark-950 px-4 py-12 relative overflow-hidden">
      {/* Background neon glows */}
      <div className="absolute top-1/4 left-1/4 h-72 w-72 rounded-full bg-brand-600/10 blur-[100px] pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 h-72 w-72 rounded-full bg-accent-violet/10 blur-[100px] pointer-events-none"></div>

      <div className="w-full max-w-md glass-card p-8 rounded-3xl z-10 border border-dark-800/80 shadow-2xl relative">
        <div className="flex flex-col items-center gap-3 mb-8">
          <div className="h-12 w-12 rounded-2xl bg-gradient-to-tr from-brand-600 to-accent-violet flex items-center justify-center text-white shadow-lg glow-indigo">
            <Sparkles className="h-6 w-6 animate-pulse-slow" />
          </div>
          <div className="text-center">
            <h1 className="text-2xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent">Create an Account</h1>
            <p className="text-xs text-dark-400 mt-1.5 font-medium">Join EmpowerX to access real-time translations</p>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed font-semibold">
              {error}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-slate-300 uppercase tracking-wide">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-4 top-3.5 h-4.5 w-4.5 text-dark-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-11 pr-4 py-3 rounded-xl bg-dark-900/60 border border-dark-800 focus:border-brand-500 focus:ring-1 focus:ring-brand-500 text-sm placeholder-dark-500 outline-none transition-all text-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-slate-300 uppercase tracking-wide">Password</label>
            <div className="relative">
              <Lock className="absolute left-4 top-3.5 h-4.5 w-4.5 text-dark-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-11 pr-4 py-3 rounded-xl bg-dark-900/60 border border-dark-800 focus:border-brand-500 focus:ring-1 focus:ring-brand-500 text-sm placeholder-dark-500 outline-none transition-all text-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs font-bold text-slate-300 uppercase tracking-wide">Select Plan Tier</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole('user')}
                className={`p-3 rounded-xl border flex flex-col gap-1 text-left transition-all duration-200 ${
                  role === 'user'
                    ? 'border-brand-500 bg-brand-500/5 text-slate-200 shadow glow-indigo'
                    : 'border-dark-800 bg-dark-900/40 text-dark-400 hover:border-dark-700'
                }`}
              >
                <UserCheck className={`h-4.5 w-4.5 ${role === 'user' ? 'text-brand-400' : 'text-dark-500'}`} />
                <span className="text-xs font-extrabold mt-1">Standard</span>
                <span className="text-[10px] text-dark-400">Basic features</span>
              </button>

              <button
                type="button"
                onClick={() => setRole('premium_user')}
                className={`p-3 rounded-xl border flex flex-col gap-1 text-left transition-all duration-200 ${
                  role === 'premium_user'
                    ? 'border-brand-500 bg-brand-500/5 text-slate-200 shadow glow-indigo'
                    : 'border-dark-800 bg-dark-900/40 text-dark-400 hover:border-dark-700'
                }`}
              >
                <Shield className={`h-4.5 w-4.5 ${role === 'premium_user' ? 'text-brand-400' : 'text-dark-500'}`} />
                <span className="text-xs font-extrabold mt-1">Premium Tier</span>
                <span className="text-[10px] text-dark-400 font-semibold">DB enabled</span>
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full py-3 px-4 rounded-xl text-sm font-extrabold text-white bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 shadow-lg glow-indigo transition-all duration-300 flex items-center justify-center gap-2 group disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span>{loading ? 'Registering...' : 'Register'}</span>
            {!loading && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />}
          </button>
        </form>

        <div className="mt-8 text-center border-t border-dark-850/60 pt-6">
          <p className="text-xs text-dark-400 font-medium">
            Already have an account?{' '}
            <Link to="/login" className="text-brand-400 hover:text-brand-300 hover:underline transition-colors font-bold">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
export default Register
