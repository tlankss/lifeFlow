import React from 'react'
import { View, Text, Pressable, ScrollView } from 'react-native'
import { Slot, Tabs, usePathname, useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Sun, Target, Activity, BookOpen, RefreshCw } from 'lucide-react-native'
import { computeProjectProgress } from '@lifeflow/core'
import { useLifeFlowMobile } from '../../src/store/useLifeFlowStore'
import { ProjectProgressRing } from '../../src/components/ProjectProgressRing'

export default function AdaptiveTabsLayout() {
  const { isTablet, projects, tasks, syncAll, isSyncing } = useLifeFlowMobile()
  const router = useRouter()
  const pathname = usePathname()

  // 平板端（>= 768px）：Master-Detail 桌面级分栏布局
  if (isTablet) {
    const navItems = [
      { href: '/', label: '今天', icon: Sun },
      { href: '/projects', label: 'Things 3 专项', icon: Target },
      { href: '/wellness', label: '跑步 · 投资', icon: Activity },
      { href: '/reading', label: '阅读书库', icon: BookOpen },
    ]
    const initiatives = projects.filter((p) => p.kind === 'initiative' && p.status !== 'completed')

    return (
      <SafeAreaView className="flex-1 flex-row bg-[#F4F5F8] dark:bg-[#030303]">
        <View className="w-[260px] border-r border-black/10 dark:border-white/10 bg-[#F5F5F7] dark:bg-[#09090B] px-3 py-4 justify-between">
          <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
            <Text className="text-lg font-extrabold text-slate-900 dark:text-white px-3 mb-4">
              lifeFlow
            </Text>

            <View className="gap-1">
              {navItems.map((item) => {
                const active = pathname === item.href
                const Icon = item.icon
                return (
                  <Pressable
                    key={item.href}
                    onPress={() => router.replace(item.href as any)}
                    className={`flex-row items-center gap-2.5 px-3 py-2.5 rounded-xl ${
                      active ? 'bg-black/10 dark:bg-white/15' : ''
                    }`}
                  >
                    <Icon size={18} color={active ? '#10B981' : '#64748B'} />
                    <Text
                      className={`text-sm font-semibold ${
                        active ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-zinc-400'
                      }`}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>

            <Text className="text-[11px] font-bold uppercase text-slate-400 dark:text-zinc-500 px-3 mt-6 mb-2">
              进行中的事 ({initiatives.length})
            </Text>
            <View className="gap-1">
              {initiatives.map((proj) => {
                const stats = computeProjectProgress(proj, tasks)
                return (
                  <Pressable
                    key={proj.id}
                    onPress={() => router.replace('/projects')}
                    className="flex-row items-center justify-between px-3 py-2 rounded-xl"
                  >
                    <View className="flex-row items-center gap-2.5 flex-1">
                      <ProjectProgressRing
                        completed={stats.completed}
                        total={stats.total}
                        color={proj.color}
                        size={15}
                      />
                      <Text
                        numberOfLines={1}
                        className="text-xs font-medium text-slate-700 dark:text-zinc-300 flex-1"
                      >
                        {proj.name}
                      </Text>
                    </View>
                    <Text className="text-[11px] font-mono text-slate-400">
                      {stats.completed}/{stats.total}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </ScrollView>

          <Pressable
            onPress={() => void syncAll()}
            className="flex-row items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-500/15"
          >
            <RefreshCw size={15} color="#10B981" />
            <Text className="text-xs font-semibold text-emerald-600 dark:text-emerald-300">
              {isSyncing ? '同步中...' : '同步云端数据'}
            </Text>
          </Pressable>
        </View>

        <View className="flex-1">
          <Slot />
        </View>
      </SafeAreaView>
    )
  }

  // 手机端（< 768px）：底部 4-Tab 单手导航
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#10B981',
        tabBarInactiveTintColor: '#64748B',
        tabBarStyle: {
          borderTopColor: 'rgba(128,128,128,0.15)',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: '今天',
          tabBarIcon: ({ color, size }) => <Sun color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="projects"
        options={{
          title: '专项',
          tabBarIcon: ({ color, size }) => <Target color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="wellness"
        options={{
          title: '体能·投资',
          tabBarIcon: ({ color, size }) => <Activity color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="reading"
        options={{
          title: '书库',
          tabBarIcon: ({ color, size }) => <BookOpen color={color} size={size} />,
        }}
      />
    </Tabs>
  )
}
