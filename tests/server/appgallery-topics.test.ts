import { createRequire } from 'node:module';
import { afterEach, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);
const client: {
  callClient(method: string, params: Record<string, unknown>, options: { device: string }): Promise<object>;
} = require('../../server/lib/appgallery-client.cjs');
const topicsPath = require.resolve('../../server/lib/appgallery-topics.cjs');

const makeApp = (i: number) => ({
  appId: `C100000${i}`,
  name: `应用${i}`,
  icon: `https://example.com/icon-${i}.webp`,
  memo: `简介${i}`
});

afterEach(() => {
  delete require.cache[topicsPath];
  vi.restoreAllMocks();
});

it('解析探索页栏目副标题、宽屏列数、单应用兜底与图标墙上限', async () => {
  vi.spyOn(client, 'callClient').mockImplementation(async (_method, params) => {
    if (params.pageId === 'HomePage') {
      return {
        pages: [{ data: { tab: { selection: 0, list: [{ frame: { pageId: 'ExplorePage' } }] } } }]
      };
    }
    return {
      pages: [{
        data: {
          cardlist: {
            hasMore: 0,
            layoutData: [
              {
                type: 'appgallery.publicGroupGrid',
                data: [{
                  layoutData: [
                    {
                      type: 'appgallery.appiconrollingcard.extenal',
                      data: [{
                        list: [{
                          detailId: 'substancedetail|topic-icons',
                          name: '编辑推荐',
                          title: 'PC 应用，马上用',
                          refsList_app: Array.from({ length: 20 }, (_, i) => makeApp(i + 1))
                        }]
                      }]
                    }
                  ]
                }]
              },
              {
                type: 'appgallery.storyGroupGrid',
                title: '排行与佳作',
                flex: { align: 'xs:1;md:2;lg:2;l1:2;xl:2' },
                data: [{
                  subtitle: '发现人气应用与游戏',
                  layoutData: [
                    {
                      type: 'appgallery.whiteverticalslidercard.recomend',
                      data: [{
                        list: [{
                          shareInfo: { shareUrl: 'https://appgallery.huawei.com/substance/detail?id=topic-list' },
                          name: '推荐',
                          title: '用这些应用扩容生活',
                          refsList_app: Array.from({ length: 8 }, (_, i) => makeApp(i + 1))
                        }]
                      }]
                    }
                  ]
                }]
              },
              {
                type: 'appgallery.storyGroupGrid',
                title: '精选 TOP',
                flex: { align: 'xs:1;md:2;lg:2;l1:2;xl:3' },
                data: [{
                  subtitle: '编辑严选',
                  layoutData: [
                    {
                      type: 'appgallery.subjectappbigcard.extenal',
                      data: [{
                        list: [{
                          detailId: 'substancedetail|topic-single',
                          name: '编辑之选',
                          title: '《墨守孤城》',
                          subTitle: '国风塔防',
                          imgUrl: 'https://example.com/header.jpg',
                          informationBarColor: '#9a9a9a',
                          refs_app: makeApp(99)
                        }]
                      }]
                    }
                  ]
                }]
              }
            ]
          }
        }
      }]
    };
  });

  const sections = await require(topicsPath).getAppGalleryExplore();
  expect(sections).toHaveLength(3);
  expect(sections[0]).toMatchObject({ title: '', subtitle: '', columns: 0 });
  expect(sections[0].cards[0].apps).toHaveLength(16);

  expect(sections[1]).toMatchObject({ title: '排行与佳作', subtitle: '发现人气应用与游戏', columns: 2 });
  expect(sections[1].cards[0]).toMatchObject({ kind: 'list', substance_id: 'topic-list' });
  expect(sections[1].cards[0].apps).toHaveLength(5);

  expect(sections[2]).toMatchObject({ title: '精选 TOP', subtitle: '编辑严选', columns: 3 });
  expect(sections[2].cards[0].apps).toEqual([{
    app_id: 'C10000099',
    name: '应用99',
    icon_url: 'https://example.com/icon-99.webp',
    brief_desc: '简介99'
  }]);
});
