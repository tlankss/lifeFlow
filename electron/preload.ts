import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  getTasks: () => ipcRenderer.invoke('db:getTasks'),
  addTask: (task: any) => ipcRenderer.invoke('db:addTask', task),
  addTasks: (tasks: any[]) => ipcRenderer.invoke('db:addTasks', tasks),
  replaceTasks: (tasks: any[]) => ipcRenderer.invoke('db:replaceTasks', tasks),
  updateTask: (id: string, updates: any) => ipcRenderer.invoke('db:updateTask', id, updates),
  deleteTask: (id: string) => ipcRenderer.invoke('db:deleteTask', id),
  getProjects: () => ipcRenderer.invoke('db:getProjects'),
  saveProjects: (projects: any[]) => ipcRenderer.invoke('db:saveProjects', projects),
  getSettings: () => ipcRenderer.invoke('db:getSettings'),
  updateSettings: (settings: any) => ipcRenderer.invoke('db:updateSettings', settings),
  getUserProfile: () => ipcRenderer.invoke('db:getUserProfile'),
  updateUserProfile: (profile: any) => ipcRenderer.invoke('db:updateUserProfile', profile),
  getUserStats: () => ipcRenderer.invoke('db:getUserStats'),
  getAuthData: () => ipcRenderer.invoke('db:getAuthData'),
  saveAuthData: (authData: any) => ipcRenderer.invoke('db:saveAuthData', authData),
  clearAuthData: () => ipcRenderer.invoke('db:clearAuthData'),
  generateAIWeeklyReport: (params: { apiKey?: string; baseUrl?: string; model?: string; tasks: any[]; userRole?: string }) =>
    ipcRenderer.invoke('ai:generateWeeklyReport', params),
  aiBreakdownTask: (params: { title: string; notes?: string; apiKey?: string; baseUrl?: string; model?: string; userRole?: string }) =>
    ipcRenderer.invoke('ai:breakdownTask', params),
  smartParseTasks: (params: { text: string; baseWeek?: 'current' | 'next'; durationScope?: string; defaultProjectId?: string; apiKey?: string; baseUrl?: string; model?: string; userRole?: string }) =>
    ipcRenderer.invoke('ai:smartParseTasks', params),
  testAIConnection: (params: { apiKey: string; baseUrl?: string; model?: string }) =>
    ipcRenderer.invoke('ai:testConnection', params),
  generateAIRunningPlan: (params: any) => ipcRenderer.invoke('ai:generateRunningPlan', params),
  getRunningCoachFeedback: (params: any) => ipcRenderer.invoke('ai:runningCoachFeedback', params),
  updateTrayTitle: (title: string) => ipcRenderer.send('tray:updateTitle', title),
  syncFocusState: (state: {
    active: boolean
    title?: string
    seconds?: number
    totalDuration?: number
    isRunning?: boolean
  }) => ipcRenderer.send('focus:syncState', state),
  sendFocusFloatAction: (action: 'togglePause' | 'complete' | 'showMain') =>
    ipcRenderer.send('focus:floatAction', action),
  onFocusFloatUpdate: (callback: (state: any) => void) => {
    const sub = (_: any, state: any) => callback(state)
    ipcRenderer.on('focus:floatUpdate', sub)
    return () => ipcRenderer.removeListener('focus:floatUpdate', sub)
  },
  onFocusFloatCommand: (callback: (action: 'togglePause' | 'complete') => void) => {
    const sub = (_: any, action: 'togglePause' | 'complete') => callback(action)
    ipcRenderer.on('action:focusFloatCommand', sub)
    return () => ipcRenderer.removeListener('action:focusFloatCommand', sub)
  },
  selectSyncFolder: () => ipcRenderer.invoke('sync:selectFolder'),
  readLocalSyncSnapshot: (folderPath: string) => ipcRenderer.invoke('sync:readLocalSnapshot', folderPath),
  writeLocalSyncSnapshot: (params: { folderPath: string; content: string }) =>
    ipcRenderer.invoke('sync:writeLocalSnapshot', params),
  openDevTools: () => ipcRenderer.invoke('app:openDevTools'),
  getCryptoAccounts: () => ipcRenderer.invoke('invest:getCryptoAccounts'),
  saveCryptoAccount: (params: any) => ipcRenderer.invoke('invest:saveCryptoAccount', params),
  deleteCryptoAccount: (id: string) => ipcRenderer.invoke('invest:deleteCryptoAccount', id),
  syncCryptoAccount: (id: string) => ipcRenderer.invoke('invest:syncCryptoAccount', id),
  notifyInvestRisk: (params: { title: string; body: string }) => ipcRenderer.invoke('invest:notifyRisk', params),
  onToggleCommandPalette: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on('action:toggleCommandPalette', subscription)
    return () => {
      ipcRenderer.removeListener('action:toggleCommandPalette', subscription)
    }
  },
})
