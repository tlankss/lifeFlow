import React from 'react'
import { User, ShieldCheck, Cloud, Settings, LogIn } from 'lucide-react'
import { UserProfile } from '../types'

interface UserAvatarButtonProps {
  userProfile: UserProfile | null
  cloudUser?: any | null
  onOpenProfileModal: () => void
}

export const UserAvatarButton: React.FC<UserAvatarButtonProps> = ({
  userProfile,
  cloudUser,
  onOpenProfileModal,
}) => {
  const isLoggedIn = !!cloudUser

  // 已登录态与本地访客未登录态
  const displayName = isLoggedIn
    ? cloudUser.user_metadata?.full_name || userProfile?.name || cloudUser.email?.split('@')[0] || '云端用户'
    : '未登录云端'

  const subTitle = isLoggedIn
    ? cloudUser.email || userProfile?.role_title || '已连接 Supabase 云端'
    : '本地单机模式 · 点击登录'

  const planBadge = isLoggedIn ? (userProfile?.plan || 'PRO') : '本地'

  return (
    <button
      onClick={onOpenProfileModal}
      className={`w-full group p-2.5 rounded-xl border transition-all text-left flex items-center justify-between shadow-xs apple-press-subtle cursor-pointer ${
        isLoggedIn
          ? 'bg-white/75 dark:bg-white/[0.05] hover:bg-white dark:hover:bg-white/10 border-black/5 dark:border-white/5 hover:border-[#07C160]/30'
          : 'bg-white/60 dark:bg-white/[0.03] hover:bg-white dark:hover:bg-white/10 border-dashed border-black/10 dark:border-white/10 hover:border-[#07C160]/40'
      }`}
      title={isLoggedIn ? `已登录: ${cloudUser.email}` : '当前处于本地单机模式，点击登录 TaskFlow 云端账号以开启多端同步'}
    >
      <div className="flex items-center space-x-2.5 min-w-0">
        {/* Avatar Circle */}
        <div className="relative shrink-0">
          {isLoggedIn ? (
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#07C160] to-[#059B4D] flex items-center justify-center text-white font-bold text-xs shadow-md shadow-[#07C160]/20">
              {displayName.slice(0, 1).toUpperCase()}
            </div>
          ) : (
            <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 border border-black/5 dark:border-white/10 flex items-center justify-center text-slate-400 dark:text-slate-500 group-hover:text-[#07C160] group-hover:border-[#07C160]/30 transition-colors">
              <User className="w-4 h-4" />
            </div>
          )}

          {/* Status Indicator Dot */}
          <span
            className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-[#F5F5F5] dark:ring-[#181818] ${
              isLoggedIn ? 'bg-[#07C160]' : 'bg-slate-300 dark:bg-slate-600'
            }`}
          />
        </div>

        {/* User Info */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center space-x-1.5">
            <span
              className={`text-xs font-semibold truncate ${
                isLoggedIn
                  ? 'text-slate-800 dark:text-slate-100 group-hover:text-[#07C160] dark:group-hover:text-white'
                  : 'text-slate-600 dark:text-slate-300 group-hover:text-[#07C160]'
              }`}
            >
              {displayName}
            </span>
            <span
              className={`px-1 py-0.2 rounded text-[9px] font-extrabold uppercase tracking-wider ${
                isLoggedIn
                  ? 'bg-[#07C160]/10 text-[#07C160] border border-[#07C160]/25'
                  : 'bg-black/5 dark:bg-white/10 text-slate-400 dark:text-slate-500 border border-black/5 dark:border-white/5'
              }`}
            >
              {planBadge}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate group-hover:text-slate-600 dark:group-hover:text-slate-400">
            {subTitle}
          </p>
        </div>
      </div>

      <div className="p-1 rounded-lg text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-colors shrink-0">
        {isLoggedIn ? <Settings className="w-3.5 h-3.5" /> : <LogIn className="w-3.5 h-3.5 group-hover:text-[#07C160]" />}
      </div>
    </button>
  )
}
