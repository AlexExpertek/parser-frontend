const BLOCKED_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'link',
  'meta',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'option',
  'video',
  'audio',
  'source',
  'track',
  'canvas',
  'svg',
  'math',
  'template',
  'noscript',
]);

const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'strike',
  'ul',
  'ol',
  'li',
  'a',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'blockquote',
  'hr',
  'img',
  'code',
  'pre',
  'span',
  'div',
  'sub',
  'sup',
]);

const ALLOWED_ATTRS: Record<string, Set<string>> = {
  a: new Set(['href', 'title']),
  img: new Set(['src', 'alt', 'title']),
};

const sanitizeUrl = (raw: string, attr: 'href' | 'src'): string | null => {
  const value = raw.trim();
  if (!value) return null;
  if (attr === 'href' && value.startsWith('#')) return value;
  try {
    const parsed = new URL(value, window.location.origin);
    if (attr === 'src') {
      return ['http:', 'https:'].includes(parsed.protocol) ? value : null;
    }
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol) ? value : null;
  } catch {
    return null;
  }
};

export const sanitizeEmailHtml = (html: string | null | undefined): string => {
  if (!html || !html.trim()) return '';
  const source = html.trim();
  if (!/<[a-zA-Z][^>]*>/.test(source)) {
    const container = document.createElement('div');
    for (const line of source.split('\n')) {
      const paragraph = document.createElement('p');
      paragraph.textContent = line;
      container.appendChild(paragraph);
    }
    return container.innerHTML;
  }
  const doc = new DOMParser().parseFromString(source, 'text/html');
  const root = doc.body;
  for (const element of Array.from(root.querySelectorAll('*'))) {
    const tag = element.tagName.toLowerCase();
    if (BLOCKED_TAGS.has(tag)) {
      element.remove();
      continue;
    }
    if (!ALLOWED_TAGS.has(tag)) {
      const parent = element.parentNode;
      if (!parent) continue;
      while (element.firstChild) {
        parent.insertBefore(element.firstChild, element);
      }
      parent.removeChild(element);
      continue;
    }
    for (const attr of Array.from(element.attributes)) {
      const name = attr.name.toLowerCase();
      if (!ALLOWED_ATTRS[tag]?.has(name)) {
        element.removeAttribute(attr.name);
        continue;
      }
      if (name === 'href' || name === 'src') {
        const clean = sanitizeUrl(attr.value, name);
        if (clean === null) {
          element.removeAttribute(attr.name);
        } else {
          element.setAttribute(name, clean);
        }
      }
    }
    if (tag === 'img') {
      if (!element.getAttribute('src')) {
        element.remove();
        continue;
      }
      element.setAttribute('loading', 'lazy');
    }
    if (tag === 'a' && element.getAttribute('href')) {
      element.setAttribute('target', '_blank');
      element.setAttribute('rel', 'noopener noreferrer');
    }
  }
  return root.innerHTML;
};
