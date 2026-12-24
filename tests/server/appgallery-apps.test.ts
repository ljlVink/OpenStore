import { createRequire } from 'node:module';
import { afterEach, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);
const client: {
  callClient(method: string, params: { pageId: string }, options: { device: string }): Promise<object>;
} = require('../../server/lib/appgallery-client.cjs');
const appsPath = require.resolve('../../server/lib/appgallery-apps.cjs');

const card = (type: string, row: object) => ({ type, data: [{ list: [row] }] });
const page = (...layoutData: object[]) => ({ pages: [{ data: { cardlist: { layoutData } } }] });

afterEach(() => {
  delete require.cache[appsPath];
  vi.restoreAllMocks();
});

it('更新记录保留各自的 appoid，详情 ID 不得串到同版本重新上架或不同版本的记录', async () => {
  const currentId = '1d519e09334c405492bffbffe6adef61';
  const oldId = '41b88a89fea44d6a86f9cd3a55b37720';
  const app = { appId: 'C12345678', id: currentId, version: '2.0', versionCode: '20' };
  const detail = page(
    card('appdetailheaderunioncard', { refs_app: app }),
    card('appdetailupdateinfocard', { refs_app: { releaseTimestamp: 3000 } })
  );
  const history = page(card('historyversioncard', { versionHistories: [
    { version: '2.0', versionCode: '20', releaseDate: 2000 },
    { version: '2.0', versionCode: '20', releaseDate: 3000 },
    { version: '1.9', versionCode: '19', releaseDate: 3000, id: 'C12345678' },
    { version: '1.8', versionCode: '18', releaseDate: 1000, appoid: oldId }
  ] }));
  vi.spyOn(client, 'callClient').mockImplementation(async (_method, params) => {
    return params.pageId === `versionHistories|${app.appId}` ? history : detail;
  });
  const result = await require(appsPath).getAppGalleryApp(app.appId);
  expect(result.versions.map((row: { appoid: string | null }) => row.appoid))
    .toEqual([null, currentId, null, oldId]);
});

const filtered = () => Object.assign(new Error('app is filtered by appInfo'), { rtnCode: 102 });

it('手机查不到电脑应用时，展示电脑版详情、截图和版本历史', async () => {
  const appId = 'C5765880207854473781';
  const detail = page(
    card('appdetailheaderunioncard', { refs_app: { appId, name: 'WPS Office' } }),
    card('appdetailpreviewcard', { multipleDeviceMaterials: [
      { deviceTypes: ['0'], screenShots: [{ url: 'phone.png' }] },
      { deviceTypes: ['15'], screenShots: [{ url: 'pc.png' }] }
    ] })
  );
  const history = page(card('historyversioncard', { versionHistories: [{ version: '12.1' }] }));
  vi.spyOn(client, 'callClient').mockImplementation(async (_method, params, options) => {
    if (params.pageId === `versionHistories|${appId}`) return options.device === '2in1' ? history : page();
    if (options.device !== '2in1') throw filtered();
    return detail;
  });
  const result = await require(appsPath).getAppGalleryApp(appId);
  expect(result).toMatchObject({
    info: { app_id: appId, name: 'WPS Office', new_screen_shots: [{ url: 'pc.png' }] },
    versions: [{ version: '12.1' }]
  });
});

it('按包名查询平板应用时，版本历史被过滤不影响已找到的详情', async () => {
  vi.spyOn(client, 'callClient').mockImplementation(async (_method, params, options) => {
    if (options.device !== 'tablet' || params.pageId !== 'package|com.example.tablet') throw filtered();
    return page(card('appdetailheaderunioncard', { refs_app: { appId: 'C12345678' } }));
  });
  const result = await require(appsPath).getAppGalleryApp('com.example.tablet');
  expect(result).toMatchObject({ info: { app_id: 'C12345678' }, versions: [] });
});

it('所有设备都被过滤才返回未找到，其他上游错误不当作下架', async () => {
  const call = vi.spyOn(client, 'callClient').mockRejectedValue(filtered());
  const { getAppGalleryApp } = require(appsPath);
  await expect(getAppGalleryApp('C12345678')).resolves.toBeNull();
  call.mockRejectedValue(new Error('timeout'));
  await expect(getAppGalleryApp('C87654321')).rejects.toThrow('timeout');
});
