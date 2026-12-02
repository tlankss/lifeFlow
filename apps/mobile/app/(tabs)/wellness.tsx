import React, { useMemo, useState } from 'react'
import { View, Text, Pressable, ScrollView } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { computeInvestStats, formatSignedPnl } from '@lifeflow/core'
import { useLifeFlowMobile } from '../../src/store/useLifeFlowStore'

export default function WellnessScreen() {
  const { tasks, investRecords, investRiskConfig } = useLifeFlowMobile()
  const [segment, setSegment] = useState<'running' | 'invest'>('running')

  const todayStr = new Date().toISOString().slice(0, 10)
  const investStats = useMemo(
    () => computeInvestStats(investRecords, investRiskConfig, todayStr),
    [investRecords, investRiskConfig, todayStr]
  )

  const pendingRuns = tasks.filter(
    (t) => !t.is_deleted && t.task_type === 'running' && t.status !== 'completed'
  )

  return (
    <SafeAreaView className="flex-1 bg-[#F4F5F8] dark:bg-[#030303] px-4 pt-3">
      <View className="flex-row bg-black/5 dark:bg-white/10 rounded-full p-1 mb-4">
        <Pressable
          onPress={() => setSegment('running')}
          className={`flex-1 py-2 rounded-full items-center ${
            segment === 'running' ? 'bg-white dark:bg-[#1E1E22]' : ''
          }`}
        >
          <Text className="text-xs font-bold text-slate-900 dark:text-white">跑步与体能</Text>
        </Pressable>
        <Pressable
          onPress={() => setSegment('invest')}
          className={`flex-1 py-2 rounded-full items-center ${
            segment === 'invest' ? 'bg-white dark:bg-[#1E1E22]' : ''
          }`}
        >
          <Text className="text-xs font-bold text-slate-900 dark:text-white">投资风控</Text>
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {segment === 'running' ? (
          <View className="bg-white dark:bg-[#121215] rounded-2xl p-4 border border-black/5 dark:border-white/10">
            <Text className="text-base font-bold text-slate-900 dark:text-white mb-2">
              待执行训练 ({pendingRuns.length})
            </Text>
            {pendingRuns.length === 0 ? (
              <Text className="text-xs text-slate-400 py-6 text-center">
                暂无待执行跑步课表，可从桌面端定制或后续接入 HealthKit 自动同步
              </Text>
            ) : (
              pendingRuns.slice(0, 8).map((r) => (
                <View key={r.id} className="py-2.5 border-t border-black/5 dark:border-white/10">
                  <Text className="text-sm font-semibold text-slate-800 dark:text-white">{r.title}</Text>
                  <Text className="text-xs text-slate-400 mt-0.5">{r.due_date}</Text>
                </View>
              ))
            )}
          </View>
        ) : (
          <View className="bg-white dark:bg-[#121215] rounded-2xl p-4 border border-black/5 dark:border-white/10 gap-3">
            <Text className="text-base font-bold text-slate-900 dark:text-white">本月风控概览</Text>
            <View className="flex-row justify-between">
              <View>
                <Text className="text-xs text-slate-400">今日净盈亏</Text>
                <Text className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {formatSignedPnl(investStats.todayPnl, investRiskConfig.default_currency)}
                </Text>
              </View>
              <View className="items-end">
                <Text className="text-xs text-slate-400">本月累计</Text>
                <Text className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {formatSignedPnl(investStats.monthPnl, investRiskConfig.default_currency)}
                </Text>
              </View>
            </View>
            <Text className="text-xs text-slate-500">
              连续亏损：{investStats.consecutiveLossDays} 天 · 计划执行率：{investStats.complianceRate}%
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}
