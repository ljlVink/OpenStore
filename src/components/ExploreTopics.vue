<template>
  <section class="explore-topics">
    <div v-if="loading && !sections.length" class="explore-grid is-bento" aria-hidden="true">
      <div
        v-for="(span, i) in SKELETON_SPANS"
        :key="i"
        class="explore-card is-skeleton"
        :class="`span-${span}`"
      ></div>
    </div>

    <el-empty v-else-if="failed && !sections.length" description="华为应用市场暂时无法访问，请稍后再试">
      <el-button round @click="load">重试</el-button>
    </el-empty>

    <div
      v-for="(section, index) in sections"
      :key="index"
      class="explore-section"
      :class="{ 'has-heading': Boolean(section.title) }"
    >
      <header v-if="section.title" class="explore-section-head">
        <h2 class="explore-section-title">{{ section.title }}</h2>
        <p v-if="section.subtitle" class="explore-section-subtitle">{{ section.subtitle }}</p>
      </header>

      <div class="explore-grid" :class="sectionGridClass(section)">
        <template v-for="(card, cardIndex) in section.cards" :key="card.substance_id || `${card.kind}:${card.title}`">
          <!-- 榜单卡：白底圆角 + 标题 + 5 条带「查看」胶囊的应用行 -->
          <article
            v-if="card.kind === 'list'"
            class="explore-card is-list"
            :class="cardSpanClass(section, cardIndex)"
          >
            <header
              class="list-head"
              :class="{ 'is-link': card.substance_id }"
              v-bind="linkAttrs(card)"
              @click="openTopic(card)"
              @keydown.enter.prevent="openTopic(card)"
            >
              <span v-if="card.label" class="card-label">{{ card.label }}</span>
              <h3 class="card-title">
                <span class="card-title-text">{{ card.title }}</span>
                <el-icon v-if="card.substance_id" class="list-more"><ArrowRight /></el-icon>
              </h3>
            </header>
            <ul class="list-apps">
              <li
                v-for="app in card.apps"
                :key="app.app_id"
                class="list-app"
                role="link"
                tabindex="0"
                @click="openApp(app)"
                @keydown.enter.prevent="openApp(app)"
              >
                <img :src="app.icon_url" :alt="app.name" loading="lazy" class="list-app-icon" />
                <div class="list-app-text">
                  <div class="list-app-name">{{ app.name }}</div>
                  <div class="list-app-desc">{{ app.brief_desc }}</div>
                </div>
                <span class="list-app-action" aria-hidden="true">查看</span>
              </li>
            </ul>
          </article>

          <!-- 图标滚动墙：天蓝到薄荷渐变底 + 上下两行大图标横向缓动 + 左下标题 -->
          <article
            v-else-if="card.kind === 'icons'"
            class="explore-card is-icons"
            :class="[cardSpanClass(section, cardIndex), { 'is-link': card.substance_id }]"
            v-bind="linkAttrs(card)"
            @click="openTopic(card)"
            @keydown.enter.prevent="openTopic(card)"
          >
            <div class="icons-stage" aria-hidden="true">
              <div
                v-for="(row, rowIdx) in buildIconRows(card.apps)"
                :key="rowIdx"
                class="icons-row"
                :class="{ 'is-reverse': rowIdx === 1 }"
              >
                <div class="icons-track">
                  <template v-for="copy in 2" :key="copy">
                    <img
                      v-for="(app, appIdx) in row"
                      :key="`${copy}-${app.app_id}-${appIdx}`"
                      :src="app.icon_url"
                      alt=""
                      loading="lazy"
                      class="icons-tile"
                    />
                  </template>
                </div>
              </div>
            </div>
            <div class="icons-caption">
              <span v-if="card.label" class="card-label">{{ card.label }}</span>
              <h3 class="card-title">{{ card.title }}</h3>
              <p v-if="card.subtitle" class="card-subtitle">{{ card.subtitle }}</p>
            </div>
          </article>

          <!-- 大图卡：头图铺满 + 同色系柔和渐变信息栏 + 单应用条 / 多应用均匀图标栏 -->
          <article
            v-else
            class="explore-card is-story"
            :class="[
              cardSpanClass(section, cardIndex),
              { 'is-link': card.substance_id, 'is-light': isLightColor(card.color) }
            ]"
            :style="{ '--story-color': card.color || '#475569' }"
            v-bind="linkAttrs(card)"
            @click="openTopic(card)"
            @keydown.enter.prevent="openTopic(card)"
          >
            <img v-if="card.image" :src="card.image" alt="" loading="lazy" class="story-image" />
            <div class="story-overlay">
              <div class="story-copy" :class="{ 'no-dock': !card.apps.length }">
                <span v-if="card.label" class="card-label">{{ card.label }}</span>
                <h3 class="card-title">{{ card.title }}</h3>
                <p v-if="card.subtitle" class="card-subtitle">{{ card.subtitle }}</p>
              </div>

              <!-- 单应用专题：底部一整条毛玻璃应用栏（图标 + 名称/简介 + 查看） -->
              <div
                v-if="card.apps.length === 1"
                class="story-dock is-single"
                role="link"
                tabindex="0"
                @click.stop="openApp(card.apps[0])"
                @keydown.enter.stop.prevent="openApp(card.apps[0])"
              >
                <img :src="card.apps[0].icon_url" :alt="card.apps[0].name" loading="lazy" class="story-single-icon" />
                <div class="story-single-text">
                  <div class="story-single-name">{{ card.apps[0].name }}</div>
                  <div v-if="card.apps[0].brief_desc" class="story-single-desc">{{ card.apps[0].brief_desc }}</div>
                </div>
                <span class="story-single-action" aria-hidden="true">查看</span>
              </div>

              <!-- 多应用专题：底部半透明底条里将 2~4 枚图标均匀铺开 -->
              <div v-else-if="card.apps.length > 1" class="story-dock is-multi">
                <button
                  v-for="app in card.apps"
                  :key="app.app_id"
                  type="button"
                  class="story-app-btn"
                  :title="app.name"
                  :aria-label="`查看 ${app.name}`"
                  @click.stop="openApp(app)"
                >
                  <img :src="app.icon_url" :alt="app.name" loading="lazy" class="story-multi-icon" />
                </button>
              </div>
            </div>
          </article>
        </template>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onActivated, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowRight } from '@element-plus/icons-vue';
