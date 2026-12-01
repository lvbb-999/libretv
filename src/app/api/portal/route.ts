import { NextResponse } from 'next/server';
import { getEnvSources } from '@/lib/env-sources';

export interface PortalItem {
  id: string;
  title: string;
  poster: string;
  rate: string;
  remarks: string;
  year: string;
  area: string;
  blurb: string;
}

export interface PortalSection {
  key: string;
  title: string;
  enTitle: string;
  items: PortalItem[];
}

const PORTAL_CATEGORIES = [
  { key: 'hot', title: '正在热播', enTitle: 'Trending', params: 'ac=detail&pg=1' },
  { key: 'latest', title: '最新上架', enTitle: 'New Arrivals', params: 'ac=detail&h=48&pg=1' },
  { key: 'movie', title: '电影', enTitle: 'Movies', params: 'ac=detail&t=1&pg=1' },
  { key: 'tv', title: '电视剧', enTitle: 'TV Series', params: 'ac=detail&t=2&pg=1' },
  { key: 'variety', title: '综艺', enTitle: 'Variety', params: 'ac=detail&t=3&pg=1' },
  { key: 'anime', title: '动漫', enTitle: 'Anime', params: 'ac=detail&t=4&pg=1' },
];

export async function GET() {
  // 优先读取单独指定的 PORTAL_CMS_API，否则自动读取 DEFAULT_SOURCES 中的第一个非成人源
  let cmsApi = process.env.PORTAL_CMS_API?.trim() || '';
  if (!cmsApi) {
    const envSources = getEnvSources();
    const normalSource = envSources.find((s) => !s.isAdult) || envSources[0];
    if (normalSource) {
      cmsApi = normalSource.url;
    }
  }

  if (!cmsApi) {
    return NextResponse.json(
      {
        sections: [],
        error: '未找到可用的采集源，请在 Cloudflare 环境变量中配置 DEFAULT_SOURCES 或 PORTAL_CMS_API',
      },
      { status: 200 }
    );
  }

  const separator = cmsApi.includes('?') ? '&' : '?';

  try {
    const sections: PortalSection[] = await Promise.all(
      PORTAL_CATEGORIES.map(async (cat) => {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 8000);

          const res = await fetch(`${cmsApi}${separator}${cat.params}`, {
            signal: controller.signal,
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
              Accept: 'application/json, text/plain, */*',
            },
          });
          clearTimeout(timer);

          if (!res.ok) {
            return { key: cat.key, title: cat.title, enTitle: cat.enTitle, items: [] };
          }

          const data = await res.json();
          const rawList = Array.isArray(data?.list) ? data.list : [];

          const items: PortalItem[] = rawList.slice(0, 12).map((item: Record<string, unknown>) => {
            const rawContent = String(item.vod_blurb || item.vod_content || '');
            const cleanBlurb = rawContent.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
            const rawScore = String(item.vod_score || '');

            return {
              id: String(item.vod_id || Math.random()),
              title: String(item.vod_name || '未知影片'),
              poster: String(item.vod_pic || ''),
              rate: Number(rawScore) > 0 ? rawScore : '',
              remarks: String(item.vod_remarks || 'HD'),
              year: String(item.vod_year || '2026'),
              area: String(item.vod_area || '大陆'),
              blurb: cleanBlurb.slice(0, 110) || '点击立即搜索全网高清播放源',
            };
          });

          return {
            key: cat.key,
            title: cat.title,
            enTitle: cat.enTitle,
            items,
          };
        } catch {
          return { key: cat.key, title: cat.title, enTitle: cat.enTitle, items: [] };
        }
      })
    );

    const validSections = sections.filter((s) => s.items.length > 0);

    return NextResponse.json(
      { sections: validSections },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=600',
        },
      }
    );
  } catch {
    return NextResponse.json(
      { sections: [], error: '门户数据加载失败，请检查采集源连通性' },
      { status: 500 }
    );
  }
}
