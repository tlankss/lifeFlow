import React from 'react'
import { View, Text, FlatList } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLifeFlowMobile } from '../../src/store/useLifeFlowStore'

export default function ReadingScreen() {
  const { books } = useLifeFlowMobile()

  return (
    <SafeAreaView className="flex-1 bg-[#F4F5F8] dark:bg-[#030303] px-4 pt-3">
      <Text className="text-2xl font-extrabold text-slate-900 dark:text-white mb-4">
        阅读与书库
      </Text>

      <FlatList
        data={books}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          <View className="py-16 items-center">
            <Text className="text-sm text-slate-400">暂无云端同步书目，可从桌面端上传电子书</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View className="bg-white dark:bg-[#121215] rounded-2xl p-4 mb-3 border border-black/5 dark:border-white/10">
            <Text className="text-base font-bold text-slate-900 dark:text-white">{item.title}</Text>
            <Text className="text-xs text-slate-400 mt-1">
              {item.author || '未知作者'} · 共 {item.total_pages} 页
            </Text>
          </View>
        )}
      />
    </SafeAreaView>
  )
}
