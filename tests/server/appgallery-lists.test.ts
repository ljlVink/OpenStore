import { createRequire } from 'node:module';
import { afterEach, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);
const client: {
  callClient(method: string, params: { pageNum: number; cookie?: string }, options: { device: string }): Promise<object>;
} = require('../../server/lib/appgallery-client.cjs');
const listsPath = require.resolve('../../server/lib/appgallery-lists.cjs');

const vm = { appId: 'C5765880207855186917', name: 'OSeasy虚拟机' };
const shared = { appId: 'C12345678', name: '云电脑' };
const cards = (...data: object[]) => [{ type: 'appgallery.normalcard.search', data }];
const page = (data: object[], next = '') => ({
  pages: [{ data: { cardlist: { layoutData: cards(...data), dataId: next, hasMore: next ? 1 : 0 } } }],
  setCookie: [`session=${next}; Path=/`]
});

afterEach(() => {
  delete require.cache[listsPath];
  vi.restoreAllMocks();
});

it('跨设备搜索按应用 ID 去重，电脑名称命中优先于平板推荐，分页不串设备', async () => {
  vi.spyOn(client, 'callClient').mockImplementation(async (_method, params, { device }) => {
    if (params.pageNum === 1) return page([shared], device);
    if (params.cookie !== `session=${device}`) throw new Error('分页会话不匹配');
    return { layoutData: device === '2in1' ? cards(vm) : cards({ appId: 'C23456789', name: '平板助手' }) };
  });
  const results = await require(listsPath).searchAppGallery('Oseasy');
  expect(results).toMatchObject([
    { app_id: vm.appId, name: vm.name },
    { app_id: shared.appId },
    { name: '平板助手' }
  ]);
});

it('单端故障可展示另一端的结果，恢复后同一关键词能立即搜到电脑应用', async () => {
  let offline = true;
  vi.spyOn(client, 'callClient').mockImplementation(async (_method, _params, { device }) => {
    if (device === 'tablet') return page([shared]);
    if (offline) throw new Error('offline');
    return page([vm]);
  });
  const { searchAppGallery } = require(listsPath);
  await expect(searchAppGallery('Oseasy')).resolves.toMatchObject([{ app_id: shared.appId }]);
  offline = false;
  await expect(searchAppGallery('Oseasy')).resolves.toMatchObject([{ app_id: vm.appId }, { app_id: shared.appId }]);
});

it('搜索失败且没有可展示的结果时不误报空列表', async () => {
  vi.spyOn(client, 'callClient').mockRejectedValue(new Error('offline'));
  await expect(require(listsPath).searchAppGallery('Oseasy')).rejects.toThrow('offline');
});

it('搜索结果准确标出同名 PC 版（含平板也返回的电脑引擎版），不误标非 PC 推荐应用', async () => {
  const wechatMobile = { appId: 'C1001', name: '微信', packageName: 'com.tencent.wechat' };
  const wechatPc = { appId: 'C1002', name: '微信', packageName: 'com.tencent.wechat.pc' };
  const qqMobile = { appId: 'C2001', name: 'QQ', packageName: 'com.tencent.mqq' };
  const qqPc = { appId: 'C2002', name: 'QQ', packageName: 'com.tencent.harmonyqq' };
  const relatedMobile = { appId: 'C3001', name: '蜜小语', packageName: 'com.hm.mxy' };

  vi.spyOn(client, 'callClient').mockImplementation(async (_method, _params, { device }) => {
    if (device === 'tablet') return page([wechatMobile, qqMobile, qqPc]);
    return page([wechatPc, qqPc, relatedMobile]);
  });

  const results: Array<{ app_id: string; is_pc?: boolean }> = await require(listsPath).searchAppGallery('微信');
  const byId = new Map(results.map((item) => [item.app_id, item]));
  expect(byId.get('C1001')?.is_pc).toBeUndefined();
  expect(byId.get('C1002')?.is_pc).toBe(true);
  expect(byId.get('C2001')?.is_pc).toBeUndefined();
  expect(byId.get('C2002')?.is_pc).toBe(true);
  expect(byId.get('C3001')?.is_pc).toBeUndefined();
});
