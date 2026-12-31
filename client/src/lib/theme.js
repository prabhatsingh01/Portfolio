const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');

export function applyTheme(brand = {}) {
  for (const [key, variable] of [['background', '--bg'], ['surface', '--surface'], ['ink', '--ink'], ['accent', '--accent']]) {
    if (/^#[0-9a-f]{6}$/i.test(brand[key] || '')) document.documentElement.style.setProperty(variable, rgb(brand[key]));
  }
  if (brand.favicon) {
    let link = document.querySelector('link[rel="icon"]');
    if (!link) document.head.append((link = Object.assign(document.createElement('link'), { rel: 'icon' })));
    link.href = brand.favicon;
  }
}
