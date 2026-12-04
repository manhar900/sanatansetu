/**
 * Post-build static HTML prerender script for Vite + React on Vercel.
 * Zero headless browser dependencies — runs in < 1 second during `npm run build`.
 *
 * Usage in package.json:
 *   "build": "vite build && node scripts/prerender.js"
 *
 * Replace the sample `ROUTES` array below with an import of your actual
 * scriptures/categories data file (e.g., `import { scriptures } from '../src/data/scriptures.js'`).
 */

import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = 'https://sanatansetulibrary.com';
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const TEMPLATE_PATH = path.join(DIST_DIR, 'index.html');

// 1. Define (or import) every indexable route with unique SEO metadata & crawlable HTML.
//    NOTE: Only include /hi/ and /or/ routes once their title, description, h1, and body
//    are genuinely translated into Hindi/Odia — otherwise Google marks them as duplicates.
const ROUTES = [
  {
    path: '/',
    lang: 'en',
    title: '108 Naam Jaap Counter & Hindu Scripture Library | Sanatan Setu',
    description:
      'Practice daily 108-bead Naam Jaap with our free digital mala and read verified Hindu scriptures in Sanskrit, Hindi, and English.',
    h1: 'Sanatan Setu Library & 108-Bead Naam Jaap Counter',
    bodyHtml: `
      <p>Explore verified Hindu scriptures across 12 sacred categories—Vedas, Upanishads, Bhagavad Gita, Ramayana, Mahabharata, Puranas, Mantras, and Temple Guides—plus a free 108-bead online Naam Jaap Counter.</p>
      <nav aria-label="Core sections">
        <ul>
          <li><a href="/naam-jaap-counter">108-Bead Naam Jaap Counter (Digital Mala)</a></li>
          <li><a href="/radha-naam-jaap-counter">Radha Naam Jaap Counter (108 Beads)</a></li>
          <li><a href="/ram-naam-jaap-counter">Ram Naam Jaap Counter (108 Beads)</a></li>
          <li><a href="/category/vedas">The Four Vedas</a></li>
          <li><a href="/scripture/sri-suktam-rigveda-lakshmi">Sri Suktam (Rigveda Khilani)</a></li>
          <li><a href="/scripture/mahamrityunjaya-mantra">Mahamrityunjaya Mantra Meaning &amp; Vidhi</a></li>
          <li><a href="/scripture/jagannath-temple-puri">Shri Jagannath Temple, Puri Guide</a></li>
        </ul>
      </nav>
    `,
  },
  {
    path: '/naam-jaap-counter',
    lang: 'en',
    title: '108 Naam Jaap Counter Online — Free Digital Japa Mala',
    description:
      'Chant Radha Naam, Ram Naam, or Om Namah Shivaya with a free 108-bead digital japa mala, 528Hz chime, mala tracker, and Dhyana timer.',
    h1: 'Online 108-Bead Naam Jaap Counter (Digital Japa Mala)',
    bodyHtml: `
      <p>Track your daily 108-bead Japa Mala directly in your browser—no app download required. Choose Radha Naam, Shri Ram, Om Namah Shivaya, Hare Krishna, or Gayatri Mantra with a peaceful 528Hz chime and Dhyana timer.</p>
      <p>Related counters: <a href="/radha-naam-jaap-counter">Radha Naam Jaap Counter</a>, <a href="/ram-naam-jaap-counter">Ram Naam Jaap Counter</a>, <a href="/om-namah-shivaya-counter">Om Namah Shivaya Counter</a>.</p>
    `,
  },
  {
    path: '/radha-naam-jaap-counter',
    lang: 'en',
    title: 'Radha Naam Jaap Counter Online (108 Digital Mala)',
    description:
      'Chant Radha Naam 108 times with our free online Radha Naam Jaap Counter. Includes digital Tulsi mala, 528Hz chime, and daily mala count.',
    h1: 'Radha Naam Jaap Counter Online — 108-Bead Digital Mala',
    bodyHtml: `
      <p>Complete your daily 108 chants of Radha Naam with a calm, distraction-free digital Tulsi mala counter. Automatically tracks completed malas and chanting duration.</p>
      <p>Back to <a href="/naam-jaap-counter">All 108 Naam Jaap Counters</a>.</p>
    `,
  },
  {
    path: '/scripture/sri-suktam-rigveda-lakshmi',
    lang: 'en',
    title: 'Sri Suktam (Rigveda): Sanskrit, Hindi & English Meaning',
    description:
      'Read the complete 16 verses of Sri Suktam from the Rigveda Khilani in Sanskrit, Hindi, and English with pronunciation, benefits, and chanting vidhi.',
    h1: 'Sri Suktam (श्री सूक्तम्): Complete Rigveda Hymn to Goddess Lakshmi',
    bodyHtml: `
      <p>Sri Suktam is a revered Sanskrit devotional hymn from the Rigveda Khilani addressed to Goddess Sri (Lakshmi), invoking spiritual prosperity, auspiciousness, and inner abundance.</p>
      <p>Explore more in <a href="/category/vedas">Vedas</a> or chant daily with our <a href="/naam-jaap-counter">108-Bead Naam Jaap Counter</a>.</p>
    `,
  },
  {
    path: '/category/vedas',
    lang: 'en',
    title: 'The Four Vedas — Rigveda, Yajurveda, Samaveda & Atharvaveda',
    description:
      'Read verified hymns and guides from the Four Vedas—Rigveda, Yajurveda, Samaveda, and Atharvaveda—with Sanskrit text, Hindi & English meanings.',
    h1: 'The Four Vedas: Sacred Hymns, Mantras & Complete Guides',
    bodyHtml: `
      <p>The Vedas are the foundational revealed scriptures (Shruti) of Sanatan Dharma, comprising the Rigveda, Yajurveda, Samaveda, and Atharvaveda. Browse verified hymns and mantras with word-by-word meanings below.</p>
      <ul>
        <li><a href="/scripture/sri-suktam-rigveda-lakshmi">Sri Suktam (Rigveda Khilani)</a></li>
        <li><a href="/scripture/mahamrityunjaya-mantra">Mahamrityunjaya Mantra (Rigveda 7.59.12)</a></li>
      </ul>
    `,
  },
];

function escapeAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildPageHtml(template, route) {
  const cleanPath = route.path === '/' ? '' : route.path.replace(/\/+$/, '');
  const canonicalUrl = `${SITE_URL}${cleanPath || '/'}`;

  const seoHead = [
    `<title>${escapeAttr(route.title)}</title>`,
    `<meta name="description" content="${escapeAttr(route.description)}" />`,
    `<link rel="canonical" href="${escapeAttr(canonicalUrl)}" />`,
    `<meta property="og:type" content="article" />`,
    `<meta property="og:title" content="${escapeAttr(route.title)}" />`,
    `<meta property="og:description" content="${escapeAttr(route.description)}" />`,
    `<meta property="og:url" content="${escapeAttr(canonicalUrl)}" />`,
  ].join('\n    ');

  const seoBody = `<main data-prerendered="true"><h1>${route.h1}</h1>${route.bodyHtml}</main>`;

  let html = template;
  // Set <html lang="...">
  html = html.replace(/<html[^>]*lang="[^"]*"/i, `<html lang="${route.lang || 'en'}"`);
  // Inject per-route head tags
  html = html.replace('<!--SEO_HEAD-->', seoHead);
  // Inject crawlable initial body inside <div id="root">
  html = html.replace('<!--SEO_BODY-->', seoBody);

  return html;
}

function main() {
  if (!fs.existsSync(TEMPLATE_PATH)) {
    console.error('Missing dist/index.html. Run `vite build` before prerendering.');
    process.exit(1);
  }

  const template = fs.readFileSync(TEMPLATE_PATH, 'utf-8');

  if (!template.includes('<!--SEO_HEAD-->') || !template.includes('<!--SEO_BODY-->')) {
    console.error('index.html must contain <!--SEO_HEAD--> and <!--SEO_BODY--> placeholders.');
    process.exit(1);
  }

  for (const route of ROUTES) {
    const html = buildPageHtml(template, route);
    const cleanPath = route.path.replace(/^\/+|\/+$/g, '');
    const outDir = cleanPath ? path.join(DIST_DIR, cleanPath) : DIST_DIR;
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf-8');
  }

  console.log(`Prerendered ${ROUTES.length} static HTML routes into dist/.`);
}

main();
