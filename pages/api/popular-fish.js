import { Redis } from '@upstash/redis';
import { client } from '/libs/client';

const redis = new Redis({
  url: process.env.KV_REST_API_URL,
  token: process.env.KV_REST_API_TOKEN,
});

function getJSTDate(daysAgo = 0) {
    const date = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Tokyo" }));
    date.setDate(date.getDate() - daysAgo);
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export default async function handler(req, res) {
  try {
    const dailyRankings = await Promise.all(
      Array.from({ length: 7 }, (_, daysAgo) =>
        redis.zrange(`page_ranking:${getJSTDate(daysAgo)}`, 0, -1, {
          rev: true,
          withScores: true
        })
      )
    );

    const viewCounts = new Map();
    for (const rankingRaw of dailyRankings) {
      if (rankingRaw.length === 0) continue;

      const dailyEntries = typeof rankingRaw[0] === 'object' && !Array.isArray(rankingRaw[0])
        ? rankingRaw.map(item => [item.member || item.value, item.score])
        : Array.from({ length: rankingRaw.length / 2 }, (_, index) => [
            rankingRaw[index * 2],
            rankingRaw[index * 2 + 1]
          ]);

      for (const [path, views] of dailyEntries) {
        viewCounts.set(path, (viewCounts.get(path) || 0) + Number(views));
      }
    }

    const topFish = [...viewCounts.entries()]
      .map(([path, views]) => ({ path, views }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 15);

    const rankingData = await Promise.all(topFish.map(async ({ path, views }) => {
      const [, , fishClass, ...latinNameParts] = path.split('/');
      const latinName = decodeURIComponent(latinNameParts.join('/')).replaceAll('_', ' ');
      const fishData = await client.get({
        endpoint: 'uwphoto',
        queries: {
          filters: `book[contains]魚[and]class[equals]${decodeURIComponent(fishClass)}[and]latinName[equals]${latinName}`,
          fields: 'id,class,latinName,japaneseName,thumbImg',
          limit: 1
        }
      });

      return {
        ...fishData.contents[0],
        path,
        views
      };
    }));

    res.status(200).json(rankingData.filter(fish => fish.id && fish.thumbImg?.url));

  } catch (error) {
    console.error("Redis Fetch Error:", error);
    res.status(500).json({ error: 'Failed to fetch ranking' });
  }
}