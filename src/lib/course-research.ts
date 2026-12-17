export type CourseResearchOutcome<T> = { value: T } | { error: Error };

export function isTrustedCourseDomain(domain: string) {
  const normalized = domain.toLowerCase().replace(/\.$/, "");
  return normalized.endsWith(".edu") || normalized === "edu" ||
    normalized.endsWith(".gov") || normalized === "gov" ||
    ["developer.mozilla.org", "docs.python.org", "docs.github.com", "learn.microsoft.com", "developer.apple.com", "docs.oracle.com"]
      .some((trusted) => normalized === trusted || normalized.endsWith(`.${trusted}`));
}

function decodeSearchMarkup(value: string) {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function resolveBingResultUrl(href: string) {
  try {
    const link = new URL(decodeSearchMarkup(href));
    if (link.hostname !== "www.bing.com" || !link.pathname.startsWith("/ck/a")) return link.href;
    const encodedTarget = link.searchParams.get("u");
    if (!encodedTarget?.startsWith("a1")) return "";
    const target = Buffer.from(encodedTarget.slice(2), "base64url").toString("utf8");
    return new URL(target).href;
  } catch {
    return "";
  }
}

export type TrustedSearchResult = { title: string; url: string; excerpt: string; domain: string };

export function parseTrustedSearchResults(html: string, limit = 4): TrustedSearchResult[] {
  const results: TrustedSearchResult[] = [];
  const maximumResults = Math.max(0, Math.min(10, Math.floor(limit)));
  if (!maximumResults) return results;
  const blocks = html.slice(0, 1_000_000).matchAll(/<li\b[^>]*class=["'][^"']*\bb_algo\b[^"']*["'][\s\S]*?<\/li>/gi);
  for (const match of blocks) {
    const block = match[0];
    const anchor = block.match(/<h2\b[^>]*>\s*<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
    if (!anchor) continue;
    const url = resolveBingResultUrl(anchor[1]);
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      continue;
    }
    if (
      parsedUrl.protocol !== "https:" ||
      parsedUrl.username ||
      parsedUrl.password ||
      !isTrustedCourseDomain(parsedUrl.hostname)
    ) continue;
    const title = decodeSearchMarkup(anchor[2]).slice(0, 220);
    const snippetMatch = block.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);
    const excerpt = snippetMatch ? decodeSearchMarkup(snippetMatch[1]).slice(0, 900) : "";
    if (!title || !excerpt) continue;
    results.push({ title, url: parsedUrl.href, excerpt, domain: parsedUrl.hostname });
    if (results.length >= maximumResults) break;
  }
  return results;
}

export function countCourseTeachingWords(text: string) {
  return text.match(/\b[\w'-]+\b/g)?.length ?? 0;
}

export function getUnfinishedCourseLessonIndexes(statuses: readonly string[]) {
  return statuses.flatMap((status, index) => status === "ready" ? [] : [index]);
}

export function combineCourseSources<T extends { url: string }>(
  lessonSources: readonly T[],
  courseSources: readonly T[],
  limit = 10,
): T[] {
  if (limit <= 0) return [];
  const unique = new Map<string, T>();
  for (const source of [...lessonSources, ...courseSources]) {
    if (!unique.has(source.url)) unique.set(source.url, source);
    if (unique.size >= limit) break;
  }
  return [...unique.values()];
}

export function startBoundedCourseResearch<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): { results: Promise<CourseResearchOutcome<R>>[]; done: Promise<void> } {
  const resolvers: Array<(outcome: CourseResearchOutcome<R>) => void> = [];
  const results = items.map(() => new Promise<CourseResearchOutcome<R>>((resolve) => resolvers.push(resolve)));
  let cursor = 0;
  const runWorker = async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      try {
        resolvers[index]({ value: await worker(items[index], index) });
      } catch (error) {
        resolvers[index]({ error: error instanceof Error ? error : new Error("Course research failed.") });
      }
    }
  };
  const workerCount = Math.max(1, Math.min(items.length, Math.floor(concurrency) || 1));
  const done = Promise.all(Array.from({ length: workerCount }, () => runWorker())).then(() => undefined);
  return { results, done };
}
