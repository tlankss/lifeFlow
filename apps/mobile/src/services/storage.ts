import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SecureStore from 'expo-secure-store'
import type { SecureStorageAdapter, StorageAdapter } from '@lifeflow/core/adapters'

export const mobileStorage: StorageAdapter = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
}

export const mobileSecureStorage: SecureStorageAdapter = {
  getSecret: (key) => SecureStore.getItemAsync(key),
  setSecret: (key, value) => SecureStore.setItemAsync(key, value),
  deleteSecret: (key) => SecureStore.deleteItemAsync(key),
}
