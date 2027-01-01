import { push as statisticsPush } from '@/util/statistics'
import { isValidHttpUrl } from '@/util/verifyRules'
import { browserNewTab } from '@/util/nativeNewTab'

async function openBrowserNewTab() {
  if (!browserNewTab.url)
    return

  try {
    // 必须指定当前页的 ID，避免后台新建标签页时导航到用户正在浏览的页面。
    const tab = await browser.tabs.getCurrent()
    if (tab?.id == null)
      return

    await browser.tabs.update(tab.id, { url: browserNewTab.url })
  }
  catch (err) {
    // 浏览器拒绝导航时保留空白页，不重试。
    console.warn('Could not open the browser new tab page', err)
  }
}

async function resolveHomePage({ url, spareUrl }: BaseType.HomePageConfig) {
  if (!spareUrl || !isValidHttpUrl(spareUrl))
    return url

  // 主地址首次可达就打开，仅在请求失败或超时时重试一次。
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 200)
    try {
      await fetch(url, { method: 'HEAD', mode: 'no-cors', signal: controller.signal })
      return url
    }
    catch {
      // 两次都无法连接才使用备用地址。
    }
    finally {
      clearTimeout(timeout)
    }
  }

  return spareUrl
}

async function openNewTab() {
  const config = await storage.getItem<BaseType.HomePageConfig>('local:homePageConfig')
  if (config?.enabled === false)
    return openBrowserNewTab()

  statisticsPush()
  if (!config?.url || !isValidHttpUrl(config.url)) {
    const { mount } = await import('./mount')
    mount()
    return
  }

  const url = await resolveHomePage(config)
  if (!config.homePageInIframe) {
    location.replace(url)
    return
  }

  // 先让浏览器加载首页，浮动工具栏随后挂载。
  const frame = document.createElement('iframe')
  frame.id = 'iframe-sun-panel'
  frame.title = 'Sun-Panel'
  frame.src = url
  document.body.prepend(frame)

  const { mount } = await import('./mount')
  mount(config, url)
}

openNewTab()
