interface SearchResult {
  query?: { search?: Array<{ title: string }> };
}

interface SummaryResult {
  extract?: string;
  content_urls?: { desktop?: { page?: string } };
}

export async function wikipedia(query: string): Promise<string> {
  const searchUrl =
    "https://en.wikipedia.org/w/api.php?action=query&format=json&list=search" +
    `&srsearch=${encodeURIComponent(query)}&srlimit=1&origin=*`;
  const searchResp = await fetch(searchUrl);
  if (!searchResp.ok) throw new Error(`Wikipedia search failed: ${searchResp.status}`);
  const searchData = (await searchResp.json()) as SearchResult;
  const hits = searchData.query?.search ?? [];
  if (hits.length === 0) return `No Wikipedia results for "${query}".`;

  const title = hits[0]!.title;
  const summaryUrl =
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
  const summaryResp = await fetch(summaryUrl);
  if (!summaryResp.ok) throw new Error(`Wikipedia summary failed: ${summaryResp.status}`);
  const summary = (await summaryResp.json()) as SummaryResult;

  const url = summary.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}`;
  return `TITLE: ${title}\n\n${summary.extract ?? "(no extract available)"}\n\nURL: ${url}`;
}
