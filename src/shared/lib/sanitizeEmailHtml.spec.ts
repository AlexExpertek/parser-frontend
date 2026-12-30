import { describe, expect, it } from 'vitest';

import { sanitizeEmailHtml } from './sanitizeEmailHtml';

describe('sanitizeEmailHtml', () => {
  it('keeps formatted content and safe images', () => {
    const html = sanitizeEmailHtml(
      '<h2>Заголовок</h2><p><strong>Текст</strong> <a href="https://tdsm.ru/">ссылка</a></p>' +
        '<img src="http://localhost:8000/api/v1/mailings/images/token" alt="Фото">',
    );

    expect(html).toContain('<h2>Заголовок</h2>');
    expect(html).toContain('<strong>Текст</strong>');
    expect(html).toContain('href="https://tdsm.ru/"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('src="http://localhost:8000/api/v1/mailings/images/token"');
    expect(html).toContain('alt="Фото"');
  });

  it('removes scripts, event handlers and unsafe urls', () => {
    const html = sanitizeEmailHtml(
      '<p onclick="alert(1)">Текст</p><script>alert(1)</script>' +
        '<a href="javascript:alert(2)">плохая ссылка</a>' +
        '<img src="javascript:alert(3)" onerror="alert(4)">',
    );

    expect(html).not.toContain('script');
    expect(html).not.toContain('onclick');
    expect(html).not.toContain('onerror');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('Текст');
    expect(html).toContain('плохая ссылка');
  });

  it('renders plain text as paragraphs', () => {
    const html = sanitizeEmailHtml('Первая строка\nВторая строка');

    expect(html).toContain('<p>Первая строка</p>');
    expect(html).toContain('<p>Вторая строка</p>');
  });

  it('returns empty string for empty input', () => {
    expect(sanitizeEmailHtml(null)).toBe('');
    expect(sanitizeEmailHtml('   ')).toBe('');
  });
});
