import { describe, expect, it } from 'vitest';
import { GET } from '../robots.txt';

describe('robots.txt', () => {
  it('운영 도메인 기준 sitemap 주소를 담는다', async () => {
    const res = await GET({ site: new URL('https://fastboard.example/') } as never);
    const body = await res.text();
    expect(body).toContain('User-agent: *');
    expect(body).toContain('Sitemap: https://fastboard.example/sitemap-index.xml');
    expect(res.headers.get('Content-Type')).toContain('text/plain');
  });
});
