<script lang="ts" setup>
import { computed, h, onMounted, ref } from 'vue'
import type { FormInst, FormItemRule } from 'naive-ui'
import { NAlert, NButton, NCard, NCheckbox, NFlex, NForm, NFormItem, NImage, NInput, NSelect, NSwitch, createDiscreteApi } from 'naive-ui'
import * as cheerio from 'cheerio'
import { isValidHttpUrl } from '@/util/verifyRules'
import { STip } from '@/components'
import { OpenApiV2Error, postRequest } from '@/util/request'
import { supportedSunPanelVersion } from '@/util/versionComparison'
import { removeTrailingSlash } from '@/util/cmn'
import { getSunPanelVersion } from '@/api'
import { createV2ItemCard, getV2ItemCardGroups, getV2Version, uploadV2GalleryFile } from '@/api/v2'
import type { V2CreateItemCardPayload, V2ItemCardGroup } from '@/api/v2'
import type { ApiVersion } from '@/util/openApi'
import { downloadIconAsFile, getNonProRateLimit, isRateLimitReason, normalizeOpenApiHost, resolveApiVersion } from '@/util/openApi'

defineProps({
  msg: String,
})
const { t, locale } = useI18n()

type OpenAPIConfig = BaseType.OpenAPIConfig

interface ImageListItem {
  iconUrl: string
  checked: boolean
}

/** V1 分组结构，协议未变，保持原样 */
interface ItemGroupListItem {
  onlyName?: string
  title: string
  itemGroupID: number
}

interface ListResp<T> {
  list: T
  count: number
}

type PopupErrorKey = 'popup.tokenInvalid' | 'popup.iconDownloadFail' | 'popup.iconUploadFail' | 'popup.saveCardFail'
type RateLimitScene = 'icon' | 'card'

/** 标题上限 20 个字符，超长时校验拦截保存（不截断） */
const TITLE_MAX_LENGTH = 20

const PRO_PURCHASE_URL = 'https://pro.sun-panel.top'

const OPENAPI_DOC_HOST = 'https://doc.sun-panel.top'

const formRef = ref<FormInst | null>(null)
const ms = createDiscreteApi(['message'])
const currentUrl = ref('')
const webSiteIcons = ref<ImageListItem[]>([])
const isSumitLoading = ref(false)
const isSaveSuccess = ref(false)
const itemGroupList = ref<ItemGroupListItem[]>([])
const sunPanelVersion = ref('')
const apiVersion = ref<ApiVersion>('v2')
const v2CheckFailed = ref(false)
const openApiConfig = ref<OpenAPIConfig>({
  host: '',
  token: '',
})
const formValue = ref({
  title: '',
  url: '',
  lanUrl: '',
  iconUrl: '',
  description: '',
  itemGroupID: 0,
  isSaveIcon: true,
  // cardSize: 1=1×1，2=1×2，4=2×2（普通图标卡片在 V2 UI 中支持这三种尺寸）
  cardSize: 1,
  // 1×2 默认隐藏标题，其他尺寸默认显示；切换尺寸时按默认值覆盖，之后用户可自行修改
  showTitle: true,
  // 仅 1×2 展示该开关；默认关闭，切换离开 1×2 时重置，避免带上无效配置
  showDescription: false,
})

const isV2 = computed(() => apiVersion.value === 'v2')

// 官方 API 文档：中文 V2 文档已发布；英文站暂无 V2 文档，V2 时统一回退到中文 V2，避免 404
const openApiDocUrl = computed(() => {
  if (isV2.value)
    return `${OPENAPI_DOC_HOST}/zh_cn/openapi/v2/`
  const isZh = locale.value.toLowerCase().startsWith('zh')
  return `${OPENAPI_DOC_HOST}${isZh ? '/zh_cn' : ''}/openapi/v1/`
})
const minSupportedVersion = computed(() => (isV2.value ? '2.0.3' : '1.7.0'))
const isVersionSupported = computed(() => {
  return sunPanelVersion.value !== '' && supportedSunPanelVersion(minSupportedVersion.value, sunPanelVersion.value)
})
const isOpenApiConfigured = computed(() => openApiConfig.value.host !== '' && openApiConfig.value.token !== '')
const isSaveDisabled = computed(() => {
  if (isSaveSuccess.value || !isOpenApiConfigured.value)
    return true
  // V2 依赖 Sun-Panel v2.0.3+，探测失败时不允许提交
  return isV2.value && (!isVersionSupported.value)
})

