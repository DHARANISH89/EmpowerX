import React, { useState, useEffect } from 'react'
import Layout from '../components/Layout'
import { useAuthStore } from '../store/authStore'
import { 
  Settings as SettingsIcon, 
  Wallet, 
  ShieldCheck, 
  HelpCircle, 
  User, 
  AlertCircle,
  Copy,
  Check,
  ExternalLink,
  Flame
} from 'lucide-react'
import client from '../api/client'

export const Settings = () => {
  const { user, walletAddress, setWalletAddress } = useAuthStore()
  const [addressInput, setAddressInput] = useState(walletAddress || '')
  const [subDetails, setSubDetails] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  
  const [copied, setCopied] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)

  const contractAddress = import.meta.env.VITE_SUBSCRIPTION_CONTRACT_ADDRESS || '0x0000000000000000000000000000000000000000'

  useEffect(() => {
    if (walletAddress) {
      fetchSubscription(walletAddress)
    }
  }, [walletAddress])

  const fetchSubscription = async (address) => {
    setLoading(true)
    setError(null)
    try {
      const response = await client.get(`/auth/subscription?wallet=${address}`)
      if (response.data?.success) {
        setSubDetails(response.data.data)
      } else {
        setError(response.data?.error || 'Failed to check subscription')
      }
    } catch (err) {
      console.error(err)
      setError('Unable to reach blockchain validator on Coston2.')
    } finally {
      setLoading(false)
    }
  }

  const handleSaveWallet = (e) => {
    e.preventDefault()
    setSaveSuccess(false)
    setError(null)

    // Basic EVM address validation
    if (addressInput && !/^0x[a-fA-F0-9]{40}$/.test(addressInput)) {
      setError('Invalid EVM wallet address format (must start with 0x followed by 40 hex characters).')
      return
    }

    setWalletAddress(addressInput || null)
    setSaveSuccess(true)
    
    if (addressInput) {
      fetchSubscription(addressInput)
    } else {
      setSubDetails(null)
    }

    setTimeout(() => setSaveSuccess(false), 3000)
  }

  const copyContract = () => {
    navigator.clipboard.writeText(contractAddress)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const getPlanName = (tier) => {
    switch (tier) {
      case 0: return 'Basic Tier'
      case 1: return 'Premium Tier'
      case 2: return 'Enterprise Tier'
      default: return 'Unknown Plan'
    }
  }

  return (
    <Layout>
      <div className="flex flex-col gap-6">
        {/* Header card */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 glass-card p-6 rounded-2xl">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-brand-500/10 border border-brand-500/25 text-brand-400">
              <SettingsIcon className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-100">Settings & Premium</h1>
              <p className="text-xs text-dark-400">Manage your credentials, connect your Flare Web3 wallet, and review subscription statuses</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Account Details & Wallet Config */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            
            {/* Profile Info */}
            <div className="glass-card p-6 rounded-2xl border border-dark-850">
              <h2 className="text-sm font-bold text-slate-200 flex items-center gap-2 mb-4">
                <User className="h-4.5 w-4.5 text-brand-400" />
                <span>Account Profile</span>
              </h2>
              
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-2 gap-4 py-2 border-b border-dark-850/60 text-xs">
                  <span className="text-dark-400 font-bold uppercase tracking-wider">Email</span>
                  <span className="text-slate-200 font-semibold">{user?.email}</span>
                </div>
                <div className="grid grid-cols-2 gap-4 py-2 border-b border-dark-850/60 text-xs">
                  <span className="text-dark-400 font-bold uppercase tracking-wider">Database Role</span>
                  <span className="text-brand-400 font-bold capitalize">{user?.role}</span>
                </div>
                <div className="grid grid-cols-2 gap-4 py-2 text-xs">
                  <span className="text-dark-400 font-bold uppercase tracking-wider">Member Since</span>
                  <span className="text-slate-200 font-semibold">{user?.created_at ? new Date(user.created_at).toLocaleDateString() : 'N/A'}</span>
                </div>
              </div>
            </div>

            {/* Wallet configuration */}
            <div className="glass-card p-6 rounded-2xl border border-dark-850">
              <h2 className="text-sm font-bold text-slate-200 flex items-center gap-2 mb-4">
                <Wallet className="h-4.5 w-4.5 text-brand-400" />
                <span>Flare Network Wallet Settings</span>
              </h2>
              
              <form onSubmit={handleSaveWallet} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-slate-300 uppercase tracking-wide">EVM Wallet Address</label>
                  <input
                    type="text"
                    value={addressInput}
                    onChange={(e) => setAddressInput(e.target.value)}
                    placeholder="e.g. 0x71C765... or blank to disconnect"
                    className="w-full px-4 py-3 rounded-xl bg-dark-900/60 border border-dark-800 focus:border-brand-500 focus:ring-1 focus:ring-brand-500 text-sm placeholder-dark-500 font-mono outline-none transition-all text-slate-100"
                  />
                  <p className="text-[10px] text-dark-400">Provide the wallet address that holds your EmpowerX subscription on-chain. The contract address below is loaded from app configuration.</p>
                </div>

                <div className="flex justify-between items-center gap-4 mt-2">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-500 shadow glow-indigo transition-colors"
                  >
                    Save Wallet Address
                  </button>
                  
                  {saveSuccess && (
                    <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                      <Check className="h-4 w-4" /> Wallet saved
                    </span>
                  )}
                </div>
              </form>

              {error && (
                <div className="mt-4 p-4 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-300 flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                  <div className="text-xs font-semibold leading-relaxed">
                    {error}
                  </div>
                </div>
              )}
            </div>

          </div>

          {/* Right Column: Premium validation / guides */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            
            {/* Blockchain validation display */}
            <div className="glass-card p-6 rounded-2xl flex flex-col gap-4 border border-dark-850">
              <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                <ShieldCheck className="h-4.5 w-4.5 text-brand-400" />
                <span>On-Chain Subscription Details</span>
              </h3>

              {loading ? (
                <div className="py-6 flex flex-col items-center justify-center gap-2">
                  <div className="h-6 w-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin"></div>
                  <span className="text-[11px] text-brand-400 animate-pulse font-bold">Querying Flare Coston2...</span>
                </div>
              ) : subDetails ? (
                <div className="flex flex-col gap-4">
                  <div className="flex justify-between items-center py-2 border-b border-dark-850/60 text-xs">
                    <span className="text-dark-400 font-bold uppercase tracking-wider">Active Status</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase ${
                      subDetails.active 
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                        : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                    }`}>
                      {subDetails.active ? 'ACTIVE' : 'EXPIRED / INACTIVE'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-2 border-b border-dark-850/60 text-xs">
                    <span className="text-dark-400 font-bold uppercase tracking-wider">Plan Tier</span>
                    <span className="text-slate-200 font-bold">{getPlanName(subDetails.plan)}</span>
                  </div>

                  <div className="flex justify-between items-center py-2 text-xs">
                    <span className="text-dark-400 font-bold uppercase tracking-wider">Expiration Date</span>
                    <span className="text-slate-200 font-semibold">
                      {subDetails.expiry > 0 ? new Date(subDetails.expiry * 1000).toLocaleString() : 'N/A'}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-dark-950/40 border border-dark-850 text-xs text-dark-500 text-center py-6 leading-relaxed">
                  No active wallet configuration found. Please save a wallet address to fetch subscription details from the Coston2 smart contract.
                </div>
              )}
            </div>

            {/* Smart Contract info */}
            <div className="glass-card p-6 rounded-2xl flex flex-col gap-4 border border-dark-850">
              <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                <HelpCircle className="h-4.5 w-4.5 text-brand-400" />
                <span>Developer Coston2 Network Info</span>
              </h3>

              <div className="flex flex-col gap-3 text-xs leading-relaxed text-slate-300">
                <p>
                  Our subscription logic runs on the <strong>Flare Coston2 Testnet (ChainId 114)</strong>.
                </p>

                <div className="flex flex-col gap-1.5 mt-1">
                  <span className="text-[10px] font-bold text-dark-400 uppercase tracking-wider">Contract Address:</span>
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-dark-950/60 border border-dark-850 font-mono text-[11px] text-brand-300 select-all overflow-x-auto">
                    <span className="truncate">{contractAddress}</span>
                    <button 
                      onClick={copyContract} 
                      className="ml-auto shrink-0 text-dark-400 hover:text-slate-200 p-0.5 rounded transition-colors"
                      title="Copy Address"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-2 mt-2 pt-2 border-t border-dark-850/60">
                  <a 
                    href="https://coston2-explorer.flare.network/" 
                    target="_blank" 
                    rel="noreferrer" 
                    className="inline-flex items-center gap-1 text-xs text-brand-400 hover:text-brand-300 font-bold hover:underline"
                  >
                    <Flame className="h-3.5 w-3.5" />
                    <span>Coston2 Block Explorer</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </Layout>
  )
}
export default Settings