import { getExplore, type ExploreApp, type ExploreCard, type ExploreSection } from '../services/api';

/** 首页被 keep-alive 缓存：切回来时超过这个时间才重新取（服务端同样缓存 10 分钟） */
const REFRESH_MS = 10 * 60 * 1000;
const SKELETON_SPANS = [7, 5, 5, 7];

const router = useRouter();
const sections = ref<ExploreSection[]>([]);
const loading = ref(false);
const failed = ref(false);
let loadedAt = 0;

const load = async () => {
  if (loading.value) return;
  loading.value = true;
  failed.value = false;
  try {
    sections.value = await getExplore();
    loadedAt = Date.now();
  } catch (error) {
    console.error('Failed to fetch explore topics:', error);
    failed.value = true;
  } finally {
    loading.value = false;
  }
};

onMounted(load);
onActivated(() => {
  if (loadedAt && Date.now() - loadedAt > REFRESH_MS) void load();
});

/** 能点进专题的卡片才是链接（可聚焦、读屏报「链接」） */
const linkAttrs = (card: ExploreCard) => (card.substance_id ? { role: 'link', tabindex: 0 } : {});

const openTopic = (card: ExploreCard) => {
  if (!card.substance_id) return;
  router.push({ path: `/topics/${card.substance_id}`, query: { title: card.title } });
};

const openApp = (app: ExploreApp) => {
  router.push({ name: 'next-app-detail', params: { id: app.app_id }, query: { title: app.name } });
};

