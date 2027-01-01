import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import { setupStore, useAppStore } from '@/store'
import i18n from '@/util/i18n'

export function mount(config?: BaseType.HomePageConfig, url?: string) {
  const app = createApp(App, { config, url })
  setupStore(app)
  app.use(i18n)
  useAppStore().initialize()
  app.mount('#app')
}
