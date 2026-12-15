import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const read = route => readFileSync(path.join('dist', route), 'utf8');
const home = read('index.html');
const contact = read('contact/index.html');
assert.ok(contact.includes('Connect and collaborate.'), 'Contact page not rendered');
assert.ok(contact.includes('rel="canonical" href="https://corrinejblackthorn.com/contact/"'), 'Contact canonical missing');
assert.ok(contact.includes('LinkedIn'), 'Missing professional contact destination');
assert.ok(!/<form(?:\s|>)/i.test(contact), 'Contact page unexpectedly captures form data');
const publicEmail = 'contact@corrinejblackthorn.com';
const mailLinks = [...contact.matchAll(/href=["']mailto:([^"'?]+)(?:\?[^"']*)?["']/gi)];
assert.ok(mailLinks.length > 0, 'Public email route missing');
assert.ok(mailLinks.every(match => match[1].toLowerCase() === publicEmail), 'Unauthorized email destination');
assert.ok(contact.includes(publicEmail), 'Selectable public address missing');
assert.ok(!/tel:/i.test(contact), 'Telephone links must not be published');
const emails = contact.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
assert.ok(emails.every(address => address.toLowerCase() === publicEmail), 'Unauthorized email address on contact page');
assert.ok(home.includes('href="/contact/"'), 'Header contact navigation missing');
assert.ok(home.includes('aria-controls="site-primary-nav"'), 'Accessible menu relationship missing');
const sitemap=read('sitemap.xml');
assert.ok(sitemap.includes('https://corrinejblackthorn.com/contact/'), 'Contact missing from sitemap');
for(const route of ['index.html','about/index.html','contact/index.html']){
  assert.ok(existsSync(path.join('dist',route)), 'Missing generated route: '+route);
}
console.log('PASS: R4 contact, privacy, navigation, sitemap and route smoke checks');
