import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
// eslint-disable-next-line test/no-import-node-test -- 构建检查仅使用 Node.js 内置模块
import { test } from 'node:test'

for (const target of ['chrome-mv3', 'firefox-mv2']) {
  test(`${target} 只有完整版接管新标签页`, () => {
    const full = `.output/${target}`
    const lite = `.output/lite/${target}`
    const manifest = dir => JSON.parse(readFileSync(`${dir}/manifest.json`, 'utf8'))
    const original = manifest(full)
    const minimal = manifest(lite)

    assert.equal(original.chrome_url_overrides?.newtab, 'newtab.html')
    assert.ok(existsSync(`${full}/newtab.html`))
    assert.equal(minimal.chrome_url_overrides?.newtab, undefined)
    assert.ok(!existsSync(`${lite}/newtab.html`))
    assert.notEqual(minimal.name, original.name)
    assert.deepEqual(minimal.permissions, original.permissions)
    assert.deepEqual(minimal.host_permissions, original.host_permissions)
    for (const dir of [full, lite]) {
      assert.ok(existsSync(`${dir}/settings.html`))
      assert.ok(existsSync(`${dir}/popup.html`))
    }
  })
}
