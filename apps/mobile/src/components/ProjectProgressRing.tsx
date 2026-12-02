import React from 'react'
import Svg, { Circle, Path } from 'react-native-svg'

interface ProjectProgressRingProps {
  completed: number
  total: number
  color?: string
  size?: number
  isProjectCompleted?: boolean
}

export const ProjectProgressRing: React.FC<ProjectProgressRingProps> = ({
  completed,
  total,
  color = '#10B981',
  size = 18,
  isProjectCompleted = false,
}) => {
  const ratio = isProjectCompleted ? 1 : total > 0 ? Math.min(1, Math.max(0, completed / total)) : 0
  const r = 7
  const cx = 9
  const cy = 9
  const innerR = 3.5
  const circumference = 2 * Math.PI * innerR
  const dashOffset = circumference * (1 - ratio)

  return (
    <Svg width={size} height={size} viewBox="0 0 18 18">
      <Circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={1.6}
        strokeOpacity={isProjectCompleted ? 1 : 0.8}
      />
      {ratio > 0 && !isProjectCompleted && (
        <Circle
          cx={cx}
          cy={cy}
          r={innerR}
          fill="none"
          stroke={color}
          strokeWidth={innerR * 2}
          strokeDasharray={`${circumference}`}
          strokeDashoffset={dashOffset}
          rotation={-90}
          origin={`${cx}, ${cy}`}
        />
      )}
      {isProjectCompleted && (
        <>
          <Circle cx={cx} cy={cy} r={r} fill={color} />
          <Path
            d="M5.6 9.2L7.9 11.4L12.5 6.8"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </Svg>
  )
}
