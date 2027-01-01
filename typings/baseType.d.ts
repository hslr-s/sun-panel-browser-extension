declare namespace BaseType{
  interface OpenAPIConfig {
    host: string
    token: string
  }

  interface HomePageConfig {
    enabled?: boolean
    url: string
    spareUrl: string
    homePageInIframe: boolean
  }
}
