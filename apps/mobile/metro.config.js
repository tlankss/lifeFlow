const path = require('path')
const { getDefaultConfig } = require('expo/metro-config')
const { withNativeWind } = require('nativewind/metro')

const projectRoot = __dirname
const monorepoRoot = path.resolve(projectRoot, '../..')

const config = getDefaultConfig(projectRoot)

// 监听共享内核 packages/core 的实时变更
config.watchFolders = [path.resolve(monorepoRoot, 'packages/core')]

// 支持解析 @lifeflow/core 别名
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(monorepoRoot, 'node_modules'),
]
config.resolver.extraNodeModules = {
  '@lifeflow/core': path.resolve(monorepoRoot, 'packages/core'),
}

module.exports = withNativeWind(config, { input: './global.css' })
