import { useMemo, useState } from 'react'
import { Mail, Pencil, Plus, Tag, Trash2, UserPlus, X } from 'lucide-react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import {
  AvatarInitials,
  OverdueBadge,
  StatusSelect,
} from '../components/StatusBadge'
import { useApp } from '../context/AppContext'
import { formatDisplayDate, isTaskOverdue } from '../utils/dateUtils'

export function TeamMembersPage() {
  const {
    teamMembers,
    roles,
    tasks,
    mode,
    isAdmin,
    addRole,
    deleteRole,
    addTeamMember,
    updateTeamMember,
    removeTeamMember,
    updateTask,
  } = useApp()

  const [editingMemberId, setEditingMemberId] = useState(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [roleInput, setRoleInput] = useState('')
  const [accessRole, setAccessRole] = useState('MEMBER')
  const [loginUsername, setLoginUsername] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [memberError, setMemberError] = useState('')

  const [newRoleName, setNewRoleName] = useState('')
  const [roleError, setRoleError] = useState('')

  const [selectedMemberId, setSelectedMemberId] = useState(null)

  const [memberToDelete, setMemberToDelete] = useState(null)
  const [roleToDelete, setRoleToDelete] = useState(null)

  const selectedMember = useMemo(
    () => teamMembers.find((m) => m.id === selectedMemberId) || null,
    [teamMembers, selectedMemberId]
  )

  const selectedMemberTasks = useMemo(
    () =>
      selectedMember
        ? tasks.filter((t) => t.ownerId === selectedMember.id)
        : [],
    [tasks, selectedMember]
  )

  const startEditMember = (member) => {
    setEditingMemberId(member.id)
    setName(member.name)
    setEmail(member.email || '')
    setRoleInput(member.role || '')
    setAccessRole(member.accessRole || 'MEMBER')
    setLoginUsername('')
    setLoginPassword('')
    setMemberError('')
  }

  const cancelEditMember = () => {
    setEditingMemberId(null)
    setName('')
    setEmail('')
    setRoleInput('')
    setAccessRole('MEMBER')
    setLoginUsername('')
    setLoginPassword('')
    setMemberError('')
  }

  const handleMemberSubmit = async (e) => {
    e.preventDefault()
    if (!name.trim()) {
      setMemberError('Member name is required.')
      return
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setMemberError('Please enter a valid email address or leave it blank.')
      return
    }
    if (
      (loginUsername.trim() && loginPassword.length < 6) ||
      (loginPassword && !loginUsername.trim())
    ) {
      setMemberError('Provide both username and password (min 6 chars) or leave both blank.')
      return
    }

    const res = editingMemberId
      ? await updateTeamMember(editingMemberId, {
          name,
          email,
          role: roleInput,
          accessRole,
        })
      : await addTeamMember({
          name,
          email,
          role: roleInput,
          accessRole,
          username: loginUsername,
          password: loginPassword,
        })

    if (!res.ok) {
      setMemberError(res.error || 'Unable to save team member.')
      return
    }

    cancelEditMember()
  }

  const handleCreateRole = async (e) => {
    e.preventDefault()
    const res = await addRole(newRoleName)
    if (!res.ok) {
      setRoleError(res.error)
      return
    }
    setRoleError('')
    setNewRoleName('')
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Team Members &amp; Roles
        </h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Manage members, responsibility roles, and access levels.
        </p>
      </div>

      {isAdmin && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-200/80 bg-white p-5 lg:col-span-2">
            <div className="flex items-center justify-between pb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                {editingMemberId ? 'Edit Team Member' : 'Add Team Member'}
              </h2>
              {editingMemberId && (
                <button
                  type="button"
                  onClick={cancelEditMember}
                  className="text-xs text-slate-500 hover:text-slate-700"
                >
                  Cancel editing
                </button>
              )}
            </div>

            <form onSubmit={handleMemberSubmit} className="space-y-3">
              {memberError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {memberError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value)
                      setMemberError('')
                    }}
                    placeholder="e.g., Ansh"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      setMemberError('')
                    }}
                    placeholder="ansh@company.com"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Role
                  </label>
                  <input
                    type="text"
                    list="meetflow-roles-list"
                    value={roleInput}
                    onChange={(e) => setRoleInput(e.target.value)}
                    placeholder="Select or type"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                  />
                  <datalist id="meetflow-roles-list">
                    {roles.map((r) => (
                      <option key={r.id} value={r.name} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Access
                  </label>
                  <select
                    value={accessRole}
                    onChange={(e) => setAccessRole(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[13px] text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
                  >
                    <option value="MEMBER">Member</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </div>
              </div>

              {mode === 'api' && !editingMemberId && (
                <div className="grid grid-cols-1 gap-2.5 rounded-lg bg-slate-50/80 p-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      Login Username (optional)
                    </label>
                    <input
                      type="text"
                      value={loginUsername}
                      onChange={(e) => setLoginUsername(e.target.value)}
                      placeholder="Leave blank if no login needed"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      Login Password (min 6 chars)
                    </label>
                    <input
                      type="password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Optional password"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] text-slate-400">
                  Typing a new role creates it automatically.
                </span>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#162C49]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {editingMemberId ? 'Save Changes' : 'Add Member'}
                </button>
              </div>
            </form>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-white p-5">
            <div className="pb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Custom Roles ({roles.length})
              </h2>
              <p className="text-xs text-slate-500">
                Matched during extraction.
              </p>
            </div>

            <form onSubmit={handleCreateRole} className="flex gap-1.5">
              <input
                type="text"
                value={newRoleName}
                onChange={(e) => {
                  setNewRoleName(e.target.value)
                  setRoleError('')
                }}
                placeholder="New role name..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>

            {roleError && (
              <p className="mt-1.5 text-xs text-rose-600">{roleError}</p>
            )}

            <div className="mt-3 flex flex-wrap gap-1.5">
              {roles.map((r) => {
                const memberCount = teamMembers.filter(
                  (m) => m.role.toLowerCase() === r.name.toLowerCase()
                ).length
                return (
                  <span
                    key={r.id}
                    className="inline-flex items-center gap-1 rounded-md bg-slate-100/80 px-2 py-1 text-xs text-slate-700"
                  >
                    <Tag className="h-3 w-3 text-slate-400" />
                    <span>{r.name}</span>
                    <span className="tabular-nums text-[11px] text-slate-400">
                      ({memberCount})
                    </span>
                    <button
                      type="button"
                      onClick={() => setRoleToDelete(r)}
                      className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                      aria-label={`Remove role ${r.name}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )
              })}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="min-w-0 overflow-x-auto rounded-xl border border-slate-200/80 bg-white lg:col-span-2">
          <div className="border-b border-slate-100 px-5 py-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Team Directory ({teamMembers.length})
            </h2>
          </div>

          {teamMembers.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-medium text-slate-800">
                No team members added yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Add team members above so extracted meeting tasks can be matched automatically.
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[540px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-2.5">Member</th>
                  <th className="px-3 py-2.5">Responsibility</th>
                  <th className="px-3 py-2.5">Access</th>
                  <th className="px-3 py-2.5">Tasks</th>
                  {isAdmin && (
                    <th className="w-20 px-4 py-2.5 text-right">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {teamMembers.map((member) => {
                  const memberTasks = tasks.filter((t) => t.ownerId === member.id)
                  const activeCount = memberTasks.filter(
                    (t) => t.status !== 'Completed'
                  ).length
                  const isSelected = selectedMember?.id === member.id

                  return (
                    <tr
                      key={member.id}
                      className={`group transition-colors ${
                        isSelected ? 'bg-[#EFF3F8]' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="px-5 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <AvatarInitials name={member.name} />
                          <div>
                            <p className="font-medium text-slate-900">
                              {member.name}
                            </p>
                            {member.email && (
                              <p className="flex items-center gap-1 text-xs text-slate-400">
                                <Mail className="h-3 w-3" />
                                {member.email}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        {member.role ? (
                          <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                            {member.role}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">No role</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${
                            member.accessRole === 'ADMIN'
                              ? 'bg-[#EFF3F8] text-[#1E3A5F]'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {member.accessRole === 'ADMIN' ? 'Admin' : 'Member'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => setSelectedMemberId(member.id)}
                          className="tabular-nums text-xs font-medium text-[#1E3A5F] hover:underline"
                        >
                          {memberTasks.length} total ({activeCount} open)
                        </button>
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-0.5 opacity-80 transition-opacity group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => startEditMember(member)}
                              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              aria-label={`Edit ${member.name}`}
                              title="Edit member"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setMemberToDelete(member)}
                              className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              aria-label={`Remove ${member.name}`}
                              title="Remove member"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              {selectedMember
                ? `Tasks · ${selectedMember.name}`
                : 'Assigned Tasks'}
            </h2>
            {selectedMember && (
              <button
                type="button"
                onClick={() => setSelectedMemberId(null)}
                className="text-xs text-slate-400 hover:text-slate-600"
              >
                Clear
              </button>
            )}
          </div>

          {!selectedMember ? (
            <div className="py-10 text-center">
              <p className="text-xs text-slate-400">
                Select a member&apos;s task count to view assigned tasks.
              </p>
            </div>
          ) : selectedMemberTasks.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-xs font-medium text-slate-700">
                No tasks assigned to {selectedMember.name}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Assign tasks from Action Items or Meeting Notes.
              </p>
            </div>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {selectedMemberTasks.map((task) => {
                const overdue = isTaskOverdue(task)
                return (
                  <div key={task.id} className="py-2.5 first:pt-0 last:pb-0">
                    <p className="text-[13px] font-medium text-slate-900">
                      {task.title}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`tabular-nums text-xs ${
                            overdue ? 'font-medium text-rose-600' : 'text-slate-500'
                          }`}
                        >
                          {formatDisplayDate(task.deadline)}
                        </span>
                        {overdue && <OverdueBadge />}
                      </div>
                      <StatusSelect
                        value={task.status}
                        onChange={(status) => updateTask(task.id, { status })}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(memberToDelete)}
        title="Remove Team Member"
        message={`Remove "${memberToDelete?.name}" from the team? Any tasks assigned to them will become Unassigned.`}
        confirmLabel="Remove Member"
        onConfirm={async () => {
          if (selectedMemberId === memberToDelete.id) {
            setSelectedMemberId(null)
          }
          if (editingMemberId === memberToDelete.id) {
            cancelEditMember()
          }
          await removeTeamMember(memberToDelete.id)
          setMemberToDelete(null)
        }}
        onCancel={() => setMemberToDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(roleToDelete)}
        title="Remove Custom Role"
        message={`Remove the "${roleToDelete?.name}" role? Team members with this role will have their role cleared.`}
        confirmLabel="Remove Role"
        onConfirm={async () => {
          await deleteRole(roleToDelete.id)
          setRoleToDelete(null)
        }}
        onCancel={() => setRoleToDelete(null)}
      />
    </div>
  )
}
