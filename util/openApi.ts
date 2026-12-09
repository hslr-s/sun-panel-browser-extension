export type ApiVersion = 'v1' | 'v2'

/** 新配置默认使用 V2 */
export const DEFAULT_API_VERSION: ApiVersion = 'v2'

const OPENAPI_V1_PATTERN = /\/openapi\/v1(?:\/|$)/i
const OPENAPI_V2_PATTERN = /\/openapi\/v2(?:\/|$)/i

/**
 * 根据 host 推断 OpenAPI 版本。
 * 含 /openapi/v1 视为 v1，含 /openapi/v2 视为 v2，都判断不出时使用默认版本 v2。
 */
export function inferApiVersion(host?: string): ApiVersion {
  const value = (host || '').trim()
  if (OPENAPI_V1_PATTERN.test(value))
    return 'v1'
  if (OPENAPI_V2_PATTERN.test(value))
    return 'v2'
  return DEFAULT_API_VERSION
}

/**
 * 解析实际生效的版本：显式配置优先，其次按 host 推断。
 * 老版本扩展保存的 local:openAPIConfig 没有 apiVersion 字段，走推断逻辑。
 */
export function resolveApiVersion(config?: { host?: string, apiVersion?: ApiVersion } | null): ApiVersion {
  if (!config)
    return DEFAULT_API_VERSION
  if (config.apiVersion === 'v1' || config.apiVersion === 'v2')
    return config.apiVersion
  return inferApiVersion(config.host)
}

/**
 * 把 host 归一化为指定版本的 OpenAPI 基础地址。
 * - 已带 /openapi/v1|v2 的，替换版本段
 * - 以 /openapi 结尾的，补上版本段
 * - 只有域名和端口的，补全 /openapi/{version}
 * - 其他自定义前缀原样返回，由用户自己保证地址正确
 */
export function normalizeOpenApiHost(host: string, version: ApiVersion): string {
  const value = (host || '').trim()
  if (!value)
    return ''

  const withoutTrailingSlash = value.replace(/\/+$/, '')

  if (/\/openapi\/v[12]$/i.test(withoutTrailingSlash))
    return withoutTrailingSlash.replace(/\/openapi\/v[12]$/i, `/openapi/${version}`)

  if (/\/openapi$/i.test(withoutTrailingSlash))
    return `${withoutTrailingSlash}/${version}`

  try {
    const url = new URL(withoutTrailingSlash)
    if (url.pathname === '' || url.pathname === '/')
      return `${withoutTrailingSlash}/openapi/${version}`
  }
  catch {
    // 不是合法地址时原样返回，交给表单校验提示
  }

  return withoutTrailingSlash
}

const GALLERY_IMAGE_EXTENSIONS = ['png', 'jpg', 'gif', 'jpeg', 'webp', 'svg', 'ico', 'avif', 'heic']

export interface NonProRateLimit {
  /** 限流窗口内允许的最大调用次数 */
  limit: number
  /** 限流窗口，单位分钟 */
  windowMinutes: number
}

/**
 * 非 PRO 实例的 OpenAPI V2 限流额度，**仅用于提示文案展示**。
 * 服务端调整频率时只需要改这里的数字，提示逻辑不用动。
 * key 用错误响应里的 reason；找不到对应 key 时提示会降级成不带次数的通用文案。
 */
export const NON_PRO_RATE_LIMITS: Record<string, NonProRateLimit> = {
  GALLERY_UPLOAD_RATE_LIMIT_NON_PRO: { limit: 10, windowMinutes: 30 },
  ITEM_CARD_READ_RATE_LIMIT_NON_PRO: { limit: 100, windowMinutes: 30 },
  ITEM_CARD_CREATE_RATE_LIMIT_NON_PRO: { limit: 50, windowMinutes: 30 },
  ITEM_CARD_UPDATE_RATE_LIMIT_NON_PRO: { limit: 50, windowMinutes: 30 },
  ITEM_CARD_BATCH_RATE_LIMIT_NON_PRO: { limit: 20, windowMinutes: 30 },
  SITE_INFO_RESOLVE_RATE_LIMIT_NON_PRO: { limit: 20, windowMinutes: 30 },
  ITEM_CARD_GROUP_ITEMS_RATE_LIMIT_NON_PRO: { limit: 10, windowMinutes: 30 },
}

/** V2 的限流 reason 统一以 _RATE_LIMIT_NON_PRO 结尾，用后缀匹配更抗服务端改名 */
export function isRateLimitReason(reason = ''): boolean {
  return reason.endsWith('_RATE_LIMIT_NON_PRO')
}

export function getNonProRateLimit(reason = ''): NonProRateLimit | null {
  return NON_PRO_RATE_LIMITS[reason] || null
}

const MIME_EXTENSION_MAP: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
  'image/ico': 'ico',
  'image/avif': 'avif',
  'image/heic': 'heic',
}

/** 图库上传接口按扩展名校验格式，这里从地址或 Content-Type 推断扩展名 */
export function guessImageExtension(url: string, mimeType = ''): string {
  try {
    const pathname = new URL(url).pathname
    const filename = pathname.split('/').pop() || ''
    const extension = filename.includes('.') ? filename.split('.').pop()!.toLowerCase() : ''
    if (GALLERY_IMAGE_EXTENSIONS.includes(extension))
      return extension
  }
  catch {
    // 忽略非法地址，继续按 Content-Type 判断
  }

  const pureMimeType = mimeType.split(';')[0].trim().toLowerCase()
  return MIME_EXTENSION_MAP[pureMimeType] || 'png'
}

/**
 * 下载图标并包装成 File，用于上传到 Sun-Panel 图库。
 * 扩展页有 host_permissions，跨域抓取不受 CORS 限制。
 */
export async function downloadIconAsFile(iconUrl: string): Promise<File> {
  const response = await fetch(iconUrl, { credentials: 'omit' })
  if (!response.ok)
    throw new Error(`HTTP ${response.status}`)

  const blob = await response.blob()
  if (blob.size === 0)
    throw new Error('empty file')

  const extension = guessImageExtension(iconUrl, blob.type)
  return new File([blob], `icon.${extension}`, { type: blob.type || `image/${extension}` })
}
