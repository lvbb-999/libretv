'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/client-api';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import type { DoubanItem } from '@/lib/types';
import { DoubanCard } from './video-card';
import type { PortalSection } from '@/app/api/portal/route';

const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

/** 首页推荐区：默认渲染为 TVFans 门户聚合样式，同时保留 Bangumi / 影视榜单切换能力 */
export function RecommendSection({ onPick }: { onPick: (title: string) => void }) {
  const doubanEnabled = useAppStore((s) => s.doubanEnabled);
  const recommendSource = useAppStore((s) => s.recommendSource);

  if (!doubanEnabled) return null;
  if (recommendSource === 'bangumi') return <BangumiView onPick={onPick} />;
  if (recommendSource === 'hot-list') return <HotListView onPick={onPick} />;
  return <PortalHomeView onPick={onPick} />;
}

/** 仿 Destiny TV (tvfans.top) 门户聚合首页 */
function PortalHomeView({ onPick }: { onPick: (title: string) => void }) {
  const [heroIndex, setHeroIndex] = useState(0);
  const [activeNav, setActiveNav] = useState('all');

  const query = useQuery<{ sections: PortalSection[]; error?: string }>({
    queryKey: ['portal-home'],
    queryFn: async ({ signal }) => {
      const res = await fetch('/api/portal', { signal });
      if (!res.ok) throw new Error('门户数据加载失败');
      return res.json();
    },
    staleTime: 1000 * 60 * 30,
  });

  const sections = query.data?.sections ?? [];
  const heroItems = sections[0]?.items.slice(0, 5) ?? [];

  useEffect(() => {
    if (heroItems.length <= 1) return;
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroItems.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [heroItems.length]);

  if (query.isLoading) {
    return (
      <div className="space-y-8 animate-pulse">
        <div className="w-full h-64 sm:h-80 rounded-2xl bg-chip" />
        <GridSkeleton />
      </div>
    );
  }

  if (query.isError || (query.data?.error && sections.length === 0)) {
    return (
      <div className="text-center text-sm text-muted py-10 space-y-2 bg-chip/50 rounded-2xl p-6">
        <p className="font-medium text-content">
          {query.data?.error || '门户推荐内容加载失败'}
        </p>
        <p className="text-xs text-faint">
          请确认已在 Cloudflare 环境变量中配置有效采集源（DEFAULT_SOURCES 或 PORTAL_CMS_API）
        </p>
        <button className="btn-ghost btn-sm mt-2" onClick={() => void query.refetch()}>
          重新加载
        </button>
      </div>
    );
  }

  const currentHero = heroItems[heroIndex];
  const top10Items = sections[0]?.items.slice(0, 10) ?? [];
  const filteredSections =
    activeNav === 'all' ? sections : sections.filter((s) => s.key === activeNav);

  return (
    <section aria-label="门户影视推荐" className="space-y-8">
      {/* 顶部频道分类切换条 */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { key: 'all', label: '全部频道' },
          { key: 'hot', label: '正在热播' },
          { key: 'latest', label: '最新上架' },
          { key: 'movie', label: '电影' },
          { key: 'tv', label: '电视剧' },
          { key: 'variety', label: '综艺' },
          { key: 'anime', label: '动漫' },
        ].map((tab) => (
          <ChipButton
            key={tab.key}
            active={activeNav === tab.key}
            onClick={() => setActiveNav(tab.key)}
          >
            {tab.label}
          </ChipButton>
        ))}
      </div>

      {/* 顶部 Hero 精选轮播图 */}
      {activeNav === 'all' && currentHero && (
        <div className="relative w-full h-64 sm:h-80 md:h-96 rounded-2xl overflow-hidden bg-chip border border-white/10 group">
          {currentHero.poster && (
            <img
              src={currentHero.poster}
              alt={currentHero.title}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-35 blur-md scale-105 transition-all duration-700"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/70 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />

          <div className="relative z-10 h-full flex items-center justify-between p-5 sm:p-8 md:p-10 gap-6">
            <div className="max-w-xl space-y-2.5 sm:space-y-3.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="px-2.5 py-0.5 rounded-full bg-accent text-on-accent font-medium">
                  编辑精选
                </span>
                <span className="text-zinc-300">
                  {currentHero.year} · {currentHero.area}
                </span>
                {currentHero.remarks && (
                  <span className="px-2 py-0.5 rounded bg-white/10 text-zinc-200">
                    {currentHero.remarks}
                  </span>
                )}
              </div>

              <h2
                onClick={() => onPick(currentHero.title)}
                className="text-xl sm:text-3xl md:text-4xl font-bold text-white cursor-pointer hover:opacity-80 transition-opacity line-clamp-1"
              >
                {currentHero.title}
              </h2>

              <p className="text-xs sm:text-sm text-zinc-300 line-clamp-2 md:line-clamp-3 leading-relaxed">
                {currentHero.blurb}
              </p>

              <div className="pt-1">
                <button
                  onClick={() => onPick(currentHero.title)}
                  className="px-5 py-2 rounded-xl bg-accent text-on-accent font-semibold text-xs sm:text-sm transition-transform active:scale-95 cursor-pointer shadow-lg"
                >
                  ▶ 立即观看
                </button>
              </div>
            </div>

            {currentHero.poster && (
              <div
                onClick={() => onPick(currentHero.title)}
                className="hidden sm:block shrink-0 w-36 md:w-44 aspect-[2/3] rounded-xl overflow-hidden shadow-2xl border border-white/15 cursor-pointer group-hover:scale-[1.02] transition-transform"
              >
                <img
                  src={currentHero.poster}
                  alt={currentHero.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>

          {/* 轮播圆点指示器 */}
          <div className="absolute bottom-3.5 right-5 z-20 flex items-center gap-1.5">
            {heroItems.map((item, idx) => (
              <button
                key={item.id}
                onClick={() => setHeroIndex(idx)}
                aria-label={`切换到 ${item.title}`}
                className={cn(
                  'h-1.5 rounded-full transition-all cursor-pointer',
                  idx === heroIndex ? 'w-6 bg-accent' : 'w-1.5 bg-white/40 hover:bg-white/70'
                )}
              />
            ))}
          </div>
        </div>
      )}

      {/* 门户公告条 */}
      <div className="px-4 py-2 rounded-xl bg-chip/70 text-xs text-muted flex items-center justify-between">
        <span>点击任意影片卡片即可自动搜索全网线路极速播放 · 如遇卡顿请尝试切换播放源</span>
        <span className="hidden sm:inline text-faint">Portal</span>
      </div>
      {/* Top 10 热度排行榜单 */}
      {activeNav === 'all' && top10Items.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-baseline gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-accent">Top 10</span>
            <h3 className="text-base sm:text-lg font-bold text-content">热度排行</h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
            {top10Items.map((item, index) => (
              <div
                key={`top-${item.id}`}
                onClick={() => onPick(item.title)}
                className="flex items-center gap-2.5 p-2.5 rounded-xl bg-chip/60 hover:bg-hover cursor-pointer transition-colors group"
              >
                <span
                  className={cn(
                    'text-base font-black w-5 text-center shrink-0',
                    index === 0
                      ? 'text-amber-400'
                      : index === 1
                      ? 'text-zinc-400'
                      : index === 2
                      ? 'text-amber-600'
                      : 'text-faint'
                  )}
                >
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs sm:text-sm font-medium text-content truncate group-hover:underline">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-faint truncate mt-0.5">
                    {item.year} · {item.remarks}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 分频道影片展示区 */}
      {filteredSections.map((section) => (
        <div key={section.key} className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-baseline gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-accent">
                {section.enTitle}
              </span>
              <h3 className="text-base sm:text-lg font-bold text-content">{section.title}</h3>
            </div>
            {activeNav === 'all' && (
              <button
                onClick={() => setActiveNav(section.key)}
                className="text-xs text-muted hover:text-content transition-colors cursor-pointer"
              >
                查看全部 &gt;
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {section.items.map((item) => (
              <div
                key={`${section.key}-${item.id}`}
                onClick={() => onPick(item.title)}
                className="group cursor-pointer space-y-1.5"
              >
                <div className="relative aspect-[2/3] rounded-lg overflow-hidden bg-chip">
                  {item.poster ? (
                    <img
                      src={item.poster}
                      alt={item.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-faint p-2 text-center">
                      {item.title}
                    </div>
                  )}

                  {item.rate && (
                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/75 text-amber-400 text-[10px] font-bold">
                      ★ {item.rate}
                    </span>
                  )}

                  <span className="absolute bottom-1.5 left-1.5 right-1.5 text-[11px] text-white/90 truncate">
                    {item.remarks}
                  </span>
                </div>

                <div>
                  <h4 className="text-xs sm:text-sm font-medium text-content truncate group-hover:underline">
                    {item.title}
                  </h4>
                  <p className="text-[11px] text-faint truncate">
                    {item.year} · {item.area}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

/** Bangumi 每日放送：保留原有功能 */
function BangumiView({ onPick }: { onPick: (title: string) => void }) {
  const [weekday, setWeekday] = useState<number | 'all'>('all');

  const query = useQuery({
    queryKey: ['bangumi-calendar'],
    queryFn: ({ signal }) => api.bangumiCalendar(signal),
  });

  let items: DoubanItem[] = [];
  if (query.data) {
    items =
      weekday === 'all'
        ? query.data.days.flatMap((d) => d.items)
        : (query.data.days.find((d) => d.weekday === weekday)?.items ?? []);
  }

  return (
    <section aria-label="新番放送推荐">
      <div className="flex flex-wrap gap-1.5 mb-4">
        <ChipButton active={weekday === 'all'} onClick={() => setWeekday('all')}>
          全部
        </ChipButton>
        {WEEKDAYS.map((name, i) => (
          <ChipButton key={name} active={weekday === i + 1} onClick={() => setWeekday(i + 1)}>
            {name}
          </ChipButton>
        ))}
      </div>

      {query.isError ? (
        <p className="text-center text-sm text-faint py-8">推荐内容加载失败，可稍后重试或在设置中关闭</p>
      ) : query.isLoading ? (
        <GridSkeleton />
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
          {items.map((item) => (
            <DoubanCard key={item.id} item={item} onClick={() => onPick(item.title)} />
          ))}
        </div>
      )}
    </section>
  );
}

const HOT_LISTS = [
  { id: 'douban_movie_weekly', label: '电影周榜' },
  { id: 'douban_tv_chinese', label: '国产剧周榜' },
  { id: 'douban_tv_global', label: '海外剧周榜' },
  { id: 'douban_show_chinese', label: '国内综艺' },
  { id: 'douban_show_global', label: '海外综艺' },
  { id: 'baidu_teleplay', label: '百度热播剧' },
];

/** 影视热榜：保留原有功能 */
function HotListView({ onPick }: { onPick: (title: string) => void }) {
  const [listId, setListId] = useState(HOT_LISTS[0].id);

  const query = useQuery({
    queryKey: ['hot-list', listId],
    queryFn: ({ signal }) => api.hotList(listId, signal),
  });

  const items = query.data?.items ?? [];

  return (
    <section aria-label="影视榜单推荐">
      <div className="flex flex-wrap gap-1.5 mb-4">
        {HOT_LISTS.map((l) => (
          <ChipButton key={l.id} active={listId === l.id} onClick={() => setListId(l.id)}>
            {l.label}
          </ChipButton>
        ))}
      </div>

      {query.isError ? (
        <p className="text-center text-sm text-faint py-8">推荐内容加载失败，可稍后重试或在设置中关闭</p>
      ) : query.isLoading ? (
        <GridSkeleton />
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
          {items.map((item) => (
            <DoubanCard key={item.id} item={item} onClick={() => onPick(item.title)} />
          ))}
        </div>
      )}
    </section>
  );
}

function GridSkeleton() {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
      {Array.from({ length: 12 }).map((_, i) => (
        <div key={i}>
          <div className="aspect-[2/3] rounded-lg bg-chip animate-pulse" />
          <div className="h-3 mt-2 rounded bg-chip animate-pulse" />
        </div>
      ))}
    </div>
  );
}

function ChipButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      className={cn(
        'px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition-colors cursor-pointer',
        active ? 'bg-accent text-on-accent font-medium' : 'bg-chip text-muted hover:text-content hover:bg-hover'
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}