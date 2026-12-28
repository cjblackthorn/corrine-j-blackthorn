import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

const read = route => readFileSync(path.join('dist', route), 'utf8');
const home = read('index.html');
const contact = read('contact/index.html');
assert.ok(contact.includes('Connect and collaborate.'), 'Contact page not rendered');
assert.ok(contact.includes('rel="canonical" href="https://corrinejblackthorn.com/contact/"'), 'Contact canonical missing');
assert.ok(contact.includes('LinkedIn'), 'Missing professional contact destination');
assert.ok(!/<form(?:\s|>)/i.test(contact), 'Contact page unexpectedly captures form data');
const publicEmail = 'contact@corrinejblackthorn.com';
const dist = path.resolve('dist');
const htmlRoutes = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  const full = path.join(dir, entry.name);
  return entry.isDirectory() ? htmlRoutes(full) : entry.isFile() && entry.name.endsWith('.html') ? [full] : [];
});
const decodeEntities = html => html.replace(/&#(?:x([0-9a-f]+)|(\d+));?/gi, (all, hex, decimal) => {
  const code = Number.parseInt(hex ?? decimal, hex ? 16 : 10);
  return Number.isSafeInteger(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
}).replace(/&(?:commat|period|colon|amp);/gi, entity => ({'&commat;':'@','&period;':'.','&colon;':':','&amp;':'&'})[entity.toLowerCase()]);
const emailPattern = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
function checkEmails(raw, route) {
  const html = decodeEntities(raw);
  const emails = html.match(emailPattern) || [];
  assert.ok(emails.every(address => address.toLowerCase() === publicEmail), 'Unauthorized email address in generated route: ' + route);
  const links = [...html.matchAll(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)]
    .map(link => (link[1] ?? link[2] ?? link[3]).trim()).filter(url => /^mailto:/i.test(url));
  for (const url of links) {
    const [recipient, query = ''] = url.slice(7).split(/\?(.*)/s);
    let decoded;
    try { decoded = decodeURIComponent(recipient).toLowerCase(); }
    catch { assert.fail('Invalid email destination encoding in generated route: ' + route); }
    assert.ok(decoded === publicEmail, 'Unauthorized email destination in generated route: ' + route);
    assert.ok(![...new URLSearchParams(query).keys()].some(key => ['to', 'cc', 'bcc'].includes(key.toLowerCase())), 'Additional email recipient in generated route: ' + route);
    const queryEmails = [...new URLSearchParams(query).values()].flatMap(value => value.match(emailPattern) || []);
    assert.ok(queryEmails.every(address => address.toLowerCase() === publicEmail), 'Unauthorized email address in mail link query: ' + route);
  }
  return links.length;
}
assert.ok(checkEmails(contact, 'contact/index.html') > 0, 'Public email route missing');
assert.ok(contact.includes(publicEmail), 'Selectable public address missing');
assert.ok(!/tel:/i.test(contact), 'Telephone links must not be published');
const routes = htmlRoutes(dist);
assert.ok(routes.length > 0, 'No generated HTML routes found');
for (const route of routes) checkEmails(readFileSync(route, 'utf8'), path.relative(dist, route));
assert.ok(home.includes('href="/contact/"'), 'Header contact navigation missing');
assert.ok(home.includes('aria-controls="site-primary-nav"'), 'Accessible menu relationship missing');
const sitemap=read('sitemap.xml');
assert.ok(sitemap.includes('https://corrinejblackthorn.com/contact/'), 'Contact missing from sitemap');
for(const route of ['index.html','about/index.html','contact/index.html']){
  assert.ok(existsSync(path.join('dist',route)), 'Missing generated route: '+route);
}
assert.ok(!existsSync(path.join(dist, 'resume', 'Corrine-J-Blackthorn-Resume.pdf')), 'Public resume must not be deployed');
for (const route of routes) {
  const html = readFileSync(route, 'utf8');
  assert.ok(!/href\s*=\s*["'][^"']*\/resume\/[^"']*\.pdf/i.test(html), 'Public resume link in ' + route);
}
assert.ok(home.includes('href="/advocacy/"'), 'Advocacy navigation missing');
assert.ok(home.includes('href="/accessibility/"'), 'Accessibility navigation missing');
assert.ok(existsSync(path.join(dist,'accessibility/index.html')), 'Missing accessibility statement');
assert.ok(sitemap.includes('https://corrinejblackthorn.com/accessibility/'), 'Accessibility statement missing from sitemap');
assert.ok(!read('photography/index.html').includes('Original photograph from Corrine'), 'Generic gallery alt text remains');
console.log('PASS: R4 contact, privacy, navigation, sitemap and route smoke checks');
