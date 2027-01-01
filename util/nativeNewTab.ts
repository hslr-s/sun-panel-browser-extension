function getBrowserNewTab() {
  // Chrome 和 Edge 共用安装包。直接打开 edge://newtab/ 或 chrome://newtab/ 会再次进入扩展。
  if (import.meta.env.EDGE || (import.meta.env.CHROME && /\bEdg\//.test(navigator.userAgent))) {
    const url = new URL('https://ntp.msn.com/edge/ntp')
    url.searchParams.set('locale', navigator.language)
    url.searchParams.set('title', browser.i18n.getMessage('newTabTitle'))
    return { url: url.href, message: 'settings.homePageDisabledEdge' } as const
  }

  if (import.meta.env.CHROME && /Chrome\//.test(navigator.userAgent) && !/\b(?:OPR|Vivaldi|YaBrowser)\//.test(navigator.userAgent))
    return { url: 'chrome://new-tab-page/', message: 'settings.homePageDisabledChrome' } as const

  return { url: '', message: 'settings.homePageDisabled' } as const
}

export const browserNewTab = getBrowserNewTab()
