import React from 'react'
import Layout from '../components/Layout'
import { 
  History as HistoryIcon, 
  Calendar, 
  Clock, 
  TrendingUp, 
  CheckCircle,
  FileText,
  Volume2,
  Video
} from 'lucide-react'

export const History = () => {
  // Mock history data reflecting typical backend sessions
  const mockSessions = [
    {
      id: 'sess-001',
      date: '2026-06-11',
      time: '18:42',
      type: 'sign',
      title: 'ASL Classroom Demo',
      accuracy: 94,
      latency: 112,
      duration: '4m 12s',
      transcription: 'Hello, how can I help you today? I am learning American Sign Language.',
    },
    {
      id: 'sess-002',
      date: '2026-06-10',
      time: '14:15',
      type: 'speech',
      title: 'Whisper Meeting Notes',
      accuracy: 98,
      latency: 242,
      duration: '1m 45s',
      transcription: 'Let us coordinate on the next smart contract deployment on Coston2 testnet.',
    },
    {
      id: 'sess-003',
      date: '2026-06-09',
      time: '11:05',
      type: 'sign',
      title: 'General ASL Practice',
      accuracy: 87,
      latency: 125,
      duration: '12m 30s',
      transcription: 'Thank you for explaining the accessibility features of the project.',
    },
    {
      id: 'sess-004',
      date: '2026-06-08',
      time: '09:30',
      type: 'speech',
      title: 'Voice Command Test',
      accuracy: 99,
      latency: 210,
      duration: '0m 18s',
      transcription: 'Open settings and enable camera permission.',
    }
  ]

  return (
    <Layout>
      <div className="flex flex-col gap-6">
        {/* Header card */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 glass-card p-6 rounded-2xl">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-brand-500/10 border border-brand-500/25 text-brand-400">
              <HistoryIcon className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-100">Session History</h1>
              <p className="text-xs text-dark-400">Review past translation session logs, accuracy performance, and latency metrics</p>
            </div>
          </div>
        </div>

        {/* Overview Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="glass-card p-5 rounded-2xl flex items-center gap-4 border border-dark-850">
            <div className="h-12 w-12 rounded-xl bg-brand-500/10 text-brand-400 flex items-center justify-center">
              <TrendingUp className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-dark-400 font-bold uppercase tracking-wider">Average Accuracy</p>
              <h3 className="text-xl font-extrabold text-slate-100 mt-1">94.5%</h3>
            </div>
          </div>
          
          <div className="glass-card p-5 rounded-2xl flex items-center gap-4 border border-dark-850">
            <div className="h-12 w-12 rounded-xl bg-accent-cyan/10 text-accent-cyan flex items-center justify-center">
              <Clock className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-dark-400 font-bold uppercase tracking-wider">Average Latency</p>
              <h3 className="text-xl font-extrabold text-slate-100 mt-1">172.2ms</h3>
            </div>
          </div>

          <div className="glass-card p-5 rounded-2xl flex items-center gap-4 border border-dark-850">
            <div className="h-12 w-12 rounded-xl bg-accent-emerald/10 text-accent-emerald flex items-center justify-center">
              <CheckCircle className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-dark-400 font-bold uppercase tracking-wider">Total Translations</p>
              <h3 className="text-xl font-extrabold text-slate-100 mt-1">48 Sessions</h3>
            </div>
          </div>
        </div>

        {/* Sessions list */}
        <div className="flex flex-col gap-4">
          <h2 className="text-base font-bold text-slate-200">Historical Log</h2>
          
          <div className="flex flex-col gap-4">
            {mockSessions.map((session) => (
              <div 
                key={session.id}
                className="glass-card p-6 rounded-2xl border border-dark-850 bg-dark-900/10 flex flex-col md:flex-row gap-6 justify-between items-start md:items-center hover:border-dark-700 transition-all duration-300"
              >
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  <div className={`p-3 rounded-xl shrink-0 ${
                    session.type === 'sign' 
                      ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/10' 
                      : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/10'
                  }`}>
                    {session.type === 'sign' ? <Video className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                  </div>
                  
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-200 truncate">{session.title}</h3>
                      <span className="text-[10px] text-dark-400 font-bold tracking-wider uppercase bg-dark-950 px-2 py-0.5 rounded border border-dark-850">
                        {session.type === 'sign' ? 'Sign' : 'Speech'}
                      </span>
                    </div>
                    
                    <p className="text-xs text-slate-300 line-clamp-2 mt-1 leading-relaxed italic">
                      "{session.transcription}"
                    </p>

                    <div className="flex items-center gap-3 text-[10px] text-dark-400 mt-2">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {session.date} {session.time}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {session.duration}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Score details badge */}
                <div className="flex items-center gap-3 self-end md:self-center">
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-[10px] font-bold text-dark-400 uppercase tracking-wider">Confidence</span>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded ${
                      session.accuracy >= 90 
                        ? 'bg-emerald-500/10 text-emerald-400' 
                        : 'bg-amber-500/10 text-amber-400'
                    }`}>
                      {session.accuracy}%
                    </span>
                  </div>

                  <div className="h-8 w-px bg-dark-850"></div>

                  <div className="flex flex-col items-end gap-1">
                    <span className="text-[10px] font-bold text-dark-400 uppercase tracking-wider">Latency</span>
                    <span className="text-xs font-bold text-dark-200">{session.latency}ms</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  )
}
export default History
