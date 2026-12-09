<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { NAlert, NButton, NCard, NDivider, NForm, NFormItem, NH1, NH2, NInput, NSelect, NSwitch, createDiscreteApi } from 'naive-ui'
import type { FormInst, FormItemRule } from 'naive-ui'
import type { Language, Theme } from '@/store/modules/app/helper'
import { useAppStore } from '@/store'
import { isValidHttpUrl } from '@/util/verifyRules'
import { STip } from '@/components'
import { getSunPanelVersion } from '@/api'
import { getV2Version } from '@/api/v2'
import type { ApiVersion } from '@/util/openApi'
import { normalizeOpenApiHost, resolveApiVersion } from '@/util/openApi'

const { t, locale } = useI18n()

const manifest = browser.runtime.getManifest()
const versionName = manifest.version_name || manifest.version

interface OpenAPIConfig extends BaseType.OpenAPIConfig {
}

interface HomePageConfig extends BaseType.HomePageConfig {
}

const ms = createDiscreteApi(['message', 'dialog'])
const appStore = useAppStore()
const openApiFormValue = ref<OpenAPIConfig>({
  host: '',
  token: '',
  apiVersion: 'v2',
})
const isConnectionTesting = ref(false)
const connectionTestResult = ref<{ type: 'success' | 'error', text: string } | null>(null)

const apiVersionOptions = computed<{ label: string, value: ApiVersion }[]>(() => [
  { label: t('settings.apiVersionV2'), value: 'v2' },
  { label: t('settings.apiVersionV1'), value: 'v1' },
])

const isV2Config = computed(() => (openApiFormValue.value.apiVersion || 'v2') === 'v2')
const openApiGuidePath = computed(() => (isV2Config.value ? t('settings.openAPIV2Path') : t('settings.openAPIV1Path')))
const openApiMinVersion = computed(() => (isV2Config.value ? 'v2.0.3' : 'v1.4.0'))
const openApiPathExample = computed(() => `http://192.168.3.100:3002/openapi/${isV2Config.value ? 'v2' : 'v1'}`)

const homePageFormValue = ref<HomePageConfig>({
  url: '',
  spareUrl: '',
  homePageInIframe: false,
})

// const appName = browser.runtime.getManifest().name
// const themeOptions: { label: string, key: string, value: Theme }[] = [
//   { label: '深色', key: 'dark', value: 'dark' },
//   { label: '浅色', key: 'light', value: 'light' },
//   { label: '自动', key: 'Auto', value: 'auto' },
// ]

const languageOptions: { label: string, key: Language, value: Language }[] = [
  { label: 'English', key: 'en-US', value: 'en-US' },
  { label: '简体中文', key: 'zh-CN', value: 'zh-CN' },
]

const openApiRules = {
  host: [
    {
      required: true,
      message: t('form.required'),
      trigger: ['blur'],
    },
    {
      trigger: ['blur'],
      message: t('form.httpUrlIncorrect'),
      validator(rule: FormItemRule, value: string) {
        return isValidHttpUrl(value)
      },
    },
  ],
  token: {
    required: true,
    message: t('form.required'),
    trigger: ['blur'],
  },
}

const homePageRules = {
  url: [
    {
      required: true,
      message: t('form.required'),
      trigger: ['blur'],
    },
    {
      trigger: ['blur'],
      message: t('form.httpUrlIncorrect'),
      validator(rule: FormItemRule, value: string) {
        return isValidHttpUrl(value)
      },
    },
  ],
  spareUrl: {
    trigger: ['input', 'blur'],
    message: t('form.httpUrlIncorrect'),
    validator(rule: FormItemRule, value: string) {
      return value === '' || isValidHttpUrl(value)
    },
  },
}

const openApiFormRef = ref<FormInst | null>(null)
const homePageFormRef = ref<FormInst | null>(null)
const languageValue = ref(appStore.language)
// const themeValue = ref(appStore.theme)

watch(() => appStore.language, (value) => {
  languageValue.value = value
})

// 地址、Token 或版本改动后，上一次的连接测试结果不再有效
watch(
  () => [openApiFormValue.value.apiVersion, openApiFormValue.value.host, openApiFormValue.value.token],
  () => {
    connectionTestResult.value = null
  },
)

function handleUpdatehomePageInIframe(v: boolean) {
  if (v) {
    ms.dialog.warning({
      title: t('common.warning'),
      content: t('setting.homePageInIframeTip'),
      positiveText: t('common.enable'),
      negativeText: t('common.disable'),
      onNegativeClick: () => {
        homePageFormValue.value.homePageInIframe = false
      },
    })
  }
}

onMounted(() => {
  getConfig()
})

function getConfig() {
  storage.getItem<HomePageConfig>('local:homePageConfig').then((cfg) => {
    if (cfg) {
      homePageFormValue.value = cfg as HomePageConfig
    }
  })

  storage.getItem<OpenAPIConfig>('local:openAPIConfig').then((cfg) => {
    if (cfg) {
      openApiFormValue.value = {
        ...cfg,
        // 老配置没有版本字段时按 host 推断，保证升级后行为不变
        apiVersion: resolveApiVersion(cfg),
      } as OpenAPIConfig
    }
  })
}

