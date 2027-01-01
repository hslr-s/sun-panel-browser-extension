<script lang="ts" setup>
import { NConfigProvider } from 'naive-ui'
import FloatToolBar from './FloatToolBar.vue'
import { useLanguage } from '@/hooks/useLanguage'

defineProps<{
  config?: BaseType.HomePageConfig
  url?: string
}>()

const { t } = useI18n()
const { language } = useLanguage()
</script>

<template>
  <NConfigProvider :locale="language">
    <FloatToolBar v-if="config && url" :current-url="url" :home-page-config="config" />
    <a v-else href="settings.html" class="fixed bottom-5 right-5 text-sm text-gray-500 hover:underline dark:text-gray-400">
      {{ t('homePage.noSetHomePageUrl') }}
    </a>
  </NConfigProvider>
</template>
