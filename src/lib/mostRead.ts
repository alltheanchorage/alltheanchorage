import { getCollection, type CollectionEntry } from 'astro:content';
import { GOATCOUNTER_CODE } from './site';

interface HitsResponse {
	hits: { path: string; count: number }[];
}

async function fetchHits(api: URL, token: string): Promise<HitsResponse['hits']> {
	const response = await fetch(api, {
		headers: { Authorization: `Bearer ${token}` },
		signal: AbortSignal.timeout(15_000),
	});
	if (!response.ok) {
		// Error pages are full HTML; the message is in the first <p>.
		const body = await response.text();
		const message = body.match(/<p>([^<]*)<\/p>/)?.[1] ?? body.slice(0, 200);
		throw new Error(`HTTP ${response.status}: ${message}`);
	}
	return ((await response.json()) as HitsResponse).hits ?? [];
}

/** Fetches hits since `start`, trying twice since GoatCounter occasionally
	errors for no lasting reason. Undefined if both attempts fail. */
async function fetchHitsSince(start: Date, token: string): Promise<HitsResponse['hits'] | undefined> {
	const api = new URL(`https://${GOATCOUNTER_CODE}.goatcounter.com/api/v0/stats/hits`);
	// GoatCounter wants the start rounded to the hour.
	const hour = 60 * 60 * 1000;
	const rounded = new Date(Math.floor(start.getTime() / hour) * hour);
	api.searchParams.set('start', rounded.toISOString().replace(/\.\d+Z$/, 'Z'));
	api.searchParams.set('limit', '100');

	for (let attempt = 1; ; attempt++) {
		try {
			return await fetchHits(api, token);
		} catch (error) {
			if (attempt >= 2) {
				console.warn(`[most read] Couldn't fetch GoatCounter stats: ${error}`);
				return undefined;
			}
			console.warn(`[most read] Couldn't fetch GoatCounter stats, retrying: ${error}`);
			await new Promise((resolve) => setTimeout(resolve, 5_000));
		}
	}
}

/**
 * The articles with the most visitors over the past `days`, according to
 * GoatCounter, fetched when the site is built. Between issues a week can go by
 * with few or no article visits, so when the past `days` turn up fewer than
 * `count` articles this looks back 30 days, then all the way to the first
 * article, so the box doesn't vanish during quiet stretches.
 *
 * Needs a read-statistics API key in the GOATCOUNTER_TOKEN environment variable
 * (a GitHub Actions secret). Returns an empty list instead of failing the build
 * when there's no key (e.g. building locally) or the stats can't be fetched.
 */
export async function getMostReadArticles(count = 5, days = 7): Promise<CollectionEntry<'articles'>[]> {
	const token = process.env.GOATCOUNTER_TOKEN;
	if (!token) return [];

	const articles = await getCollection('articles', ({ data }) => !data.draft);
	if (articles.length === 0) return [];
	const firstArticle = new Date(Math.min(...articles.map((article) => article.data.date.getTime())));
	const day = 24 * 60 * 60 * 1000;
	// Each fallback only counts if it reaches further back than the one before.
	const windows: { label: string; start: Date }[] = [];
	for (const window of [
		{ label: `${days} days`, start: new Date(Date.now() - days * day) },
		{ label: '30 days', start: new Date(Date.now() - 30 * day) },
		{ label: 'all time', start: firstArticle },
	]) {
		if (windows.length === 0 || window.start < windows.at(-1)!.start) windows.push(window);
	}

	let ranked: CollectionEntry<'articles'>[] = [];
	for (const { label, start } of windows) {
		const hits = await fetchHitsSince(start, token);
		if (!hits) break;
		ranked = rankArticles(articles, hits).slice(0, count);
		if (ranked.length >= count) break;
		console.warn(`[most read] Only ${ranked.length} article(s) visited in the past ${label}, looking further back`);
	}
	return ranked;
}

/** Articles that appear in `hits`, most visitors first. */
function rankArticles(
	articles: CollectionEntry<'articles'>[],
	hits: HitsResponse['hits'],
): CollectionEntry<'articles'>[] {
	// Tally visitors per article; "/articles/x" and "/articles/x/" both count.
	const visitors = new Map<string, number>();
	for (const { path, count } of hits) {
		const id = path.match(/^\/articles\/([^/?#]+)\/?$/)?.[1];
		if (id) visitors.set(id, (visitors.get(id) ?? 0) + count);
	}

	return articles
		.filter((article) => visitors.has(article.id))
		.sort((a, b) => visitors.get(b.id)! - visitors.get(a.id)!);
}
