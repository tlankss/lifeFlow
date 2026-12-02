import '../global.css'
import React from 'react'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { LifeFlowMobileProvider } from '../src/store/useLifeFlowStore'

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <LifeFlowMobileProvider>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
        </Stack>
      </LifeFlowMobileProvider>
    </SafeAreaProvider>
  )
}
