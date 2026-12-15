import { removeTrailingSlash } from '@/util/cmn'
import { normalizeOpenApiHost } from '@/util/openApi'

interface RequestParam {
  url: string
  headers?: HeadersInit
  data: any
}

interface PostResponse<T> {
  code: number
  headers?: HeadersInit
  data: T
}

let openApiConfig: BaseType.OpenAPIConfig = {
  host: '',
  token: '',
}

// 获取openApiConfig
getOpenApiConfig()

// async function httpPost({ url, headers = {}, data }: PostRequestParam) {
//   return await fetch(url, {
//     method: 'POST',
//     headers,
//     body: JSON.stringify(data), // 确保data是json字符串
//   })
// }

export async function postRequest<T>({ url, headers = {}, data }: RequestParam): Promise<PostResponse<T>> {
  const combinedHeaders = Object.assign({ 'Content-Type': 'application/json' }, headers)

  const response = await fetch(url, {
    method: 'POST',
    headers: combinedHeaders,
    body: JSON.stringify(data), // 确保data是json字符串
  })

  if (!response.ok) {
    // 如果响应码不是200范围内的，抛出一个错误
    throw new Error(`HTTP error! status: ${response.status}`)
  }

  const jsonResponse: PostResponse<T> = await response.json()

  if (jsonResponse.code !== 0) {
    // 如果业务逻辑的code不是0，返回一个被拒绝的Promise
    return Promise.reject(jsonResponse)
  }

  return jsonResponse
}

async function getOpenApiConfig() {
  await storage.getItem<BaseType.OpenAPIConfig>('local:openAPIConfig').then((cfg) => {
    if (cfg) {
      openApiConfig = cfg
    }
  })
}

export async function postOpenApiRequest<T>({ url, headers = {}, data }: RequestParam): Promise<PostResponse<T>> {
  // if (openApiConfig.host === '' || openApiConfig.token === '') {
  //   getOpenApiConfig()
  // }

  // console.log(openApiConfig);

  (headers as Record<string, string>).token = openApiConfig.token
  url = removeTrailingSlash(openApiConfig.host) + url
  return postRequest<T>({ url, headers, data })
}

// ------------------------- OpenAPI V2 -------------------------
// V2 与 V1 差异：Bearer 认证、GET/POST 语义、响应体不带 code/msg/data 包装，
// 错误响应为 application/problem+json（含 reason/status/detail）。

export type OpenApiV2Config = BaseType.OpenAPIConfig

export interface OpenApiV2Violation {
  field?: string
  reason?: string
  detail?: string
}

export class OpenApiV2Error extends Error {
  reason: string
  status: number
  detail: string
  /** 429 时服务端建议的等待秒数（problem.retryAfter 或 Retry-After 头） */
  retryAfter?: number
  /** 422 时的字段级错误列表 */
  violations?: OpenApiV2Violation[]

  constructor(params: {
    reason: string
    status: number
    detail: string
    retryAfter?: number
    violations?: OpenApiV2Violation[]
  }) {
    super(params.detail || params.reason)
    this.name = 'OpenApiV2Error'
    this.reason = params.reason
    this.status = params.status
    this.detail = params.detail
    this.retryAfter = params.retryAfter
    this.violations = params.violations
  }
}

function buildV2Url(config: OpenApiV2Config, path: string) {
  const base = normalizeOpenApiHost(config.host, 'v2')
  return `${base}${path.startsWith('/') ? '' : '/'}${path}`
}

async function parseV2Response<T>(response: Response): Promise<T> {
  const text = await response.text()
  let body: any = null
  if (text) {
    try {
      body = JSON.parse(text)
    }
    catch {
      body = null
    }
  }

  if (!response.ok) {
    const reason = body?.reason || `HTTP_${response.status}`
    const detail = body?.detail || body?.title || `HTTP ${response.status}`
    const retryAfterHeader = response.headers.get('Retry-After')
    const retryAfterFromHeader = retryAfterHeader ? Number(retryAfterHeader) : Number.NaN
    const retryAfter = typeof body?.retryAfter === 'number'
      ? body.retryAfter
      : (Number.isFinite(retryAfterFromHeader) ? retryAfterFromHeader : undefined)
    const violations = Array.isArray(body?.violations) ? body.violations : undefined
    throw new OpenApiV2Error({ reason, status: response.status, detail, retryAfter, violations })
  }

  return body as T
}

export interface OpenApiV2RequestOptions {
  method?: 'GET' | 'POST'
  body?: unknown
}

export async function requestOpenApiV2<T>(
  config: OpenApiV2Config,
  path: string,
  options: OpenApiV2RequestOptions = {},
): Promise<T> {
  const method = options.method || 'GET'
  const headers: Record<string, string> = {
    Authorization: `Bearer ${config.token}`,
    Accept: 'application/json',
  }

  let body: string | undefined
  if (method === 'POST') {
    headers['Content-Type'] = 'application/json; charset=utf-8'
    body = JSON.stringify(options.body ?? {})
  }

  const response = await fetch(buildV2Url(config, path), { method, headers, body })
  return parseV2Response<T>(response)
}

/** V2 图库文件分类，文档使用字符串枚举 */
export type OpenApiV2GalleryFileType = 'unknown' | 'wallpaper' | 'cardIcon'

/** 上传文件到当前账号的私有图库，multipart/form-data，Content-Type 由浏览器自动带 boundary */
export async function uploadOpenApiV2(
  config: OpenApiV2Config,
  file: File,
  type: OpenApiV2GalleryFileType = 'cardIcon',
): Promise<{ fileUrl: string }> {
  const formData = new FormData()
  formData.append('type', type)
  formData.append('file', file, file.name)

  const response = await fetch(buildV2Url(config, '/gallery/uploads'), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.token}`,
      Accept: 'application/json',
    },
    body: formData,
  })

  return parseV2Response<{ fileUrl: string }>(response)
}