// 对齐 Sun-Panel V2 前端普通图标卡片支持的尺寸：[1, 2, 4]（1×1、1×2、2×2）。
// OpenAPI 文档虽然接受 3/5/6/20，但创建出的卡片在 V2 UI 编辑时不支持这些尺寸。
const cardSizeOptions = [
  { label: '1×1', value: 1 },
  { label: '1×2', value: 2 },
  { label: '2×2', value: 4 },
]

/** 切换尺寸时重置展示选项：1×2 默认隐藏标题并显示描述开关，其他尺寸默认显示标题 */
function handleChangeCardSize(value: number) {
  formValue.value.showTitle = value !== 2
  formValue.value.showDescription = false
}

const rules = {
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

  title: [
    {
      required: true,
      message: t('form.required'),
      trigger: ['blur'],
    },
    {
      max: TITLE_MAX_LENGTH,
      message: t('form.maxLimit', { length: TITLE_MAX_LENGTH }),
      trigger: ['input', 'blur'],
    },
  ],

  iconUrl: {
    required: true,
    message: t('form.required'),
    trigger: ['input', 'blur'],
  },

  lanUrl: {
    message: t('form.httpUrlIncorrect'),
    trigger: ['input', 'blur'],
    validator(rule: FormItemRule, value: string) {
      return value === '' || isValidHttpUrl(value)
    },
  },
}

function getV2Config() {
  return {
    host: normalizeOpenApiHost(openApiConfig.value.host, 'v2'),
    token: openApiConfig.value.token,
  }
}

function handleSetting() {
  browser.tabs.create({ url: 'settings.html' })
}

async function getUrl() {
  // browser.tabs.query
  // currentUrl.value = window.location.href;
  await browser.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
    const currentTab = tabs[0]
    currentUrl.value = currentTab.url || ''
    formValue.value.title = currentTab.title || ''
    // console.log(`当前页面地址是：${currentUrl.value}`)
  })
}

/** V1 分组处理：协议未变，保持原始逻辑，只认 itemGroupID */
function applyItemGroupList(list: ItemGroupListItem[]) {
  itemGroupList.value = list
  if (list.length > 0) {
    formValue.value.itemGroupID = list[0].itemGroupID
  }
}

/** V2 分组处理：新文档主键是 id，旧服务端返回 itemGroupID，归一到 itemGroupID 供下拉共用 */
function applyItemGroupListV2(list: V2ItemCardGroup[]) {
  const normalized: ItemGroupListItem[] = (list || []).map(item => ({
    ...item,
    itemGroupID: item.id ?? item.itemGroupID ?? 0,
  }))
  itemGroupList.value = normalized
  if (normalized.length > 0) {
    formValue.value.itemGroupID = normalized[0].itemGroupID
  }
}

async function getItemGroupList() {
  const url = `${removeTrailingSlash(openApiConfig.value.host)}/itemGroup/getList`
  await postRequest<ListResp<ItemGroupListItem[]>>({
    url,
    headers: { token: openApiConfig.value.token },
    data: {},
  }).then(({ data }) => {
    applyItemGroupList(data.list)
  }).catch((res) => {
    if (res.code === 1000) {
      ms.message.error(t('popup.tokenInvalid'))
      return
    }
    ms.message.error(t('popup.loadGroupFail'))
  })
}

async function getItemGroupListV2() {
  try {
    const list = await getV2ItemCardGroups(getV2Config())
    applyItemGroupListV2(list || [])
  }
  catch (err) {
    console.error(err)
    if (err instanceof OpenApiV2Error && err.reason === 'UNAUTHENTICATED') {
      ms.message.error(t('popup.tokenInvalid'))
      return
    }
    ms.message.error(t('popup.loadGroupFail'))
  }
}

