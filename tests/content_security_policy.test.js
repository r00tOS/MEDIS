const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const pages = ['index.html', ...fs.readdirSync(path.join(root, 'sites')).map((file) => `sites/${file}`)];

describe.each(pages)('Content Security Policy in %s', (page) => {
  const html = fs.readFileSync(path.join(root, page), 'utf8');

  test('lässt nur eigene Skripte zu', () => {
    const [, policy] = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);
    expect(policy).toContain("default-src 'self'");
    expect(policy).not.toContain('script-src');
  });

  test('enthält keine Inline-Skripte und keine fremden Quellen', () => {
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)/);
    expect(html).not.toMatch(/\son[a-z]+="/);
    expect(html).not.toMatch(/(src|href)="(https?:)?\/\//);
  });
});

test('Skripte erzeugen keine Inline-Handler', () => {
  const scripts = fs
    .readdirSync(path.join(root, 'scripts'))
    .filter((file) => file.endsWith('.js') && !file.startsWith('jspdf'));
  scripts.forEach((file) => {
    expect(fs.readFileSync(path.join(root, 'scripts', file), 'utf8')).not.toMatch(/\son[a-z]+="/);
  });
});
