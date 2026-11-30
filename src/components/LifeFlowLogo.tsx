import React from 'react'

interface LifeFlowLogoProps {
  size?: number
  showWordmark?: boolean
  className?: string
}

/**
 * lifeFlow 品牌标志与字标组件
 * 设计理念：三条融合流线（工作执行 · 深度阅读 · 体能律动）在有序节律中汇聚成心流波纹，
 * 右上角暖金光点象征每日专注后的长期复利跃迁。
 */
export const LifeFlowLogo: React.FC<LifeFlowLogoProps> = ({
  size = 24,
  showWordmark = false,
  className = '',
}) => {
  return (
    <div className={`inline-flex items-center space-x-2 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 1024 1024"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-sm"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="lf-mini-bg" x1="120" y1="80" x2="904" y2="944" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#162033" />
            <stop offset="100%" stopColor="#080C14" />
          </linearGradient>
          <linearGradient id="lf-mini-wave" x1="210" y1="740" x2="820" y2="270" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="52%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
          <radialGradient id="lf-mini-spark" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="65%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#EA580C" />
          </radialGradient>
        </defs>

        <rect x="48" y="48" width="928" height="928" rx="224" fill="url(#lf-mini-bg)" />
        <rect
          x="56"
          y="56"
          width="912"
          height="912"
          rx="216"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="12"
        />

        <path
          d="M244 610 C320 430, 446 390, 526 508 C594 608, 694 590, 774 446"
          stroke="#38BDF8"
          strokeWidth="52"
          strokeLinecap="round"
          opacity="0.34"
        />

        <path
          d="M236 694 C312 694, 368 416, 496 416 C618 416, 566 644, 686 644 C758 644, 790 502, 796 364"
          stroke="url(#lf-mini-wave)"
          strokeWidth="84"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <circle cx="792" cy="284" r="54" fill="url(#lf-mini-spark)" />
      </svg>

      {showWordmark && (
        <span className="text-[15px] tracking-tight leading-none truncate">
          <span className="font-semibold text-slate-600 dark:text-zinc-300">life</span>
          <span className="font-extrabold bg-gradient-to-r from-emerald-500 via-teal-400 to-sky-400 bg-clip-text text-transparent">
            Flow
          </span>
        </span>
      )}
    </div>
  )
}