function getIcoLinks(html: string): string[] {
  const $ = cheerio.load(html)
  const links: string[] = []
  const seen = new Set<string>()

  $('link[rel="shortcut icon"], link[rel="icon"]').each((_, element) => {
    const href = $(element).attr('href')
    if (href && !seen.has(href)) {
      seen.add(href)
      links.push(href)
    }
  })

  return links
}

/** 只读取页面头部的前 N 字节，足够解析 <link rel="icon">，避免下载整页大文档 */
const MAX_HTML_BYTES = 256 * 1024

async function fetchWebsiteSource(url: string) {
  try {
    const response = await fetch(url)
    if (!response.body)
      return await response.text()

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let html = ''
    let received = 0

    while (received < MAX_HTML_BYTES) {
      const { done, value } = await reader.read()
      if (done)
        break
      // 流式解码，省掉 chunks 数组与二次 buffer 拷贝；stream:true 会正确处理跨 chunk 的多字节字符
      html += decoder.decode(value, { stream: true })
      received += value.length
    }
    // 提前终止读取时流可能已关闭，显式吞掉 cancel 的 rejection，避免 unhandled rejection
    reader.cancel().catch(() => {})

    return html + decoder.decode()
  }
  catch (error) {
    console.error('Error fetching website source:', error)
    return null
  }
}

function parseIconUrl(url: string, baseUrl: string): string {
  // new URL 已按 baseUrl 把相对地址解析为绝对地址，data:/blob: 等也能原样保留；
  // 原先的非 http(s) 分支会把 data: URI 拼成 baseUrl + 'data:...' 这种无效地址
  try {
    return new URL(url, baseUrl).toString()
  }
  catch {
    // 畸形 href 只丢弃当前图标，不让整个列表解析中断
    return ''
  }
}

async function getIconAndUrl() {
  await getUrl()
  webSiteIcons.value = []
  // currentUrl.value = 'http://192.168.3.41/cgi-bin/luci/'
  formValue.value.url = currentUrl.value

  // 非 http(s) 页面（chrome://、about: 等）无法抓取图标，直接结束，避免无效请求和 URL 解析报错
  if (!isValidHttpUrl(currentUrl.value))
    return

  fetchWebsiteSource(currentUrl.value).then((html) => {
    if (html) {
      const icons = getIcoLinks(html || '')

      for (let i = 0; i < icons.length; i++) {
        const element = icons[i]
        const iconUrl = parseIconUrl(element, currentUrl.value)
        if (!iconUrl)
          continue
        webSiteIcons.value.push({ iconUrl, checked: webSiteIcons.value.length === 0 })
        if (webSiteIcons.value.length === 1) {
          formValue.value.iconUrl = iconUrl
        }
      }

      if (webSiteIcons.value.length === 0) {
        const urlObj = new URL(currentUrl.value)
        // 没有找到图标使用默认图标
        const iconUrl = `${urlObj.protocol}//${urlObj.host}/favicon.ico`
        webSiteIcons.value.push({ iconUrl, checked: true })
        formValue.value.iconUrl = iconUrl
      }
    }
  })
}

function handleSelectIcon(icon: ImageListItem) {
  formValue.value.iconUrl = icon.iconUrl
  for (let i = 0; i < webSiteIcons.value.length; i++) {
    const element = webSiteIcons.value[i]
    webSiteIcons.value[i].checked = false
    if (element.iconUrl === icon.iconUrl) {
      webSiteIcons.value[i].checked = true
    }
  }
}

/** 限流提示：文案 + 购买 PRO 链接（点击在新标签页打开） */
function renderRateLimitMessage(text: string) {
  return () => h('div', { style: 'line-height:1.6;' }, [
    h('div', text),
    h(
      'a',
      {
        href: PRO_PURCHASE_URL,
        target: '_blank',
        rel: 'noopener noreferrer',
        style: 'color:#2080f0;text-decoration:underline;cursor:pointer;',
      },
      t('popup.buyPro'),
    ),
  ])
}