/** 信息栏是浅色（米黄、浅绿、中浅灰这类）时文字要用深色，保证对比度 */
const isLightColor = (hex: string) => {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) return false;
  const [r, g, b] = match.slice(1).map((part) => parseInt(part, 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 148;
};

/**
 * 栏目网格形态：
 * - 带服务端 columns（storyGroupGrid）的按 2 列或 3 列对齐实机（不超过实际卡片数，避免右侧大块留白）
 * - 无 columns（publicGroupGrid）走 12 列交错大卡（7+5 / 5+7），还原实机首屏主次节奏
 */
const isBentoSection = (section: ExploreSection) => !section.columns;

const sectionGridClass = (section: ExploreSection) => {
  if (isBentoSection(section)) return 'is-bento';
  const effectiveCols = Math.min(section.columns || 2, Math.max(section.cards.length, 1));
  return effectiveCols >= 3 ? 'is-cols-3' : 'is-cols-2';
};

/** 为 12 列交错大卡计算每张卡的列跨度，保证任意卡片数量下每一行都严丝合缝 */
const bentoSpans = (cards: ExploreCard[]): number[] => {
  const count = cards.length;
  if (count <= 1) return [12];
  if (count === 2) {
    if (cards[0].kind === 'list' && cards[1].kind !== 'list') return [5, 7];
    if (cards[0].kind !== 'list' && cards[1].kind === 'list') return [7, 5];
    return [6, 6];
  }
  if (count === 3) return [4, 4, 4];

  const spans: number[] = [];
  let row = 0;
  let i = 0;
  while (i < count) {
    const remain = count - i;
    if (remain === 3) {
      spans.push(4, 4, 4);
      break;
    }
    if (remain === 1) {
      spans.push(12);
      break;
    }
    const pair = row % 2 === 0 ? [7, 5] : [5, 7];
    spans.push(pair[0], pair[1]);
    i += 2;
    row += 1;
  }
  return spans;
};

const cardSpanClass = (section: ExploreSection, index: number) => {
  if (!isBentoSection(section)) return '';
  const span = bentoSpans(section.cards)[index] ?? 6;
  return `span-${span}`;
};

/** 将图标墙拆成上下两行，并补足每行至少 8 个图标以保证横向无缝滚动不露空 */
const buildIconRows = (apps: ExploreApp[]): ExploreApp[][] => {
  if (!apps.length) return [];
  const half = Math.ceil(apps.length / 2);
  let row1 = apps.slice(0, half);
  let row2 = apps.slice(half);
  if (!row2.length) row2 = [...row1];

  const fillRow = (items: ExploreApp[], minCount: number) => {
    const out: ExploreApp[] = [];
    while (out.length < minCount) out.push(...items);
    return out;
  };

  return [fillRow(row1, 8), fillRow(row2, 8)];
};
</script>

<style scoped>
.explore-section + .explore-section {
  margin-top: 32px;
}

/* 连续无标题的交错栏目无缝衔接 */
.explore-section:not(.has-heading) + .explore-section:not(.has-heading) {
  margin-top: 20px;
}

.explore-section-head {
  margin-bottom: 14px;
}

.explore-section-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.01em;
  color: var(--el-text-color-primary);
}

.explore-section-subtitle {
  margin: 3px 0 0;
  font-size: 13px;
  line-height: 1.45;
  color: var(--el-text-color-secondary);
}

/* ---------- 网格系统（对齐实机平板/宽屏比例） ---------- */
.explore-grid {
  display: grid;
  gap: 20px;
  grid-auto-rows: 416px;
}

.explore-grid.is-bento {
  grid-template-columns: repeat(12, minmax(0, 1fr));
}

.explore-grid.is-cols-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.explore-grid.is-cols-3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-auto-rows: 432px;
}

.explore-grid.is-bento > .span-4 { grid-column: span 4; }
.explore-grid.is-bento > .span-5 { grid-column: span 5; }
.explore-grid.is-bento > .span-6 { grid-column: span 6; }
.explore-grid.is-bento > .span-7 { grid-column: span 7; }
.explore-grid.is-bento > .span-12 { grid-column: span 12; }

/* ---------- 卡片公共壳体 ---------- */
.explore-card {
  position: relative;
  overflow: hidden;
  border-radius: 20px;
  box-sizing: border-box;
  min-width: 0;
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.05);
}

html.dark .explore-card {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.28);
}

.explore-card.is-link {
  cursor: pointer;
}

.explore-card.is-link:focus-visible,
.list-head.is-link:focus-visible,
.list-app:focus-visible,
.story-dock.is-single:focus-visible,
.story-app-btn:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 2px;
}

.card-label {
  display: block;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  opacity: 0.84;
}

