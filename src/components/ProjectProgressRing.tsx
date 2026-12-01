import React from 'react'

interface ProjectProgressRingProps {
  completed: number
  total: number
  color?: string
  size?: number
  isProjectCompleted?: boolean
  className?: string
}

/**
 * Things 3 标志性项目进度圆环：
 * - 外圈描边随项目主题色变化
 * - 内部扇形饼图随 completed / total 实时填充
 * - 项目标记完成时显示实心对勾态
 */
export const ProjectProgressRing: React.FC<ProjectProgressRingProps> = ({
  completed,
  total,
  color = '#10B981',
  size = 15,
  isProjectCompleted = false,
  className = '',
}) => {
  const ratio = isProjectCompleted ? 1 : total > 0 ? Math.min(1, Math.max(0, completed / total)) : 0
  const r = 7
  const cx = 9
  const cy = 9
  // 使用 stroke-dasharray 在内圈绘制扇形填充 (半径 3.5，线宽 7 即可填满半径 7 的圆)
  const innerR = 3.5
  const circumference = 2 * Math.PI * innerR
  const dashOffset = circumference * (1 - ratio)

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 18 18"
      className={`shrink-0 transition-transform duration-200 ${className}`}
      aria-label={`进度 ${Math.round(ratio * 100)}%`}
    >
      {/* 外圈轮廓 */}
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="1.6"
        strokeOpacity={isProjectCompleted ? 1 : 0.78}
      />

      {/* 内部扇形进度填充 */}
      {ratio > 0 && !isProjectCompleted && (
        <circle
          cx={cx}
          cy={cy}
          r={innerR}
          fill="none"
          stroke={color}
          strokeWidth={innerR * 2}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${cx} ${cy})`}
          className="transition-all duration-300 ease-out"
        />
      )}

      {/* 项目彻底完成态：实心 + 白色对勾 */}
      {isProjectCompleted && (
        <>
          <circle cx={cx} cy={cy} r={r} fill={color} />
          <path
            d="M5.6 9.2L7.9 11.4L12.5 6.8"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  )
}
