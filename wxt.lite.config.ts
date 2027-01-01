import { defineConfig } from 'wxt'
import baseConfig from './wxt.config'

export default defineConfig({
  ...baseConfig,
  outDir: '.output/lite',
  filterEntrypoints: ['popup', 'settings'],
  zip: { name: 'sun-panel-be-lite' },
  hooks: {
    'build:manifestGenerated': function (_, manifest) {
      manifest.name = '__MSG_extNameLite__'
      manifest.description = '__MSG_extDescriptionLite__'
    },
  },
})
