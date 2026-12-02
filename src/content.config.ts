import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const articles = defineCollection({
	loader: glob({
		pattern: '**/*.md',
		base: './src/content/articles',
		// Each article lives in its own folder (e.g.
		// articles/2026_07/some-headline/index.md, grouped by year_month purely
		// for author-side tidiness, with any image alongside it). The id/slug is
		// just the article's own folder name — the year_month grouping folder is
		// never part of the public URL.
		generateId: ({ entry }) => {
			const withoutExt = entry.replace(/\.md$/, '');
			const withoutIndex = withoutExt.endsWith('/index')
				? withoutExt.slice(0, -'/index'.length)
				: withoutExt;
			const segments = withoutIndex.split('/');
			return segments[segments.length - 1];
		},
	}),
	schema: ({ image }) =>
		z.object({
			// Headline shown on the home page, archive pages, and the article page.
			title: z.string(),
			// Section tag shown above the headline, e.g. "Science" or "Business".
			category: z.string().default('Satire'),
			// Publication date. Drives sort order and which Year/Month nav tab the article appears under.
			date: z.date(),
			// Short teaser shown on the home page and archive pages. Falls back to the
			// start of the article body if omitted.
			excerpt: z.string().optional(),
			// Optional lead image, resolved relative to this article's file.
			image: image().optional(),
			// Alt text and caption may be left blank (null) in frontmatter.
			imageAlt: z.string().nullish(),
			imageCaption: z.string().nullish(),
			// Byline, e.g. "Staff Writer" or a fictional reporter name.
			author: z.string().optional(),
			// Set true to keep working on an article without publishing it.
			draft: z.boolean().default(false),
			// Show this article in the centered hero layout on the home page. Any
			// number of articles can be marked main; it only changes the layout,
			// not the position, which always follows `order`.
			main: z.boolean().default(false),
			// Breaks ties among articles in the same year+month — higher numbers sort
			// higher on the page. Has no effect across different months (chronological
			// month grouping always wins). Ties fall back to date, then id.
			order: z.coerce.number().default(0),
			// Set true to swap the gold highlight color for pink on this article.
			advice: z.boolean().default(false),
			// Set true to add an outside-contributor note at the bottom of the article.
			guest: z.boolean().default(false),
			// Set true for a cartoon: the image gets the centered hero layout on the
			// home page with the title shown below it as the caption, no category,
			// and a blue frame. The article page is centered to match.
			cartoon: z.boolean().default(false),
			// Set true to show only the article text on its page: no category,
			// headline, byline, date, or image. Listings still show the headline.
			bare: z.boolean().default(false),
		}),
});

export const collections = { articles };
