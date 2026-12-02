import React, { useState } from 'react'
import { View, Text, TextInput, Pressable, FlatList } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Check, Plus } from 'lucide-react-native'
import { useLifeFlowMobile } from '../../src/store/useLifeFlowStore'

export default function TodayScreen() {
  const { tasks, toggleTaskComplete, quickAddTodayTask } = useLifeFlowMobile()
  const [input, setInput] = useState('')

  const todayTasks = tasks.filter((t) => !t.is_deleted && t.is_today)

  const handleAdd = async () => {
    if (!input.trim()) return
    await quickAddTodayTask(input)
    setInput('')
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F4F5F8] dark:bg-[#030303] px-4 pt-3">
      <Text className="text-2xl font-extrabold text-slate-900 dark:text-white mb-3">
        今天
      </Text>

      {/* 极速随手记（复用 @lifeflow/core parseQuickTaskInput） */}
      <View className="flex-row items-center bg-white dark:bg-[#121215] rounded-full px-4 py-2.5 mb-4 border border-black/10 dark:border-white/10">
        <TextInput
          value={input}
          onChangeText={setInput}
          onSubmitEditing={handleAdd}
          placeholder="随手记（支持 30m · 明天 · !1）"
          placeholderTextColor="#94A3B8"
          className="flex-1 text-sm text-slate-900 dark:text-white"
          returnKeyType="done"
        />
        <Pressable
          onPress={handleAdd}
          className="w-8 h-8 rounded-full bg-emerald-500 items-center justify-center ml-2"
        >
          <Plus size={18} color="#FFFFFF" />
        </Pressable>
      </View>

      <FlatList
        data={todayTasks}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          <View className="py-16 items-center">
            <Text className="text-sm text-slate-400">今日暂无待办，在上方快速记一条吧</Text>
          </View>
        }
        renderItem={({ item }) => {
          const done = item.status === 'completed'
          return (
            <Pressable
              onPress={() => void toggleTaskComplete(item.id)}
              className="flex-row items-center bg-white dark:bg-[#121215] rounded-2xl px-4 py-3.5 mb-2.5 border border-black/5 dark:border-white/10"
            >
              <View
                className={`w-5 h-5 rounded-full items-center justify-center mr-3 border ${
                  done ? 'bg-emerald-500 border-emerald-500' : 'border-slate-400'
                }`}
              >
                {done && <Check size={12} color="#FFFFFF" />}
              </View>
              <View className="flex-1">
                <Text
                  className={`text-sm font-semibold ${
                    done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {item.title}
                </Text>
                <Text className="text-xs text-slate-400 mt-0.5">
                  {item.estimated_minutes}m · {item.due_date || '随时'}
                </Text>
              </View>
            </Pressable>
          )
        }}
      />
    </SafeAreaView>
  )
}
