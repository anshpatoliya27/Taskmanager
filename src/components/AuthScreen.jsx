import { useState } from 'react'
import { ShieldCheck, UserCheck } from 'lucide-react'
import { useApp } from '../context/AppContext'

export function AuthScreen() {
  const { login, register, demoLogin, switchToOfflineMode, backendInfo } = useApp()
  const [tab, setTab] = useState('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [workspaceName, setWorkspaceName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (tab === 'login') {
        await login({ username, password })
      } else {
        await register({
          username,
          password,
          email,
          name: name || username,
          workspace_name: workspaceName || 'MeetFlow Workspace',
        })
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.')
    } finally {
      setLoading(false)
    }
  }

  const handleDemo = async (role) => {
    setError('')
    setLoading(true)
    try {
      await demoLogin(role)
    } catch (err) {
      setError(err.message || 'Demo login failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200/90 bg-white p-6 sm:p-7">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1E3A5F] text-xs font-semibold text-white">
              MF
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-slate-900">
                MeetFlow
              </h1>
              <p className="text-[11px] text-slate-500">
                Meeting Action Tracker ·{' '}
                {backendInfo?.database === 'postgresql'
                  ? 'PostgreSQL'
                  : 'Django API'}
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setTab('login')
                setError('')
              }}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                tab === 'login'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register')
                setError('')
              }}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                tab === 'register'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              New Workspace
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          {tab === 'register' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Workspace Name
                </label>
                <input
                  type="text"
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  placeholder="e.g., Acme Engineering"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Your Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Meera"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="meera@acme.io"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
              required
              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              required
              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#1E3A5F] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#162C49] disabled:opacity-60"
          >
            {loading
              ? 'Please wait...'
              : tab === 'login'
                ? 'Sign In'
                : 'Create Admin Workspace'}
          </button>
        </form>

        {/* Quick Evaluator Demo Access */}
        <div className="mt-6 border-t border-slate-100 pt-4">
          <p className="mb-2.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Instant Demo Access
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleDemo('ADMIN')}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#1E3A5F]" />
              Demo Admin
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleDemo('MEMBER')}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <UserCheck className="h-3.5 w-3.5 text-slate-500" />
              Demo Member
            </button>
          </div>

          <button
            type="button"
            onClick={switchToOfflineMode}
            className="mt-3 w-full rounded-md py-1 text-center text-[11px] text-slate-400 hover:text-slate-600"
          >
            Continue in Offline Browser Mode
          </button>
        </div>
      </div>
    </div>
  )
}
