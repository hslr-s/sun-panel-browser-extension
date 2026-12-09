import type { OpenApiV2Config } from '@/util/request'
import { requestOpenApiV2, uploadOpenApiV2 } from '@/util/request'

export interface V2VersionInfo {
  version: string
  versionCode?: number
}

export interface V2ItemCardGroup {
  /** 新文档分组主键为 id；旧服务端返回 itemGroupID，两者兼容 */
  id?: number
  itemGroupID?: number
  onlyName?: string
  title: string
  description?: string
  sort?: number
  publicVisitHide?: boolean
  hidden?: boolean
  style?: { showTitle?: boolean }
}

export interface V2ItemCardIcon {
  type: number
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
  cardSize?: number
  showTitle?: boolean
  showDescription?: boolean
  background?: string
  openMethod?: number
  textColor?: string
  customUrls?: Array<{ name: string, url: string }>
  remarks?: string
  /** 新文档字段为 itemCardGroupId；同时带 itemGroupID 兼容未升级的服务端 */
  itemCardGroupId?: number
  itemGroupID?: number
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

/** POST /openapi/v2/gallery/uploads，type=2 表示图标 */
export function uploadV2GalleryFile(config: OpenApiV2Config, file: File) {
  return uploadOpenApiV2(config, file, 2)
}