/**
 * 把服务端给的秒数按量级换成更好读的文案：
 * <60 秒显示秒，<60 分钟显示分钟，再往上显示小时+分钟（都向上取整，避免提前重试又失败）
 */
function buildRetryTip(retryAfter?: number) {
  if (!retryAfter || retryAfter <= 0)
    return t('popup.retryLater')

  const totalSeconds = Math.ceil(retryAfter)
  if (totalSeconds < 60)
    return t('popup.retryInSeconds', { seconds: totalSeconds })

  const totalMinutes = Math.ceil(totalSeconds / 60)
  if (totalMinutes < 60)
    return t('popup.retryInMinutes', { minutes: totalMinutes })

  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return minutes === 0
    ? t('popup.retryInHoursOnly', { hours })
    : t('popup.retryInHours', { hours, minutes })
}

/** 临时：预览限流提示样式，确认效果后连同模板里的按钮一起删除 */
function handlePreviewRateLimitTip() {
  const rateLimit = getNonProRateLimit('GALLERY_UPLOAD_RATE_LIMIT_NON_PRO')
  const text = t('popup.rateLimit', {
    action: t('popup.rateLimitActionCard'),
    window: rateLimit?.windowMinutes ?? 30,
    limit: rateLimit?.limit ?? 10,
    retryTip: buildRetryTip(1200),
  })
  ms.message.error(renderRateLimitMessage(text), { duration: 10000, closable: true })
}

function showV2Error(err: unknown, fallbackKey: PopupErrorKey, scene: RateLimitScene) {
  console.error(err)
  if (!(err instanceof OpenApiV2Error)) {
    ms.message.error(t(fallbackKey))
    return
  }

  if (err.reason === 'UNAUTHENTICATED') {
    ms.message.error(t('popup.tokenInvalid'))
    return
  }

  // 限流：reason 后缀匹配 + 429 兜底，额度数字来自 util/openApi.ts 的 NON_PRO_RATE_LIMITS
  if (err.status === 429 || isRateLimitReason(err.reason)) {
    const action = scene === 'icon' ? t('popup.rateLimitActionIcon') : t('popup.rateLimitActionCard')
    const retryTip = buildRetryTip(err.retryAfter)
    const rateLimit = getNonProRateLimit(err.reason)
    const text = rateLimit
      ? t('popup.rateLimit', { action, window: rateLimit.windowMinutes, limit: rateLimit.limit, retryTip })
      : t('popup.rateLimitNoDetail', { action, retryTip })
    // 限流提示多留一会儿，方便点击购买 PRO 链接
    ms.message.error(renderRateLimitMessage(text), { duration: 10000, closable: true })
    return
  }

  if (err.reason === 'UNSUPPORTED_FILE_FORMAT') {
    ms.message.error(t('popup.iconFormatUnsupported'))
    return
  }

  if (err.reason === 'PRO_LICENSE_REQUIRED' || err.reason === 'PERMISSION_DENIED') {
    ms.message.error(t('popup.proRequired'))
    return
  }

  if (err.reason === 'VALIDATION_FAILED' && err.violations?.length) {
    const violation = err.violations[0]
    const field = violation.field ? `${violation.field}: ` : ''
    ms.message.error(`${t(fallbackKey)} ${field}${violation.detail || violation.reason || ''}`.trim())
    return
  }

  ms.message.error(`${t(fallbackKey)} (${err.reason})`)
}