.card-title {
  margin: 3px 0 0;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.28;
  letter-spacing: -0.015em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-subtitle {
  margin: 4px 0 0;
  font-size: 13px;
  line-height: 1.45;
  opacity: 0.84;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ---------- 大图卡（对标实机 subjectappbigcard） ---------- */
.is-story {
  background: var(--story-color);
  color: #fff;
  transition: transform 0.22s ease, box-shadow 0.22s ease;
}

.is-story.is-light {
  color: #181c24;
}

.is-story.is-link:hover,
.is-icons.is-link:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 28px rgba(15, 23, 42, 0.14);
}

html.dark .is-story.is-link:hover,
html.dark .is-icons.is-link:hover {
  box-shadow: 0 14px 32px rgba(0, 0, 0, 0.45);
}

.story-image {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.35s ease;
}

.is-story.is-link:hover .story-image {
  transform: scale(1.025);
}

.story-overlay {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
}

.story-copy {
  padding: 58px 20px 14px;
  background: linear-gradient(
    to top,
    var(--story-color) 0%,
    color-mix(in srgb, var(--story-color) 88%, transparent) 46%,
    color-mix(in srgb, var(--story-color) 42%, transparent) 74%,
    transparent 100%
  );
}

.story-copy.no-dock {
  padding-bottom: 20px;
}

/* 底部应用栏：稍微深一点的同色半透明底座，与上方文字自然衔接 */
.story-dock {
  position: relative;
  background: color-mix(in srgb, var(--story-color) 82%, #000 18%);
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.is-story.is-light .story-dock {
  background: color-mix(in srgb, var(--story-color) 86%, #000 14%);
  border-top-color: rgba(15, 23, 42, 0.06);
}

/* 多应用（2~4 枚图标均匀分布） */
.story-dock.is-multi {
  display: flex;
  align-items: center;
  justify-content: space-around;
  gap: 12px;
  padding: 13px 18px;
}

.story-app-btn {
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  border-radius: 12px;
  line-height: 0;
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.story-app-btn:hover {
  transform: scale(1.09);
}

.story-multi-icon {
  width: 46px;
  height: 46px;
  border-radius: 12px;
  object-fit: cover;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(255, 255, 255, 0.22);
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.16);
}

/* 单应用（图标 + 名称/简介 + 胶囊按钮） */
.story-dock.is-single {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 18px;
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.story-dock.is-single:hover {
  background: color-mix(in srgb, var(--story-color) 74%, #000 26%);
}

.is-story.is-light .story-dock.is-single:hover {
  background: color-mix(in srgb, var(--story-color) 80%, #000 20%);
}

.story-single-icon {
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 11px;
  object-fit: cover;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.story-single-text {
  flex: 1;
  min-width: 0;
}

.story-single-name,
.story-single-desc {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.story-single-name {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.35;
}

.story-single-desc {
  margin-top: 2px;
  font-size: 12px;
  opacity: 0.78;
}

.story-single-action {
  flex-shrink: 0;
  padding: 6px 16px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.24);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.2;
  transition: background-color 0.18s ease;
}

.story-dock.is-single:hover .story-single-action {
  background: rgba(255, 255, 255, 0.34);
}

.is-story.is-light .story-single-action {
  background: rgba(15, 23, 42, 0.14);
  color: #181c24;
}

.is-story.is-light .story-dock.is-single:hover .story-single-action {
  background: rgba(15, 23, 42, 0.22);
}

/* ---------- 榜单卡（对标实机 whiteverticalslidercard） ---------- */
.is-list {
  display: flex;
  flex-direction: column;
  padding: 18px 20px 10px;
  background: var(--el-bg-color);
  border: 1px solid rgba(15, 23, 42, 0.04);
  color: var(--el-text-color-primary);
}

html.dark .is-list {
  border-color: var(--el-border-color-lighter);
}

.list-head {
  padding: 0 0 8px;
  border-radius: 10px;
}

.list-head .card-label {
  color: var(--el-text-color-secondary);
  opacity: 1;
}

.list-head.is-link {
  cursor: pointer;
}

.list-head.is-link:hover .card-title {
  color: var(--el-color-primary);
}

.list-head .card-title {
  display: flex;
  align-items: center;
  gap: 4px;
  transition: color 0.18s ease;
}

.card-title-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.list-more {
  flex-shrink: 0;
  font-size: 16px;
  color: var(--el-text-color-placeholder);
  transition: transform 0.18s ease, color 0.18s ease;
}

.list-head.is-link:hover .list-more {
  color: var(--el-color-primary);
  transform: translateX(2px);
}

.list-apps {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  margin: 0;
  padding: 0;
  list-style: none;
  min-height: 0;
}

.list-app {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 7px 8px;
  margin: 0 -8px;
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.16s ease;
}

/* 行间内缩细分隔线（对齐图标右侧文字起点，与实机一致） */
.list-app:not(:last-child)::after {
  content: '';
  position: absolute;
  left: 68px;
  right: 8px;
  bottom: 0;
  height: 1px;
  background: var(--el-border-color-extra-light);
  pointer-events: none;
}

.list-app:hover {
  background: var(--el-fill-color-light);
}

.list-app:hover::after {
  opacity: 0;
}

.list-app-icon {
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  border-radius: 12px;
  object-fit: cover;
  border: 1px solid rgba(15, 23, 42, 0.06);
  background: var(--el-fill-color-lighter);
}

html.dark .list-app-icon {
  border-color: rgba(255, 255, 255, 0.08);
}

.list-app-text {
  flex: 1;
  min-width: 0;
}

.list-app-name,
.list-app-desc {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.list-app-name {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--el-text-color-primary);
}

.list-app-desc {
  margin-top: 2px;
  font-size: 12px;
  line-height: 1.4;
  color: var(--el-text-color-secondary);
}

.list-app-action {
  flex-shrink: 0;
  padding: 5px 15px;
  border-radius: 999px;
  background: var(--el-fill-color-light);
  color: var(--el-color-primary);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.3;
  transition: background-color 0.16s ease;
}

.list-app:hover .list-app-action {
  background: var(--el-color-primary-light-9);
}

/* ---------- 图标墙（对标实机 appiconrollingcard，如「PC 应用，马上用」） ---------- */
.is-icons {
  display: flex;
  flex-direction: column;
  background: linear-gradient(155deg, #8ec9fa 0%, #bce4fb 48%, #d1f3e6 100%);
  color: #111827;
  transition: transform 0.22s ease, box-shadow 0.22s ease;
}

html.dark .is-icons {
  background: linear-gradient(155deg, #1b344d 0%, #1d3c4a 52%, #1b3838 100%);
  color: #f8fafc;
}

.icons-stage {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 14px;
  overflow: hidden;
  padding: 20px 0 6px;
}

.icons-row {
  display: flex;
  overflow: hidden;
}

.icons-track {
  display: flex;
  align-items: center;
  gap: 14px;
  padding-right: 14px;
  width: max-content;
  animation: explore-icons-scroll 34s linear infinite;
  will-change: transform;
}

.icons-row.is-reverse .icons-track {
  animation-duration: 38s;
  animation-direction: reverse;
}

.is-icons:hover .icons-track,
.is-icons:focus-within .icons-track {
  animation-play-state: paused;
}

@keyframes explore-icons-scroll {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(-50%);
  }
}

.icons-tile {
  width: 78px;
  height: 78px;
  flex: 0 0 auto;
  border-radius: 19px;
  object-fit: cover;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(255, 255, 255, 0.45);
  box-shadow: 0 6px 16px rgba(15, 23, 42, 0.13);
}

html.dark .icons-tile {
  border-color: rgba(255, 255, 255, 0.14);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.35);
}

.icons-caption {
  padding: 10px 22px 20px;
}

.icons-caption .card-label {
  color: rgba(15, 23, 42, 0.65);
  opacity: 1;
}

html.dark .icons-caption .card-label {
  color: rgba(241, 245, 249, 0.72);
}

/* ---------- 骨架 ---------- */
.is-skeleton {
  background: var(--el-fill-color-light);
  animation: explore-pulse 1.4s ease-in-out infinite;
}

@keyframes explore-pulse {
  50% {
    opacity: 0.55;
  }
}

@media (prefers-reduced-motion: reduce) {
  .icons-track {
    animation: none;
    transform: translateX(-28px);
  }

  .icons-row.is-reverse .icons-track {
    transform: translateX(-64px);
  }

  .is-story.is-link:hover .story-image,
  .story-app-btn:hover {
    transform: none;
  }
}

/* ---------- 响应式：平板两列 / 手机单列 ---------- */
@media (max-width: 1023px) {
  .explore-grid,
  .explore-grid.is-bento,
  .explore-grid.is-cols-2,
  .explore-grid.is-cols-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-auto-rows: 396px;
    gap: 16px;
  }

  .explore-grid.is-bento > .explore-card {
    grid-column: auto;
  }

  .icons-tile {
    width: 68px;
    height: 68px;
    border-radius: 16px;
  }
}

@media (max-width: 720px) {
  .explore-section + .explore-section {
    margin-top: 26px;
  }

  .explore-section-title {
    font-size: 18px;
  }

  .explore-grid,
  .explore-grid.is-bento,
  .explore-grid.is-cols-2,
  .explore-grid.is-cols-3 {
    grid-template-columns: 1fr;
    grid-auto-rows: auto;
    gap: 14px;
  }

  .explore-card {
    border-radius: 18px;
  }

  .is-story,
  .is-icons,
  .is-skeleton {
    height: 360px;
  }

  .is-list {
    padding: 16px 16px 10px;
  }

  .list-app-icon {
    width: 44px;
    height: 44px;
    border-radius: 11px;
  }

  .list-app:not(:last-child)::after {
    left: 62px;
  }

  .card-title {
    font-size: 20px;
  }

  .story-multi-icon {
    width: 42px;
    height: 42px;
    border-radius: 11px;
  }

  .icons-tile {
    width: 64px;
    height: 64px;
    border-radius: 15px;
  }
}
</style>
