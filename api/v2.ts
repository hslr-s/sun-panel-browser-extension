import type { OpenApiV2Config } from '@/util/request'
import { requestOpenApiV2, uploadOpenApiV2 } from '@/util/request'

export interface V2VersionInfo {
  version: string
  versionCode?: number
}

/** 普通卡片尺寸，V2 文档使用字符串枚举且只有三种 */
export type V2CardSize = '1x1' | '1x2' | '2x2'

/** 图标类型，V2 文档使用字符串枚举 */
export type V2IconType = 'text' | 'imageUrl' | 'onlineIcon'

/** 打开方式，V2 文档使用字符串枚举 */
export type V2OpenMethod = 'currentTab' | 'newTab' | 'modal'

export interface V2ItemCardGroup {
  id: number
  onlyName?: string
  title: string
  description?: string
  sort?: number
  publicVisitHide?: boolean
  hidden?: boolean
  style?: { showTitle?: boolean }
}

export interface V2ItemCardIcon {
  type: V2IconType
  src?: string
  text?: string
  svgShrink?: boolean
}

export interface V2CreateItemCardPayload {
  onlyName?: string
  icon?: V2ItemCardIcon
  iconUrl?: string
  title?: string
  url: string
  lanUrl?: string
  description?: string
  cardSize?: V2CardSize
  showTitle?: boolean
  showDescription?: boolean
  background?: string
  openMethod?: V2OpenMethod
  textColor?: string
  customUrls?: Array<{ name: string, url: string }>
  remarks?: string
  itemCardGroupId?: number
}

/** 创建/查询卡片成功响应：请求体字段 + 文档返回的只读字段 */
export interface V2ItemCardResp extends V2CreateItemCardPayload {
  id?: number
  itemCardGroupOnlyName?: string
}

/** GET /openapi/v2/version */
export function getV2Version(config: OpenApiV2Config) {
  return requestOpenApiV2<V2VersionInfo>(config, '/version')
}

/** GET /openapi/v2/itemCardGroups */
export function getV2ItemCardGroups(config: OpenApiV2Config) {
  return requestOpenApiV2<V2ItemCardGroup[]>(config, '/itemCardGroups')
}

/** POST /openapi/v2/itemCards */
export function createV2ItemCard(config: OpenApiV2Config, payload: V2CreateItemCardPayload) {
  return requestOpenApiV2<V2ItemCardResp>(config, '/itemCards', {
    method: 'POST',
    body: payload,
  })
}

/** POST /openapi/v2/gallery/uploads，type=cardIcon 表示图标 */
export function uploadV2GalleryFile(config: OpenApiV2Config, file: File) {
  return uploadOpenApiV2(config, file, 'cardIcon')
}
