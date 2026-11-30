import React, { useState, useEffect } from 'react'
import { Sun, Moon, Monitor, Sparkles, Check } from 'lucide-react'
import type { UserProfile } from '../../types'

interface ProfileThemeTabProps {
  userProfile: UserProfile | null
  theme: 'light' | 'dark' | 'system'
  onThemeChange?: (theme: 'light' | 'dark' | 'system') => void
  onSaveProfile: (profile: Partial<UserProfile>) => void
  onSaved?: () => void
}

export const ProfileThemeTab: React.FC<ProfileThemeTabProps> = ({
  userProfile,
  theme,
  onThemeChange,
  onSaveProfile,
  onSaved,
}) => {
  const [name, setName] = useState(userProfile?.name || 'Alex 职场极客')
  const [roleTitle, setRoleTitle] = useState(userProfile?.role_title || '高级产品专家 / 技术架构师')
  const [savedSuccess, setSavedSuccess] = useState(false)

  useEffect(() => {
    if (userProfile?.name) setName(userProfile.name)
    if (userProfile?.role_title) setRoleTitle(userProfile.role_title)
  }, [userProfile?.name, userProfile?.role_title])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSaveProfile({
      name: name.trim() || 'Alex 职场极客',
      role_title: roleTitle.trim() || '高级职场专业人士',
    })
    setSavedSuccess(true)
    setTimeout(() => {
      setSavedSuccess(false)
      onSaved?.()
    }, 900)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
          显示姓名 / 昵称
        </label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-3.5 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-900 dark:focus:border-white/40 transition-colors"
        />
      </div>

      <div className="p-3.5 rounded-2xl ytm-surface space-y-2">
        <div className="flex items-center space-x-2">
          <Sparkles className="w-4 h-4 text-slate-700 dark:text-zinc-300" />
          <label className="text-xs font-semibold text-slate-900 dark:text-white">
            职场角色 / 岗位头衔（AI 战报定调）
          </label>
        </div>
        <input
          type="text"
          placeholder="例如: 资深架构师 / 市场运营总监"
          value={roleTitle}
          onChange={(e) => setRoleTitle(e.target.value)}
          className="w-full px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-900 dark:focus:border-white/40 transition-colors"
        />
        <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
          设定角色后，AI 周期战报与任务拆解会自动采用贴合该岗位的专业口吻与拆解颗粒度。
        </p>
      </div>

      <div className="p-3.5 rounded-2xl ytm-surface space-y-2.5">
        <label className="block text-xs font-semibold text-slate-800 dark:text-zinc-200">
          外观主题偏好（即时生效）
        </label>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: 'light' as const, label: '浅色模式', icon: <Sun className="w-3.5 h-3.5" /> },
            { id: 'dark' as const, label: '深色模式', icon: <Moon className="w-3.5 h-3.5" /> },
            { id: 'system' as const, label: '跟随系统', icon: <Monitor className="w-3.5 h-3.5" /> },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onThemeChange?.(opt.id)}
              className={`p-2.5 rounded-xl border text-xs font-medium flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
                theme === opt.id
                  ? 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white text-white dark:text-black shadow-sm font-semibold'
                  : 'bg-black/[0.03] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.08] text-slate-700 dark:text-zinc-300 hover:border-black/20 dark:hover:border-white/20'
              }`}
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-end">
        <button
          type="submit"
          className="ytm-cta-primary px-5 py-2 text-xs flex items-center space-x-1.5 cursor-pointer"
        >
          {savedSuccess ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>保存成功</span>
            </>
          ) : (
            <span>保存个人资料</span>
          )}
        </button>
      </div>
    </form>
  )
}
