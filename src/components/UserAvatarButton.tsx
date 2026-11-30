import React from 'react'
import { User, Settings, HardDrive, Cloud } from 'lucide-react'
import { UserProfile } from '../types'

interface UserAvatarButtonProps {
  userProfile: UserProfile | null
  cloudUser?: any | null
  syncMode?: 'local' | 'cloud'
  collapsed?: boolean
  onOpenProfileModal: () => void
}

export const UserAvatarButton: React.FC<UserAvatarButtonProps> = ({
  userProfile,
  cloudUser,
  syncMode = 'local',
  collapsed = false,
  onOpenProfileModal,
}) => {
  const isLoggedIn = Boolean(cloudUser)
  const displayName =
    userProfile?.name ||
    cloudUser?.user_metadata?.full_name ||
    cloudUser?.email?.split('@')[0] ||
    'Alex 职场极客'

  const statusText =
    syncMode === 'cloud'
      ? isLoggedIn
        ? cloudUser.email || '云端已联机'
        : '私有云 · 待登录'
      : '本地同步 · 设置与偏好'

  const statusBadge = syncMode === 'cloud' ? (isLoggedIn ? '云端' : '未联机') : '本地'

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={onOpenProfileModal}
        title={`${displayName} · ${statusText}`}
        aria-label="打开账号与设置"
        className="w-full p-2 rounded-xl flex items-center justify-center bg-black/[0.03] dark:bg-white/[0.06] hover:bg-black/[0.07] dark:hover:bg-white/[0.12] border border-black/[0.05] dark:border-white/[0.08] transition-all apple-press-subtle cursor-pointer relative"
      >
        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#0D9488] to-[#10B981] flex items-center justify-center text-white font-bold text-xs shadow-sm">
          {displayName.slice(0, 1).toUpperCase()}
        </div>
        <span
          className={`absolute bottom-1.5 right-2 w-2.5 h-2.5 rounded-full ring-2 ring-[#F5F5F7] dark:ring-[#09090B] ${
            isLoggedIn || syncMode === 'local' ? 'bg-emerald-400' : 'bg-slate-400'
          }`}
        />
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={onOpenProfileModal}
      className="w-full group p-2 rounded-xl border bg-black/[0.03] dark:bg-white/[0.05] hover:bg-black/[0.06] dark:hover:bg-white/[0.10] border-black/[0.05] dark:border-white/[0.08] transition-all text-left flex items-center justify-between apple-press-subtle cursor-pointer"
      title={`${displayName} · ${statusText}`}
    >
      <div className="flex items-center space-x-2.5 min-w-0">
        <div className="relative shrink-0">
          {isLoggedIn || userProfile?.name ? (
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#0D9488] to-[#10B981] flex items-center justify-center text-white font-bold text-xs shadow-sm">
              {displayName.slice(0, 1).toUpperCase()}
            </div>
          ) : (
            <div className="w-8 h-8 rounded-full bg-black/[0.06] dark:bg-white/[0.08] flex items-center justify-center text-slate-500 dark:text-white/60">
              <User className="w-4 h-4" />
            </div>
          )}
          <span
            className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-[#F5F5F7] dark:ring-[#09090B] ${
              isLoggedIn || syncMode === 'local' ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center space-x-1.5">
            <span className="text-xs font-semibold truncate text-slate-800 dark:text-white">
              {displayName}
            </span>
            <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20 inline-flex items-center space-x-0.5 shrink-0">
              {syncMode === 'local' ? <HardDrive className="w-2.5 h-2.5" /> : <Cloud className="w-2.5 h-2.5" />}
              <span>{statusBadge}</span>
            </span>
          </div>
          <p className="text-[10px] text-slate-500 dark:text-white/50 truncate mt-0.5">
            {statusText}
          </p>
        </div>
      </div>

      <div className="p-1 rounded-lg text-slate-400 dark:text-white/45 group-hover:text-slate-700 dark:group-hover:text-white transition-colors shrink-0">
        <Settings className="w-3.5 h-3.5" />
      </div>
    </button>
  )
}
