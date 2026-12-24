import { describe, it, expect, vi, beforeEach } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import ExploreTopics from '../../src/components/ExploreTopics.vue';
import type { ExploreSection } from '../../src/services/api';

const pushMock = vi.fn();
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: pushMock })
}));

const getExploreMock = vi.fn<() => Promise<ExploreSection[]>>();
vi.mock('../../src/services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/services/api')>();
  return { ...actual, getExplore: () => getExploreMock() };
});

const app = (id: string, name: string, desc = '应用简介') => ({
  app_id: id,
  name,
  icon_url: `https://example.com/${id}.webp`,
  brief_desc: desc
});

const sampleSections: ExploreSection[] = [
  {
    title: '',
    subtitle: '',
    columns: 0,
    cards: [
      {
        kind: 'story',
        substance_id: 'story-multi',
        label: 'App x 艺术',
        title: '看大都会艺术博物馆珍藏',
        subtitle: '用这几款 App，解锁珠宝大展新玩法',
        image: 'https://example.com/art.jpg',
        color: '#6c5a4c',
        apps: [app('C1', '豆包'), app('C2', '元宝'), app('C3', '博物馆'), app('C4', '图库')]
      },
      {
        kind: 'list',
        substance_id: 'list-hot',
        label: '推荐',
        title: '本周热门应用',
        subtitle: '',
        image: '',
        color: '',
        apps: [app('C10', '抖音', '记录美好生活'), app('C11', '夸克', 'AI助手')]
      },
      {
        kind: 'story',
        substance_id: 'story-single',
        label: '编辑之选',
        title: '《墨守孤城》',
        subtitle: '国风塔防新作',
        image: 'https://example.com/castle.jpg',
        color: '#9a9a9a',
        apps: [app('C20', '墨守孤城', '守卫边疆')]
      },
      {
        kind: 'icons',
        substance_id: 'icons-pc',
        label: '编辑推荐',
        title: 'PC 应用，马上用',
        subtitle: '',
        image: '',
        color: '',
        apps: [app('C30', 'WPS'), app('C31', '剪映'), app('C32', 'Xmind')]
      }
    ]
  },
  {
    title: '排行与佳作',
    subtitle: '发现人气应用与游戏',
    columns: 2,
    cards: [
      {
        kind: 'list',
        substance_id: 'list-1',
        label: '推荐',
        title: '用这些应用扩容生活',
        subtitle: '',
        image: '',
        color: '',
        apps: [app('C40', '豆包')]
      },
      {
        kind: 'list',
        substance_id: 'list-2',
        label: '推荐',
        title: '随身大屏为你精神续航',
        subtitle: '',
        image: '',
        color: '',
        apps: [app('C41', '微信读书')]
      }
    ]
  }
];

describe('ExploreTopics', () => {
  beforeEach(() => {
    pushMock.mockReset();
    getExploreMock.mockReset();
    getExploreMock.mockResolvedValue(sampleSections);
  });

  it('按实机结构渲染交错大卡、栏目副标题、单/多应用大图卡与带操作胶囊的榜单卡', async () => {
    const wrapper = mount(ExploreTopics, {
      global: { stubs: { 'el-icon': true, 'el-empty': true, 'el-button': true } }
    });
    await flushPromises();

    // 首屏无标题栏目走 12 列交错大卡（7+5 / 5+7）
    const grids = wrapper.findAll('.explore-grid');
    expect(grids[0].classes()).toContain('is-bento');
    const bentoCards = grids[0].findAll('.explore-card');
    expect(bentoCards.map((c) => c.classes().find((cls) => cls.startsWith('span-')))).toEqual([
      'span-7',
      'span-5',
      'span-5',
      'span-7'
    ]);

    // 栏目标题与副标题、2 列网格
    expect(wrapper.find('.explore-section-title').text()).toBe('排行与佳作');
    expect(wrapper.find('.explore-section-subtitle').text()).toBe('发现人气应用与游戏');
    expect(grids[1].classes()).toContain('is-cols-2');

    // 多应用大图卡底部为均匀图标栏，点击图标直达应用详情而不触发专题跳转
    const multiBtns = bentoCards[0].findAll('.story-app-btn');
    expect(multiBtns).toHaveLength(4);
    await multiBtns[0].trigger('click');
    expect(pushMock).toHaveBeenCalledWith({
      name: 'next-app-detail',
      params: { id: 'C1' },
      query: { title: '豆包' }
    });

    // 单应用大图卡渲染完整底栏（含名称、简介与查看胶囊），浅灰背景按浅色文字处理
    expect(bentoCards[2].classes()).toContain('is-light');
    expect(bentoCards[2].find('.story-dock.is-single').text()).toContain('墨守孤城');
    expect(bentoCards[2].find('.story-single-action').text()).toBe('查看');

    // 榜单卡行尾带「查看」胶囊
    expect(bentoCards[1].findAll('.list-app-action')).toHaveLength(2);

    // 图标墙渲染上下两行无缝滚动轨道
    expect(bentoCards[3].findAll('.icons-row')).toHaveLength(2);
  });
});