/** V1：单次 item/create，图标由服务端按 isSaveIcon 处理 */
async function submitV1() {
  // 没有找到图标使用默认图标
  const url = `${removeTrailingSlash(openApiConfig.value.host)}/item/create`
  // cardSize / showTitle / showDescription 是 V2 字段，V1 请求体保持原样不携带
  const v1FormValue = {
    title: formValue.value.title,
    url: formValue.value.url,
    lanUrl: formValue.value.lanUrl,
    iconUrl: formValue.value.iconUrl,
    description: formValue.value.description,
    itemGroupID: formValue.value.itemGroupID,
    isSaveIcon: formValue.value.isSaveIcon,
  }
  isSumitLoading.value = true
  await postRequest({
    url,
    headers: { token: openApiConfig.value.token },
    data: v1FormValue,
  }).then(() => {
    ms.message.success(t('common.saveSuccess'))
    isSaveSuccess.value = true // 保存成功禁止再次保存
  }).catch((res) => {
    if (res.code === 1000) {
      ms.message.error(t('popup.tokenInvalid'))
      return
    }
    // 勾选“同时保存图标”时图标由服务端下载，下载失败是最常见原因，给出针对性提示；其余统一提示保存失败
    if (formValue.value.isSaveIcon) {
      ms.message.error(t('popup.iconDownloadFail'))
      return
    }
    ms.message.error(t('popup.saveCardFail'))
  })

  isSumitLoading.value = false
}

/** V2：先下载并上传图标到私有图库，拿到 fileUrl 后再创建卡片 */
async function submitV2() {
  isSumitLoading.value = true
  const config = getV2Config()
  let iconSrc = formValue.value.iconUrl
  let loadingMessage: { destroy: () => void } | null = null

  if (formValue.value.isSaveIcon) {
    loadingMessage = ms.message.loading(t('popup.iconUploading'), { duration: 0 })

    let iconFile: File
    try {
      iconFile = await downloadIconAsFile(formValue.value.iconUrl)
    }
    catch (err) {
      console.error(err)
      loadingMessage.destroy()
      loadingMessage = null
      isSumitLoading.value = false
      ms.message.error(t('popup.iconDownloadFail'))
      return
    }

    try {
      const { fileUrl } = await uploadV2GalleryFile(config, iconFile)
      iconSrc = fileUrl
    }
    catch (err) {
      loadingMessage.destroy()
      loadingMessage = null
      isSumitLoading.value = false
      showV2Error(err, 'popup.iconUploadFail', 'icon')
      return
    }

    loadingMessage.destroy()
    loadingMessage = null
  }

  const payload: V2CreateItemCardPayload = {
    title: formValue.value.title,
    url: formValue.value.url,
    lanUrl: formValue.value.lanUrl,
    description: formValue.value.description,
    icon: {
      type: 2,
      src: iconSrc,
      text: '',
      svgShrink: false,
    },
    cardSize: formValue.value.cardSize,
    showTitle: formValue.value.showTitle,
    showDescription: formValue.value.showDescription,
  }
  // 分组 ID 为 0 时不传，交给服务端放进默认分组
  if (formValue.value.itemGroupID) {
    // 新文档字段为 itemCardGroupId，同时带 itemGroupID 兼容未升级的服务端
    payload.itemCardGroupId = formValue.value.itemGroupID
    payload.itemGroupID = formValue.value.itemGroupID
  }

  try {
    await createV2ItemCard(config, payload)
    ms.message.success(t('common.saveSuccess'))
    isSaveSuccess.value = true // 保存成功禁止再次保存
  }
  catch (err) {
    showV2Error(err, 'popup.saveCardFail', 'card')
  }
  finally {
    isSumitLoading.value = false
  }
}

async function submit() {
  if (isV2.value) {
    await submitV2()
    return
  }
  await submitV1()
}

function handleSave(e: MouseEvent) {
  e.preventDefault()
  formRef.value?.validate((errors) => {
    if (!errors) {
      submit()
    }
    else {
      console.error(errors)
      // 标题超长单独提示，明确告诉用户需要改到 20 个字符以内
      if (formValue.value.title.length > TITLE_MAX_LENGTH) {
        ms.message.error(t('form.maxLimit', { length: TITLE_MAX_LENGTH }))
        return
      }
      ms.message.error(t('form.error'))
    }
  })
}