function handleChangeApiVersion(value: ApiVersion) {
  openApiFormValue.value.apiVersion = value
  openApiFormValue.value.host = normalizeOpenApiHost(openApiFormValue.value.host, value)
}

function handleSaveHomePageConfig(e: MouseEvent) {
  e.preventDefault()
  homePageFormRef.value?.validate((errors) => {
    if (!errors) {
      storage.setItem('local:homePageConfig', { ...homePageFormValue.value }).then(() => {
        ms.message.success(t('common.saveSuccess'))
      }).catch((err) => {
        ms.message.error(t('common.saveFail'))
        console.error(err)
      })
    }
    else {
      console.error(errors)
      ms.message.error(t('form.error'))
    }
  })
}

function handleSaveOpenAPIConfig(e: MouseEvent) {
  e.preventDefault()
  openApiFormRef.value?.validate((errors) => {
    if (!errors) {
      const apiVersion = openApiFormValue.value.apiVersion || 'v2'
      const normalizedHost = normalizeOpenApiHost(openApiFormValue.value.host, apiVersion)
      const config: OpenAPIConfig = { ...openApiFormValue.value, host: normalizedHost, apiVersion }
      storage.setItem('local:openAPIConfig', config).then(() => {
        // 回写归一化后的地址，避免表单显示与实际保存不一致
        openApiFormValue.value.host = normalizedHost
        ms.message.success(t('common.saveSuccess'))
      }).catch((err) => {
        ms.message.error(t('common.saveFail'))
        console.error(err)
      })
    }
    else {
      console.error(errors)
      ms.message.error(t('form.error'))
    }
  })
}

function handleChangeLanuage(value: Language) {
  languageValue.value = value
  locale.value = value
  appStore.setLanguage(value)
  // location.reload()
}

function handleConnectionTest() {
  const apiVersion = openApiFormValue.value.apiVersion || 'v2'
  const host = normalizeOpenApiHost(openApiFormValue.value.host, apiVersion)
  connectionTestResult.value = null
  isConnectionTesting.value = true

  const promise = apiVersion === 'v2'
    ? getV2Version({ host, token: openApiFormValue.value.token }).then(data => ({ version: data.version, versionCode: data.versionCode }))
    : getSunPanelVersion<SunPanelVersion.Info>(host, openApiFormValue.value.token).then(({ data }) => ({ version: data.version, versionCode: data.versionCode }))

  promise.then(({ version, versionCode }) => {
    connectionTestResult.value = {
      type: 'success',
      text: t('settings.connectionTestSuccess', { version: `v${(version || '').replace(/^v/i, '')}`, versionCode: versionCode ?? '-' }),
    }
  }).catch((err) => {
    connectionTestResult.value = { type: 'error', text: t('common.connectionTestFail') }
    console.error(err)
  }).finally(() => {
    isConnectionTesting.value = false
  })
}
// function handleChangeTheme(value: Theme) {
//   themeValue.value = value
//   appStore.setTheme(value)
//   // location.reload()
// }
</script>

