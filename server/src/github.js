import { Repo, Setting } from './db.js';
import { config } from './config.js';
import { HttpError } from './validate.js';

export async function syncRepos() {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'portfolio-site' };
  if (config.githubToken) headers.Authorization = `Bearer ${config.githubToken}`;
  const chosen = String((await Setting.findByPk('social'))?.value?.githubUser || '').trim();
  if (chosen && !/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(chosen)) throw new HttpError(400, 'The GitHub username in Social Links is not valid.');
  let response;
  try {
    response = await fetch(`https://api.github.com/users/${encodeURIComponent(chosen || config.githubUser)}/repos?per_page=100&sort=pushed`,
      { headers, signal: AbortSignal.timeout(10000) });
  } catch {
    throw new HttpError(502, 'Could not reach GitHub. Previously synced repositories are unchanged.');
  }
  if ([403, 429].includes(response.status) && response.headers.get('x-ratelimit-remaining') === '0') {
    const reset = new Date(Number(response.headers.get('x-ratelimit-reset')) * 1000);
    throw new HttpError(429, `GitHub rate limit reached. Try again after ${reset.toLocaleTimeString()}, or set GITHUB_TOKEN.`);
  }
  if (!response.ok) throw new HttpError(502, `GitHub returned an error (${response.status}).`);
  const repos = await response.json();
  for (const repo of repos) {
    // "selected" is deliberately absent so a refresh never changes what is showcased.
    await Repo.upsert({
      id: repo.id, name: repo.name, description: repo.description || '', language: repo.language || '',
      url: repo.html_url, homepage: /^https?:\/\//.test(repo.homepage || '') ? repo.homepage : '',
      stars: repo.stargazers_count || 0, forks: repo.forks_count || 0, pushedAt: repo.pushed_at,
    }, { fields: ['name', 'description', 'language', 'url', 'homepage', 'stars', 'forks', 'pushedAt', 'updatedAt'] });
  }
  // Drop repositories that are no longer public.
  const ids = new Set(repos.map((r) => String(r.id)));
  if (repos.length < 100) {
    for (const row of await Repo.findAll()) if (!ids.has(String(row.id))) await row.destroy();
  }
  return repos.length;
}
