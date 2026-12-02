import React from 'react'
import { View, Text, FlatList } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { computeProjectProgress } from '@lifeflow/core'
import { useLifeFlowMobile } from '../../src/store/useLifeFlowStore'
import { ProjectProgressRing } from '../../src/components/ProjectProgressRing'

export default function ProjectsScreen() {
  const { projects, tasks } = useLifeFlowMobile()
  const initiatives = projects.filter((p) => p.kind === 'initiative' && p.status !== 'completed')

  return (
    <SafeAreaView className="flex-1 bg-[#F4F5F8] dark:bg-[#030303] px-4 pt-3">
      <Text className="text-2xl font-extrabold text-slate-900 dark:text-white mb-4">
        进行中的事
      </Text>

      <FlatList
        data={initiatives}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          <View className="py-16 items-center">
            <Text className="text-sm text-slate-400">暂无进行中的专项，登录后可从桌面端同步</Text>
          </View>
        }
        renderItem={({ item }) => {
          const stats = computeProjectProgress(item, tasks)
          return (
            <View className="bg-white dark:bg-[#121215] rounded-2xl p-4 mb-3 border border-black/5 dark:border-white/10">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-3 flex-1">
                  <ProjectProgressRing
                    completed={stats.completed}
                    total={stats.total}
                    color={item.color}
                    size={22}
                  />
                  <Text className="text-base font-bold text-slate-900 dark:text-white flex-1">
                    {item.name}
                  </Text>
                </View>
                <Text className="text-xs font-mono text-slate-500">
                  {stats.completed}/{stats.total} · {stats.percent}%
                </Text>
              </View>
              {item.target_date && (
                <Text className="text-xs text-slate-400 mt-2">
                  目标日期：{item.target_date}
                </Text>
              )}
            </View>
          )
        }}
      />
    </SafeAreaView>
  )
}