async function refreshV2Info() {
  try {
    const data = await getV2Version(getV2Config())
    sunPanelVersion.value = data.version || ''
    v2CheckFailed.value = !isVersionSupported.value
    if (isVersionSupported.value) {
      await getItemGroupListV2()
    }
  }
  catch (err) {
    console.error(err)
    sunPanelVersion.value = ''
    v2CheckFailed.value = true
    if (err instanceof OpenApiV2Error && err.reason === 'UNAUTHENTICATED') {
      ms.message.error(t('popup.tokenInvalid'))
    }
  }
}

onMounted(async () => {
  await storage.getItem<OpenAPIConfig>('local:openAPIConfig').then((cfg) => {
    if (cfg) {
      openApiConfig.value = cfg
    }
  })

  apiVersion.value = resolveApiVersion(openApiConfig.value)

  // 未配置 OpenAPI 时不发探测请求（避免空 host 的相对请求失败刷错误日志）
  if (isOpenApiConfigured.value) {
    if (isV2.value) {
      refreshV2Info()
    }
    else {
      getSunPanelVersion<SunPanelVersion.Info>().then(({ data }) => {
        sunPanelVersion.value = data.version
        if (supportedSunPanelVersion('1.7.0', data.version)) {
          getItemGroupList()
        }
      })
    }
  }

  getIconAndUrl()
})
</script>

