declare namespace BaseType{
  interface OpenAPIConfig {
    host: string
    token: string
    /** OpenAPI 版本，缺省时按 host 推断（含 /openapi/v1 视为 v1，否则 v2） */
    apiVersion?: 'v1' | 'v2'
  }

  interface HomePageConfig {
    url: string
    spareUrl: string
    homePageInIframe: boolean
  }
}
