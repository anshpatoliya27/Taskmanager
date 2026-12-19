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
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md rounded-md border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded bg-[#1E3A5F] text-xs font-semibold text-white">
              MF
            </div>
            <div>
              <h1 className="text-sm font-semibold text-slate-900">MeetFlow</h1>
              <p className="text-[11px] text-slate-500">
                Meeting Action Tracker ·{' '}
                {backendInfo?.database === 'postgresql'
                  ? 'PostgreSQL'
                  : 'Django API'}
              </p>
            </div>
          </div>
          <div className="flex rounded border border-slate-200 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setTab('login')
                setError('')
              }}
              className={`rounded px-2.5 py-1 font-medium ${
                tab === 'login'
                  ? 'bg-[#1E3A5F] text-white'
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
              className={`rounded px-2.5 py-1 font-medium ${
                tab === 'register'
                  ? 'bg-[#1E3A5F] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              New Workspace
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {error && (
            <div className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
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
                  className="w-full rounded border border-slate-200 px-3 py-1.5 text-sm text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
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
                    className="w-full rounded border border-slate-200 px-3 py-1.5 text-sm text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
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
                    className="w-full rounded border border-slate-200 px-3 py-1.5 text-sm text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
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
              className="w-full rounded border border-slate-200 px-3 py-1.5 text-sm text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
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
              className="w-full rounded border border-slate-200 px-3 py-1.5 text-sm text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded bg-[#1E3A5F] px-4 py-2 text-xs font-medium text-white hover:bg-[#162C49] disabled:opacity-60"
          >
            {loading
              ? 'Please wait...'
              : tab === 'login'
                ? 'Sign In'
                : 'Create Admin Workspace'}
          </button>
        </form>

        {/* Quick Evaluator Demo Access */}
        <div className="mt-5 border-t border-slate-100 pt-4">
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Quick Demo Access
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleDemo('ADMIN')}
              className="inline-flex items-center justify-center gap-1.5 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#1E3A5F]" />
              Demo Admin
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleDemo('MEMBER')}
              className="inline-flex items-center justify-center gap-1.5 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <UserCheck className="h-3.5 w-3.5 text-slate-500" />
              Demo Member
            </button>
          </div>

          <button
            type="button"
            onClick={switchToOfflineMode}
            className="mt-2.5 w-full rounded px-2 py-1 text-center text-[11px] text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            Continue in Offline Browser Mode (no backend login)
          </button>
        </div>
      </div>
    </div>
  )
}