<template>
  <div class="my-2 text-lg font-bold text-zinc-700">
    <div class="flex items-center">
      <div>
        {{ t('popup.addCurrentSiteToSunPanel') }}
      </div>

      <STip class="mx-2 flex items-center">
        <div class="max-w-[200px]">
          <div>{{ t('popup.functionDescription') }}</div>
          <i18n-t keypath="popup.openApiPowered" tag="div" class="mt-1">
            <template #openapi>
              <a
                :href="openApiDocUrl" target="_blank" rel="noopener noreferrer"
                class="text-[#2080f0] underline"
              >OpenAPI</a>
            </template>
          </i18n-t>
        </div>
      </STip>

      <span class="ml-auto text-xs font-normal text-zinc-400">
        OpenAPI {{ apiVersion.toUpperCase() }}
      </span>

      <!-- <NButton size="tiny" type="info" ghost circle @click="getIconAndUrl">
        <template #icon>
          <RefreshIcon />
        </template>
      </NButton> -->
    </div>
  </div>

  <NAlert v-if="!isOpenApiConfigured" type="error" class="my-2" size="small">
    {{ t('popup.noSetOpenAPIUrl') }}
    <div class="text-[blue] cursor-pointer" @click="handleSetting">
      {{ t('popup.goSet') }}
    </div>
  </NAlert>

  <NAlert v-else-if="isV2 && v2CheckFailed" type="warning" class="my-2" size="small">
    <div>
      {{ t('popup.apiV2NotReady', { version: 'v2.0.3' }) }}
    </div>
    <div class="text-[blue] cursor-pointer" @click="handleSetting">
      {{ t('popup.goSet') }}
    </div>
  </NAlert>

  <NCard style="border-radius: 1rem;margin-bottom: 20px;" size="small" embedded>
    <NForm ref="formRef" :label-width="80" :model="formValue" :rules="rules" size="small">
      <NFormItem path="itemGroupID">
        <template #label>
          <NFlex>
            {{ t('popup.itemGroup') }}
            <STip
              v-if="!isVersionSupported"
              class="flex items-center text-sm text-orange-600"
            >
              <div class="max-w-[200px]">
                ({{ t('common.unSupportSunPanelVersionWarning', { version: `v${minSupportedVersion}` }) }})
                <template v-if="!isV2">
                  <br>
                  {{ t('popup.unSupportSunPanelVersionGroupWarning', { version: 'v1.7.0' }) }}
                </template>
              </div>
            </STip>
          </NFlex>
        </template>
        <NSelect
          v-model:value="formValue.itemGroupID"
          :disabled="!isVersionSupported"
          :options="itemGroupList" label-field="title" value-field="itemGroupID"
        />
      </NFormItem>

      <NFormItem v-if="isV2" path="cardSize">
        <template #label>
          <NFlex>
            {{ t('popup.cardSize') }}
            <STip class="flex items-center text-sm">
              <div class="max-w-[200px]">
                {{ t('popup.cardSizeTip') }}
              </div>
            </STip>
          </NFlex>
        </template>
        <div class="flex w-full flex-col gap-2">
          <NSelect
            v-model:value="formValue.cardSize"
            style="width: 110px;"
            :disabled="!isVersionSupported"
            :options="cardSizeOptions"
            @update:value="handleChangeCardSize"
          />
          <div class="flex w-full items-center justify-between">
            <span class="text-sm text-zinc-500">{{ t('popup.showTitle') }}</span>
            <NSwitch v-model:value="formValue.showTitle" :disabled="!isVersionSupported" />
          </div>
          <div v-if="formValue.cardSize === 2" class="flex w-full items-center justify-between">
            <span class="text-sm text-zinc-500">{{ t('popup.showDescription') }}</span>
            <NSwitch v-model:value="formValue.showDescription" :disabled="!isVersionSupported" />
          </div>
        </div>
      </NFormItem>

      <NFormItem path="iconUrl">
        <template #label>
          <div class="flex items-center">
            {{ t('popup.iconObtained') }}
          </div>
        </template>
        <div>
          <div>
            <NImage
              v-for="icon, index in webSiteIcons" :key="index" preview-disabled :src="icon.iconUrl"
              class="cursor-pointer"
              style="width: 50px;height: 50px;border-radius: 5px;margin-right: 10px;padding:2px;box-shadow:  0px 0px 5px gray;"
              :style="icon.checked ? 'border:2px #4EB4BC solid;' : 'border:1px #C1C6CC solid;'"
              @click="handleSelectIcon(icon)"
            />
          </div>
          <div class="mt-2">
            <NCheckbox
              v-model:checked="formValue.isSaveIcon"
              :disabled="!isVersionSupported"
            >
              <NFlex :gap="2">
                {{ t('popup.saveIcon') }}
                <STip class="flex items-center text-sm ">
                  <div class="max-w-[200px]">
                    {{ isV2 ? t('popup.v2SaveIconFileText') : t('popup.saveIconFileText', { version: 'v1.7.0' }) }}
                  </div>
                </STip>

                <STip
                  v-if="!isVersionSupported"
                  class="flex items-center text-sm text-orange-600"
                >
                  <div class="max-w-[200px]">
                    ({{ t('common.unSupportSunPanelVersionWarning', { version: `v${minSupportedVersion}` }) }})
                    <template v-if="!isV2">
                      <br>
                      {{ t('popup.unSupportSunPanelVersionSaveIconWarning', { version: 'v1.7.0' }) }}
                    </template>
                  </div>
                </STip>
              </NFlex>
            </NCheckbox>
          </div>
        </div>
      </NFormItem>

      <NFormItem :label="t('common.title')" path="title">
        <NInput
          v-model:value="formValue.title" size="small"
          :disabled="!isOpenApiConfigured"
        />
      </NFormItem>

      <NFormItem :label="t('common.description')" path="description">
        <NInput
          v-model:value="formValue.description"
          :disabled="!isOpenApiConfigured"
        />
      </NFormItem>

      <NFormItem :label="t('common.defaultAddress')" path="url">
        <NInput v-model:value="formValue.url" :disabled="!isOpenApiConfigured" />
      </NFormItem>

      <NFormItem :label="t('popup.lanAddress')" path="lanUrl">
        <NInput v-model:value="formValue.lanUrl" :disabled="!isOpenApiConfigured" />
      </NFormItem>

      <NButton
        size="small" type="success" style="width: 100%;"
        :disabled="isSaveDisabled" :loading="isSumitLoading"
        @click="handleSave"
      >
        {{ t('common.save') }}
      </NButton>

      <!-- 临时预览按钮：确认限流提示效果后删除 -->
      <NButton size="tiny" dashed style="width: 100%; margin-top: 8px;" @click="handlePreviewRateLimitTip">
        预览限流提示（临时）
      </NButton>
    </NForm>
  </NCard>

  <!-- <div>{{ currentUrl }}</div> -->
</template>
