import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const bytes = readFileSync(new URL('../privacy-policy/manga-tracker/index.html', import.meta.url));
const html = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
const article = html.match(/<article class="legal-document">([\s\S]*?)<\/article>/)?.[1];
const main = html.match(/<main id="legal-content" class="legal-shell">([\s\S]*?)<\/main>/)?.[1];
const decode = (text) => text.replace(/&(amp|lt|gt|quot|#39);/g, (_, entity) =>
  ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[entity]);
const text = (markup) => decode(markup.replace(/<\/?a\b[^>]*>/g, '').replace(/<[^>]*>/g, ' '))
  .replace(/\s+/g, ' ').trim();
const sections = article.split(/(?=<h2\b[^>]*>\d+\. )/);
const section = (number) => text(sections[number]);
const sha256 = (input) => createHash('sha256').update(input).digest('hex');

test('preserves the public identity, metadata and existing page shell', () => {
  assert.match(html, /<html lang="de" data-theme="dark">/);
  assert.match(html, /<meta charset="utf-8">/);
  assert.match(html, /<title>Datenschutzerklärung für Manga Tracker · RealityForge<\/title>/);
  assert.match(html, /<meta name="description" content="Datenschutzerklärung für die Android-App Manga Tracker der RealityForge GbR\.">/);
  assert.match(html, /<meta name="robots" content="noindex,follow">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/realityforge\.eu\/privacy-policy\/manga-tracker\/">/);
  assert.match(html, /<link rel="icon" type="image\/png" href="\/assets\/favicon\.png">/);
  assert.match(html, /<link rel="stylesheet" href="\/assets\/styles\.css">/);
  assert.match(html, /<body class="legal-page privacy-page">/);
  assert.match(html, /<main id="legal-content" class="legal-shell">/);
  assert.match(html, /<a class="skip-link" href="#legal-content">Zum Inhalt springen<\/a>/);
  assert.match(html, /class="brand" role="img" aria-label="RealityForge"/);
  assert.equal([...html.matchAll(/<h1\b/g)].length, 1);
  assert.match(html, /<h1>Datenschutzerklärung für die Android-App „Manga Tracker“<\/h1>/);
});

test('contains the overview, all 17 sections in order, subheadings and six complete lists', () => {
  const headings = [...article.matchAll(/<h2\b[^>]*>([^<]+)<\/h2>/g)].map((match) => decode(match[1]));
  assert.equal(headings.shift(), 'Das Wichtigste auf einen Blick');
  assert.deepEqual(headings.map((heading) => heading.match(/^(\d+)\. /)?.[1]),
    Array.from({ length: 17 }, (_, index) => String(index + 1)));
  assert.deepEqual(sections.map((part) => part.match(/<h3>/g)?.length ?? 0),
    [0, 0, 0, 0, 0, 3, 0, 4, 0, 4, 3, 0, 0, 3, 0, 0, 0, 8]);
  const lists = [...article.matchAll(/<ul role="list">([\s\S]*?)<\/ul>/g)];
  assert.deepEqual(lists.map(([, list]) => list.match(/<li>/g).length), [5, 4, 3, 4, 3, 4]);
  assert.match(article, /<p class="legal-updated">Stand vom 28\. Dezember 2026<\/p>/);
  assert.ok(text(main).endsWith('Die aktuelle Fassung finden Sie unter https://realityforge.eu/privacy-policy/manga-tracker/'));
});

// These proposed edits are separate from the earlier signed-off feedback notice.
const diagnosisEdits = [
  ["Stand vom 18. Dezember 2026","Stand vom 28. Dezember 2026"],
  ["Nutzungsanalyse und Push-Benachrichtigungen sind anfangs ausgeschaltet. Sie können beides in der App unabhängig voneinander aktivieren und wieder ausschalten.","Nutzungsanalyse und Push-Benachrichtigungen sind anfangs ausgeschaltet. Das gilt auch für die freiwillige Fehlerdiagnose, sofern Ihre App-Version sie anbietet. Sie können jede dieser Funktionen in der App unabhängig von den anderen ein- und ausschalten."],
  ["Feedback-Entwürfe, Analyse-Einwilligungen und Push-Registrierungstoken","Feedback-Entwürfe, Ihre Entscheidungen über die Nutzungsanalyse und Fehlerdiagnose sowie Push-Registrierungstoken"],
  ["7. Freiwillige Nutzungsanalyse mit Google Analytics for Firebase","7. Freiwillige Nutzungsanalyse und Fehlerdiagnose"],
  ["Er ist unabhängig von Push und Feedback.","Er ist unabhängig von Push und Feedback sowie von Ihrer Entscheidung zur Fehlerdiagnose."],
  ["Diese Android-Einstellung ist unabhängig von der Nutzungsanalyse in Manga Tracker. Die App verwendet kein Firebase Crashlytics.","Diese Android-Einstellung ist unabhängig von der Nutzungsanalyse und der freiwilligen Fehlerdiagnose in Manga Tracker. Sie steuert auch den Versand an Firebase Crashlytics nicht."],
  ["Infrastruktur-, Analyse- oder Zustelldienste","Infrastruktur-, Analyse-, Diagnose- oder Zustelldienste"],
  ["Nutzungsanalyse und Push lassen sich in der App getrennt ausschalten.","Nutzungsanalyse, Fehlerdiagnose und Push lassen sich in der App getrennt ausschalten."],
  ["Ihre Wahl","Ihre Wahl bei Google Analytics for Firebase"],
];

function withoutDiagnostics(value) {
  const block = section(7).match(/Freiwillige Fehlerdiagnose mit Firebase Crashlytics .+?§ 25 Abs\. 1 TDDDG\./)?.[0];
  assert.ok(block);
  assert.equal(sha256(block), '0f11f94d08d40ffdec93dd62c1c540b657a18aaccb66f774fca1c6ff3d5e2e38');
  assert.equal(value.split(block).length, 2);
  let previous = value.replace(block + ' ', '');
  for (const [before, after] of [...diagnosisEdits].reverse()) {
    assert.equal(previous.split(after).length, 2);
    previous = previous.replace(after, before);
  }
  return previous;
}

test('describes a separate voluntary diagnosis decision without changing the existing choices', () => {
  for (const expected of ['zunächst ausgeschaltet', 'unabhängig von Nutzungsanalyse und Push',
    'Installations-, Sitzungs- und Ereigniskennungen', 'nicht anonym', 'keine Berichte nach',
    'jederzeit widerrufen', 'übergebene Daten können noch zugestellt werden', '90 Tage',
    'Art. 6 Abs. 1 Buchst. a DSGVO', '§ 25 Abs. 1 TDDDG']) {
    assert.ok(section(7).includes(expected), expected);
  }
  assert.match(section(3), /Entscheidungen über die Nutzungsanalyse und Fehlerdiagnose/);
  assert.match(section(11), /Android-Einstellung ist unabhängig.*Fehlerdiagnose/);
  assert.match(section(14), /Nutzungsanalyse, Fehlerdiagnose und Push.*getrennt ausschalten/);
  assert.doesNotMatch(html, /kein Firebase Crashlytics/);
});

// Keep the signed-off 17 December text as the independent baseline.
// Only the following literal replacements in section 9 were approved for public feedback.
const feedbackChanges = [
  [
    'Derzeit ist der Versand über das Feedback-Formular auf einen freigeschalteten Testbetrieb beschränkt. Die öffentliche Annahme ist ausgeschaltet.',
    'In App-Versionen mit öffentlichem Feedback-Formular können Sie uns freiwillig und ohne persönliche Testfreigabe eine Meldung senden.',
  ],
  [
    'Die gesonderte Freigabe für Feedback gilt bis zu 14 Tage',
    'Die gesonderte Freigabe für Feedback im geschützten Testbetrieb gilt bis zu 14 Tage',
  ],
  [
    'Im derzeitigen Testbetrieb erfolgt keine Auswertung der Meldungen durch KI.',
    'Unser Team prüft die Meldungen manuell. Wir setzen dafür weder im regulären Betrieb noch im Testbetrieb KI ein.',
  ],
];

test('preserves the approved text outside the new notice and its date', () => {
  // Keep the 18 December version and the two earlier digests independently verifiable.
  const current = withoutDiagnostics(text(main));
  const notice = section(9).match(/Unser Team entscheidet über jede Meldung\..+?Abschnitten 14 bis 16\./)?.[0];
  assert.ok(notice);
  assert.equal(sha256(notice), '15abc360a69d448714c42365c9606b357fbdeaf1488f835901f2e2a9f0c9427c');
  assert.match(notice,/Cloudflare Workers AI.*Nur die Kategorie.*keine KI-Prüfung.*Art\. 6 Abs\. 1 Buchst\. f DSGVO.*Widerspruchsrechts/);
  assert.equal(current.split(notice).length, 2);
  assert.ok(section(9).includes(notice));
  assert.doesNotMatch(current, /weder im regulären Betrieb noch im Testbetrieb KI/);
  const visible = current.replace(notice, feedbackChanges[2][1])
    .replace('Stand vom 18. Dezember 2026','Stand vom 17. Dezember 2026');
  let previous = visible;
  for (const [before, after] of feedbackChanges) {
    assert.equal(section(9).replace(notice, feedbackChanges[2][1]).split(after).length, 2);
    assert.equal(visible.split(after).length, 2);
    assert.ok(!visible.includes(before));
    previous = previous.replace(after, before);
  }
  assert.equal(sha256(previous), 'd40b019bc2f06bb274037bde7698047d56886608bacae1b062e932e7e75e416c');
  assert.equal(sha256(visible), 'fcdafda88f49934779fddedae3d648adbac766b7d9af5fafebd4eb30fa789ce2');
  if (process.env.MANGA_PRIVACY_TXT) {
    const source = readFileSync(process.env.MANGA_PRIVACY_TXT);
    assert.equal(sha256(source), '6ff18f6aa287e819df1ecbc6f38d16fb8d1d8306d1265428f0cdc281e7f8dded');
    const original = new TextDecoder('utf-8', { fatal: true }).decode(source);
    const approved = original.replace(/^- /gm, '').replace(/\s+/g, ' ').trim();
    assert.equal(previous, approved);
    assert.equal(visible, feedbackChanges.reduce((value, [from, to]) => value.replace(from, to), approved));
  }
});

test('has balanced semantic HTML, valid list nesting, unique IDs and no heading-level skips', () => {
  const stack = [];
  const voids = new Set(['meta', 'link', 'br']);
  for (const match of html.matchAll(/<\/?([a-z][a-z0-9]*)\b[^>]*>/gi)) {
    const [tag, rawName] = match;
    const name = rawName.toLowerCase();
    if (voids.has(name)) continue;
    if (tag.startsWith('</')) assert.equal(stack.pop(), name, `Unbalanced ${tag}`);
    else {
      if (name === 'li') assert.equal(stack.at(-1), 'ul');
      if (stack.at(-1) === 'ul') assert.equal(name, 'li');
      if (name === 'h2') assert.ok(['article', 'section'].includes(stack.at(-1)));
      if (name === 'h3') assert.equal(stack.at(-1), 'article');
      if (name === 'p') assert.ok(['article', 'section'].includes(stack.at(-1)));
      if (name === 'a') assert.ok(!stack.includes('a'));
      stack.push(name);
    }
  }
  assert.deepEqual(stack, []);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(ids.length, new Set(ids).size);
  const levels = [...main.matchAll(/<h([1-6])\b/g)].map((match) => Number(match[1]));
  for (let index = 1; index < levels.length; index++) assert.ok(levels[index] <= levels[index - 1] + 1);
  assert.doesNotMatch(article, /<h[4-6]\b/);
  assert.doesNotMatch(html, /&(?!amp;|lt;|gt;|quot;|#39;)/);
  assert.doesNotMatch(main, /\bhidden\b|aria-hidden|<template\b|<!--/i);
});

test('marks every source URL and email as a valid, readable link', () => {
  const links = [...article.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)];
  assert.equal(links.length, 29);
  assert.equal(links.filter(([, href]) => href.startsWith('mailto:')).length, 6);
  assert.equal(links.length, article.match(/<a\b/g).length);
  for (const [, encodedHref, encodedLabel] of links) {
    const href = decode(encodedHref);
    const label = decode(encodedLabel);
    if (href.startsWith('mailto:')) assert.equal(href, `mailto:${label}`);
    else {
      assert.equal(new URL(href).protocol, 'https:');
      const bareHost = ['m.media-amazon.com', 'images-na.ssl-images-amazon.com'].includes(label);
      assert.equal(href, bareHost ? `https://${label}/` : label);
    }
  }
  const unlinked = article.replace(/<a\b[^>]*>[\s\S]*?<\/a>/g, '');
  assert.doesNotMatch(unlinked, /https?:\/\/|@|media-amazon\.com|images-amazon\.com/);
  assert.match(article, /href="mailto:realityforgeeu@gmail\.com"/);
  assert.match(article, /href="mailto:mailbox@datenschutz-berlin\.de"/);
});

test('retains analytics choice, withdrawal, minimisation and documented retention', () => {
  const analytics = section(7);
  for (const expected of ['zunächst ausgeschaltet', '„Erlauben“ oder „Nicht erlauben“',
    'bis zu Ihrer erneuten Zustimmung aus', 'gemeinsam für Funktionsstatistiken',
    'unabhängig von Push und Feedback', 'keine ISBNs, Titel, konkreten Suchtexte',
    'keine eigene persönliche Nutzer-ID', 'widerrufen Sie Ihre Einwilligung',
    'Zurücksetzen lokaler Analysedaten', 'später nicht nachträglich',
    'zwei Monate für Ereignisdaten und 14 Monate für Nutzerdaten',
    'Bei erneuter Aktivität kann die 14-monatige Frist neu beginnen']) {
    assert.ok(analytics.includes(expected), expected);
  }
});

test('retains push activation, Android permissions, token handling and feedback disclosures', () => {
  assert.match(section(0), /Nutzungsanalyse und Push-Benachrichtigungen sind anfangs ausgeschaltet/);
  const push = section(8);
  for (const expected of ['auch bei ausgeschaltetem Push', 'aktivieren Sie Push in der App',
    'erforderliche Android-Freigabe', 'eigene Reihen oder Einkaufsliste',
    'Push-Einwilligung zu widerrufen', 'Firebase Cloud Messaging (FCM)',
    'keine eigene Liste persönlicher Push-Token', 'Löschung des Zustellungstokens',
    'nicht zwangsläufig gelöscht', '270 Tage Inaktivität', 'innerhalb von 180 Tagen']) {
    assert.ok(push.includes(expected), expected);
  }
  assert.match(section(9), /ohne persönliche Testfreigabe.*geschützten Testbetrieb gilt bis zu 14 Tage.*90 Tage nach Eingang.*30 Tage nach dem Statuswechsel/);
});

test('retains the source review/update, share-domain and external affiliate descriptions', () => {
  assert.match(section(5), /direkt von Amazon.*auch wenn Sie keinen Kauf-Link öffnen/);
  assert.match(section(10), /Amazon-Partner.*Thalia über Awin.*gemeinsam verantwortlich/);
  assert.match(section(11), /https:\/\/mangatracker\.de\/ und https:\/\/manga\.realityforge\.eu\//);
  assert.match(section(11), /Bewertungsfunktion öffnen Sie Google Play.*Verfügbarkeit einer neuen Version/);
});

test('retains the backup, pseudonymous telemetry, provider and data-subject disclosures', () => {
  assert.match(section(3), /ZIP-basierte Archiv.*verschlüsselt die von Ihnen exportierten Dateien nicht/);
  assert.match(section(6), /Pseudonym \(HMAC\).*Workers Analytics Engine.*drei Monate/);
  assert.match(section(13), /Art\. 45 DSGVO.*Art\. 46 DSGVO/);
  assert.match(section(14), /Art\. 15 DSGVO.*Art\. 16 DSGVO.*Art\. 17 und 18 DSGVO.*Art\. 20 DSGVO.*Art\. 22 DSGVO/);
  assert.match(section(16), /Art\. 77 DSGVO.*Berliner Beauftragte.*Österreich.*Schweiz/);
});

test('visually separates the complete right to object as a named region', () => {
  const region = article.match(/<section class="objection" aria-labelledby="widerspruchsrecht">([\s\S]*?)<\/section>/)?.[1];
  assert.match(region, /<h2 id="widerspruchsrecht">15\. Ihr Widerspruchsrecht nach Art\. 21 DSGVO<\/h2>/);
  assert.equal(text(region), section(15));
  assert.equal(region.match(/<p>/g).length, 4);
  assert.match(html, /\.objection\s*\{[^}]*border-inline-start:[^}]*var\(--accent\)[^}]*background: var\(--accent-wash\)/);
});

test('keeps the responsive viewport and lets long headings and links wrap', () => {
  const css = readFileSync(new URL('../assets/styles.css', import.meta.url), 'utf8');
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  assert.match(html, /\.privacy-page \.legal-intro h1, \.legal-document\s*\{[^}]*overflow-wrap: anywhere/);
  assert.match(css, /\.legal-shell\s*\{[^}]*width: min\(calc\(100%/);
  assert.match(css, /\.legal-document a\s*\{[^}]*overflow-wrap: anywhere/);
});

test('contains no superseded version, editing notes, placeholders or external embeds', () => {
  assert.doesNotMatch(html, /versionCode|1\.0\.4|27\. Oktober 2026|journey_consent|Ende der Datenschutzerklärung/);
  assert.doesNotMatch(html, /\uFFFD|\[\[|\]\]|TODO|FIXME|Codex|FIREBASE_ANALYTICS_AUFBEWAHRUNG|<!--/);
  // Section 9 describes a saved feedback draft.
  assert.doesNotMatch(html.replace('Ein Entwurf wird auf Ihrem Gerät gespeichert', ''), /\bEntwurf\b/);
  assert.doesNotMatch(html, /<(?:script|iframe|img|object|embed|form)\b|\son[a-z]+\s*=|@import|url\(|\sstyle=/i);
  assert.equal(html.match(/<style\b/g).length, 1);
  assert.equal(html.match(/<link\b/g).length, 3);
  assert.match(html, /Empfänger und Übermittlungen außerhalb/);
  assert.match(html, /„Manga Tracker“/);
});