<template>
  <div class="mx-auto max-w-[600px] my-20">
    <NH2 class="font-bold">
      Sun-Panel <span class="text-sm">( For Browser Extension )</span> {{ t('common.settings') }}
    </NH2>

    <NCard style="border-radius: 1rem">
      <template #header>
        {{ $t('settings.interface') }}
      </template>

      <div class="mt-[10px]">
        <div class="text-slate-500 font-bold">
          {{ $t('common.language') }}
        </div>
        <div class="max-w-[200px]">
          <NSelect v-model:value="languageValue" :options="languageOptions" @update-value="handleChangeLanuage" />
        </div>
      </div>

      <!-- <div class="mt-[10px]">
        <div class="text-slate-500 font-bold">
          主题
        </div>
        <div class="max-w-[200px]">
          <NSelect v-model:value="themeValue" :options="themeOptions" @update-value="handleChangeTheme" />
        </div>
      </div> -->
    </NCard>

    <NCard style="border-radius: 1rem;margin-top: 10px;">
      <template #header>
        {{ t('common.newTab') }}
      </template>

      <NForm ref="homePageFormRef" :label-width="80" :model="homePageFormValue" :rules="homePageRules" size="small">
        <!-- <NDivider title-placement="left">
          {{ t('settings.homePageUrl') }}
        </NDivider> -->

        <div class="my-2">
          <NAlert type="info" closable size="small">
            {{ t('settings.homePageUrlNote') }}
          </NAlert>
        </div>

        <NFormItem path="url">
          <template #label>
            <div class="text-slate-500 font-bold">
              {{ t('settings.mainUrl') }}
            </div>
          </template>
          <NInput v-model:value="homePageFormValue.url" />
        </NFormItem>

        <NFormItem path="spareUrl">
          <template #label>
            <div class="text-slate-500 font-bold">
              {{ t('settings.spareUrl') }}
            </div>
          </template>
          <NInput v-model:value="homePageFormValue.spareUrl" />
        </NFormItem>

        <NFormItem>
          <template #label>
            <span class="flex items-center text-slate-500 font-bold">
              [Beta] {{ t('settings.homePageInIframe') }}
              <STip class="text-base flex items-center">
                <div class=" max-w-[400px]">
                  {{ t('setting.homePageInIframeTip') }}
                </div>
              </STip>
            </span>
          </template>
          <NSwitch v-model:value="homePageFormValue.homePageInIframe" @update:value="handleUpdatehomePageInIframe" />
        </NFormItem>

        <NFormItem>
          <div class="flex justify-end">
            <NButton attr-type="button" type="success" @click="handleSaveHomePageConfig">
              {{ t('common.save') }}
            </NButton>
          </div>
        </NFormItem>
      </NForm>
    </NCard>

    <NCard style="border-radius: 1rem;margin-top: 10px;">
      <template #header>
        OpenAPI
      </template>

      <div class="my-2">
        <NAlert type="info" closable size="small">
          <div class="leading-6">
            <div>
              <span class="mr-1 text-slate-500">{{ t('settings.openAPIPathLabel') }}</span>{{ openApiGuidePath }}
            </div>
            <div>{{ t('settings.openAPINote', { version: openApiMinVersion }) }}</div>
          </div>
        </NAlert>
      </div>

      <NForm ref="openApiFormRef" :label-width="80" :model="openApiFormValue" :rules="openApiRules" size="small">
        <NFormItem path="apiVersion">
          <template #label>
            <span class="text-slate-500 font-bold">
              {{ t('settings.apiVersion') }}
            </span>
          </template>
          <NSelect
            v-model:value="openApiFormValue.apiVersion" :options="apiVersionOptions"
            class="max-w-[200px]" @update:value="handleChangeApiVersion"
          />
        </NFormItem>

        <NFormItem path="host">
          <template #label>
            <span class="text-slate-500 font-bold">
              {{ t('common.urlAddress') }}
            </span>
            <span class="text-slate-400">
              (eg: {{ openApiPathExample }})
            </span>
          </template>
          <NInput v-model:value="openApiFormValue.host" :placeholder="`eg: ${openApiPathExample}`" />
        </NFormItem>
        <NFormItem label="Token" path="token">
          <template #label>
            <span class="text-slate-500 font-bold">
              Token
            </span>
          </template>
          <div class="w-full">
            <div class="flex items-center gap-2">
              <NInput v-model:value="openApiFormValue.token" type="password" class="flex-1" />
              <NButton
                attr-type="button" type="info"
                :disabled="openApiFormValue.host === '' || openApiFormValue.token === ''"
                :loading="isConnectionTesting" @click="handleConnectionTest"
              >
                {{ t('common.connectionTest') }}
              </NButton>
            </div>
            <div
              v-if="connectionTestResult"
              class="mt-1 text-xs leading-5"
              :class="connectionTestResult.type === 'success' ? 'text-green-600' : 'text-red-500'"
            >
              {{ connectionTestResult.text }}
            </div>
          </div>
        </NFormItem>

        <NFormItem>
          <NButton attr-type="button" type="success" @click="handleSaveOpenAPIConfig">
            {{ t('common.save') }}
          </NButton>
        </NFormItem>
      </NForm>
    </NCard>

    <NCard style="border-radius: 1rem;margin-top: 10px;">
      <template #header>
        {{ t('about.title') }}
      </template>

      <div class="flex flex-col items-center gap-1 py-4">
        <!-- <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#4EB4BC] to-[#2d8b92] text-2xl font-bold text-white shadow-md">
          S
        </div> -->
        <div class="mt-2 text-base font-semibold">
          Sun-Panel <span class="text-sm font-normal text-slate-400">( For Browser Extension )</span>
        </div>
        <div class="text-xs text-slate-400">
          {{ t('about.version') }} v{{ versionName }}
        </div>
      </div>

      <NDivider style="margin: 0 0 12px;" />

      <div class="flex flex-col gap-3 text-sm">
        <div class="flex items-center justify-between">
          <span class="text-slate-500">{{ t('about.officialWebsite') }}</span>
          <a
            href="https://doc.sun-panel.top" target="_blank" rel="noopener noreferrer"
            class="font-medium text-[#4EB4BC] transition-colors hover:text-[#2d8b92] hover:underline"
          >
            Sun-Panel.Top
          </a>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-slate-500">{{ t('about.openSource') }}</span>
          <a
            href="https://github.com/hslr-s/sun-panel-browser-extension" target="_blank" rel="noopener noreferrer"
            class="font-medium text-[#4EB4BC] transition-colors hover:text-[#2d8b92] hover:underline"
          >
            GitHub
          </a>
        </div>
      </div>

      <NDivider style="margin: 12px 0;" />

      <div class="text-center text-xs leading-5 text-slate-400">
        <a target="_blank" href="https://doc.sun-panel.top/openapi/v1">{{ t('about.openApiNote') }}</a>
      </div>
    </NCard>
  </div>
</template>
