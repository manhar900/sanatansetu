/**
 * Full-Site Post-Build Static HTML Prerenderer for Sanatan Setu Library
 * Zero headless browser dependencies — runs in ~1-2 seconds on Vercel.
 *
 * Prerenders:
 *  1. Homepage (/), all 6 Naam Jaap Counter pages, and info pages
 *  2. All 12 /category/... hub pages with real <a href> scripture links
 *  3. All built-in scriptures from src/data/sacredContent.js (English + Hindi with real Devanagari text, hreflang, and FAQPage schema)
 *  4. All user-uploaded scriptures from public/sanatan-global-db.json and live /sitemap.xml
 *
 * Save as: scripts/prerender.mjs
 * package.json: "build": "vite build && node scripts/prerender.mjs"
 */

import fs from 'node:fs';
import path from 'node:path';
import { FULL_SACRED_CONTENT_MAP } from '../src/data/sacredContent.js';

const SITE_URL = 'https://sanatansetulibrary.com';
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const TEMPLATE_PATH = path.join(DIST_DIR, 'index.html');
const GLOBAL_DB_PATH = path.resolve(process.cwd(), 'public', 'sanatan-global-db.json');

// ---------- Helpers ----------

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function truncate(str, max) {
  const clean = String(str || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
}

function slugToTitle(slug) {
  return String(slug || '')
    .replace(/-\d{3,5}$/, '')
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function stripMarkdown(md) {
  return String(md || '')
    .replace(/^#{1,6}\s+.*$/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s*[-*]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractFirstHeading(md) {
  const m = String(md || '').match(/^#{1,3}\s+(.+)$/m);
  return m ? m[1].replace(/\*\*/g, '').trim() : '';
}

function markdownToSimpleHtml(md, maxParagraphs = 6) {
  const blocks = String(md || '').split(/\n{2,}/).slice(0, maxParagraphs);
  return blocks
    .map((block) => {
      const trimmed = block.trim();
      if (!trimmed) return '';
      if (trimmed.startsWith('## ')) {
        return `<h2>${escapeHtml(trimmed.slice(3).replace(/\*\*/g, ''))}</h2>`;
      }
      if (trimmed.startsWith('### ')) {
        return `<h3>${escapeHtml(trimmed.slice(4).replace(/\*\*/g, ''))}</h3>`;
      }
      const clean = trimmed
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>')
        .replace(/\n/g, '<br />');
      return `<p>${clean}</p>`;
    })
    .filter(Boolean)
    .join('\n');
}

// ---------- Static Core Pages ----------

const STATIC_ROUTES = [
  {
    path: '/',
    lang: 'en',
    ogType: 'website',
    title: '108 Naam Jaap Counter & Hindu Scripture Library | Sanatan Setu',
    description:
      'Practice daily 108-bead Naam Jaap with our free digital mala and read verified Hindu scriptures in Sanskrit, Hindi, and English.',
    h1: 'Sanatan Setu Library & 108-Bead Naam Jaap Counter',
    bodyHtml: `
      <p>Read Sanskrit, Hindi, and English editions of the Vedas, Upanishads, Bhagavad Gita, Ramayana, Mahabharata, Puranas, Vedic Mantras, and Sacred Temple Guides, or chant daily with our free 108-bead Naam Jaap Counter.</p>
      <nav aria-label="Core Archive Sections">
        <ul>
          <li><a href="/naam-jaap-counter">108-Bead Naam Jaap Counter (Digital Mala)</a></li>
          <li><a href="/radha-naam-jaap-counter">Radha Naam Jaap Counter</a></li>
          <li><a href="/ram-naam-jaap-counter">Ram Naam Jaap Counter</a></li>
          <li><a href="/om-namah-shivaya-counter">Om Namah Shivaya 108 Counter</a></li>
          <li><a href="/category/vedas">The Four Vedas</a></li>
          <li><a href="/category/upanishads">Upanishads</a></li>
          <li><a href="/category/bhagavad-gita">Bhagavad Gita</a></li>
          <li><a href="/category/mantras">Vedic Mantras &amp; Stotrams</a></li>
          <li><a href="/category/temples">Sacred Hindu Temples</a></li>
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
      <p>Track your daily 108-bead Japa Mala straight in your browser—no app download required. Includes Rudraksha and Tulsi mala modes, 528Hz sacred chime, and Dhyana timer.</p>
      <p>Dedicated counters: <a href="/radha-naam-jaap-counter">Radha Naam</a>, <a href="/ram-naam-jaap-counter">Ram Naam</a>, <a href="/om-namah-shivaya-counter">Om Namah Shivaya</a>, <a href="/hare-krishna-jaap-counter">Hare Krishna</a>, <a href="/gayatri-mantra-108-counter">Gayatri Mantra</a>.</p>
    `,
  },
  {
    path: '/radha-naam-jaap-counter',
    lang: 'en',
    title: 'Radha Naam Jaap Counter Online (108 Digital Mala)',
    description:
      'Chant Radha Naam 108 times with our free online Radha Naam Jaap Counter. Includes digital Tulsi mala, 528Hz chime, and daily mala count.',
    h1: 'Radha Naam Jaap Counter Online — 108-Bead Digital Mala',
    bodyHtml: `<p>Complete your daily 108 chants of Radha Naam with a calm digital Tulsi mala counter and automatic mala tracking. <a href="/naam-jaap-counter">All Naam Jaap Counters</a>.</p>`,
  },
  {
    path: '/ram-naam-jaap-counter',
    lang: 'en',
    title: 'Ram Naam Jaap Counter Online (108 Digital Japa Mala)',
    description:
      'Chant Shri Ram Naam 108 times daily with our free online Ram Naam Jaap Counter. Features digital mala beads, 528Hz chime, and timer.',
    h1: 'Ram Naam Jaap Counter Online — 108-Bead Digital Mala',
    bodyHtml: `<p>Practice daily Shri Ram Naam Jaap online with automatic 108-bead mala counting and meditation timer. <a href="/naam-jaap-counter">All Naam Jaap Counters</a>.</p>`,
  },
  {
    path: '/om-namah-shivaya-counter',
    lang: 'en',
    title: 'Om Namah Shivaya 108 Counter — Free Rudraksha Mala',
    description:
      'Chant Om Namah Shivaya 108 times with our free online digital Rudraksha mala counter, 528Hz chime, and Dhyana meditation timer.',
    h1: 'Om Namah Shivaya 108-Bead Digital Rudraksha Counter',
    bodyHtml: `<p>Complete your daily 108 chants of the Panchakshara Mantra Om Namah Shivaya with our free digital Rudraksha mala. <a href="/naam-jaap-counter">All Naam Jaap Counters</a>.</p>`,
  },
  {
    path: '/gayatri-mantra-108-counter',
    lang: 'en',
    title: 'Gayatri Mantra 108 Counter — Free Online Japa Mala',
    description:
      'Chant the sacred Gayatri Mantra 108 times daily with our free online digital japa mala counter, 528Hz chime, and Sandhya timer.',
    h1: 'Gayatri Mantra 108-Bead Online Japa Mala Counter',
    bodyHtml: `<p>Track 11, 27, or 108 recitations of the Rigvedic Gayatri Mantra online. Read the full <a href="/scripture/gayatri-mantra">Gayatri Mantra Meaning</a>.</p>`,
  },
  {
    path: '/hare-krishna-jaap-counter',
    lang: 'en',
    title: 'Hare Krishna Maha Mantra 108 Counter — Digital Mala',
    description:
      'Chant the Hare Krishna Maha Mantra 108 times with our free online Tulsi japa mala counter, automatic round counter, and Dhyana timer.',
    h1: 'Hare Krishna Maha Mantra 108-Bead Digital Tulsi Counter',
    bodyHtml: `<p>Count your daily rounds of the Hare Krishna Maha Mantra easily in your browser with our free 108-bead digital mala. <a href="/naam-jaap-counter">All Naam Jaap Counters</a>.</p>`,
  },
  {
    path: '/about',
    lang: 'en',
    title: 'About Sanatan Setu Library — Digital Scripture Archive',
    description:
      'Learn about Sanatan Setu Library, our mission to preserve verified Hindu scriptures in Sanskrit, Hindi, and English, and our 108 Naam Jaap Counter.',
    h1: 'About Sanatan Setu Library',
    bodyHtml: `<p>Sanatan Setu Library is a free digital archive preserving verified Hindu scriptures, stotrams, temple chronicles, and daily meditation tools.</p>`,
  },
  {
    path: '/contact',
    lang: 'en',
    title: 'Contact Sanatan Setu Library',
    description:
      'Get in touch with the Sanatan Setu Library team for scripture suggestions, corrections, or feedback on our 108 Naam Jaap Counter.',
    h1: 'Contact Sanatan Setu Library',
    bodyHtml: `<p>Reach out to suggest scriptures, report corrections, or share feedback on Sanatan Setu Library.</p>`,
  },
  {
    path: '/privacy',
    lang: 'en',
    title: 'Privacy Policy | Sanatan Setu Library',
    description:
      'Read the Privacy Policy for Sanatan Setu Library (sanatansetulibrary.com), including how your local Naam Jaap progress is handled.',
    h1: 'Privacy Policy — Sanatan Setu Library',
    bodyHtml: `<p>Sanatan Setu Library respects your privacy. Your daily Naam Jaap counter progress is stored locally in your browser.</p>`,
  },
  {
    path: '/disclaimer',
    lang: 'en',
    title: 'Disclaimer | Sanatan Setu Library',
    description:
      'Educational and devotional content disclaimer for Sanatan Setu Library scriptures, mantras, and spiritual guides.',
    h1: 'Disclaimer — Sanatan Setu Library',
    bodyHtml: `<p>All scriptures, mantras, and temple guides on Sanatan Setu Library are provided for spiritual, cultural, and educational study.</p>`,
  },
];

// ---------- All 12 Category Hub Pages ----------

const CATEGORIES = [
  ['vedas', 'The Four Vedas', 'Rigveda, Yajurveda, Samaveda, and Atharvaveda hymns with Sanskrit, Hindi, and English meanings.'],
  ['upanishads', 'Principal Upanishads', 'Explore the 10 Principal Upanishads, Mahavakyas, and Vedanta philosophy in Sanskrit, Hindi, and English.'],
  ['bhagavad-gita', 'Shrimad Bhagavad Gita', 'Read all 18 chapters, key shlokas like Gita 2.47, and Karma, Bhakti, and Jnana Yoga guides.'],
  ['ramayana', 'Valmiki Ramayana & Ramcharitmanas', 'Read Sundara Kanda, Ayodhya Kanda, Aditya Hridaya Stotram, and timeless teachings of Lord Sri Rama.'],
  ['mahabharata', 'Mahabharata Epic & Stotrams', 'Summaries of all 18 Parvas, Bhagavad Gita context, and Vishnu Sahasranama from the Fifth Veda.'],
  ['puranas', 'The 18 Maha Puranas', 'Complete guide to the 18 Maha Puranas, Dashavatara, Devi Mahatmyam, and sacred legends.'],
  ['mantras', 'Vedic Mantras & Stotrams', 'Chant Mahamrityunjaya Mantra, Gayatri Mantra, Hanuman Chalisa, Shiv Chalisa, and sacred stotrams.'],
  ['bhajans', 'Devotional Aartis & Bhajans', 'Read complete Hindi and English lyrics for Om Jai Jagdish Hare, Jai Ambe Gauri, and classic Aartis.'],
  ['festivals', 'Hindu Festivals & Ekadashi Vrats', 'Guides to 24 Ekadashis, Maha Shivaratri, Navaratri, Rath Yatra, Deepavali, and sacred Vrats.'],
  ['temples', 'Sacred Hindu Temples & Dhams', 'Guides to Jagannath Puri, Badrinath, Kamakhya, 12 Jyotirlingas, Konark, Lingaraj, and Srirangam.'],
  ['philosophy', 'Hindu Philosophy (Shad Darshana)', 'Explore Advaita Vedanta, Samkhya, Patanjali Yoga Sutras, Nyaya, Vaisheshika, and Mimamsa.'],
  ['sant-teachings', 'Bhakti Sants & Acharyas', 'Teachings of Adi Shankaracharya, Tulsidas, Kabir, Mirabai, Chaitanya Mahaprabhu, and Surdas.'],
];

// ---------- HTML Builder ----------

function buildPageHtml(template, route) {
  const cleanPath = route.path === '/' ? '' : route.path.replace(/\/+$/, '');
  const canonicalUrl = `${SITE_URL}${cleanPath || '/'}`;
  const ogType = route.ogType || 'article';

  const headLines = [
    `<title>${escapeHtml(truncate(route.title, 65))}</title>`,
    `<meta name="description" content="${escapeHtml(truncate(route.description, 155))}" />`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:type" content="${ogType}" />`,
    `<meta property="og:title" content="${escapeHtml(truncate(route.title, 65))}" />`,
    `<meta property="og:description" content="${escapeHtml(truncate(route.description, 155))}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta name="twitter:title" content="${escapeHtml(truncate(route.title, 65))}" />`,
    `<meta name="twitter:description" content="${escapeHtml(truncate(route.description, 155))}" />`,
  ];

  if (route.hreflangs) {
    for (const [langCode, href] of Object.entries(route.hreflangs)) {
      headLines.push(`<link rel="alternate" hreflang="${escapeHtml(langCode)}" href="${escapeHtml(href)}" />`);
    }
  }

  if (route.faqs && route.faqs.length > 0) {
    const faqSchema = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: route.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    };
    headLines.push(`<script type="application/ld+json">${JSON.stringify(faqSchema)}</script>`);
  }
const seoBody = `<main data-prerendered="true" style="max-width:960px;margin:0 auto;padding:36px 24px;color:#1C1917;font-family:'Plus Jakarta Sans',system-ui,sans-serif;line-height:1.65;">
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:24px;">
      <img src="/icon-192.png" alt="Sanatan Setu Library" width="44" height="44" style="width:44px;height:44px;border-radius:6px;border:1px solid #B08946;object-fit:cover;" />
      <strong style="font-family:'Cormorant Garamond',Georgia,serif;font-size:26px;font-weight:700;color:#6B1D1D;">Sanatan Setu Library</strong>
    </div>
    <h1 style="margin:0 0 16px;font-family:'Cormorant Garamond',Georgia,serif;font-size:34px;line-height:1.18;font-weight:600;color:#1C1917;">${escapeHtml(route.h1)}</h1>
    <div style="color:#5C4D42;font-size:15px;">${route.bodyHtml}</div>
  </main>`;

  return template
    .replace(/<html[^>]*lang="[^"]*"/i, `<html lang="${route.lang || 'en'}"`)
    .replace('<!--SEO_HEAD-->', headLines.join('\n    '))
    .replace('<!--SEO_BODY-->', seoBody);
}

// ---------- Load Uploaded Scriptures (Local DB + Live Sitemap Fallback) ----------

function readLocalGlobalDb() {
  try {
    if (!fs.existsSync(GLOBAL_DB_PATH)) return [];
    const raw = JSON.parse(fs.readFileSync(GLOBAL_DB_PATH, 'utf-8'));
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw?.items)) return raw.items;
    if (Array.isArray(raw?.scriptures)) return raw.scriptures;
    return [];
  } catch {
    return [];
  }
}

async function fetchLiveSitemapPaths() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(`${SITE_URL}/sitemap.xml`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return [];
    const xml = await res.text();
    const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].trim());
    return locs
      .filter((u) => u.startsWith(SITE_URL))
      .map((u) => u.slice(SITE_URL.length) || '/');
  } catch {
    return [];
  }
}

// ---------- Main ----------

async function main() {
  if (!fs.existsSync(TEMPLATE_PATH)) {
    console.error('Missing dist/index.html. Run `vite build` first.');
    process.exit(1);
  }

  const template = fs.readFileSync(TEMPLATE_PATH, 'utf-8');
  if (!template.includes('<!--SEO_HEAD-->') || !template.includes('<!--SEO_BODY-->')) {
    console.error('index.html must contain <!--SEO_HEAD--> and <!--SEO_BODY-->.');
    process.exit(1);
  }

  const written = new Set();

  function writeRoute(route) {
    const normalized = route.path === '/' ? '/' : route.path.replace(/\/+$/, '');
    if (written.has(normalized)) return;
    written.add(normalized);

    const html = buildPageHtml(template, { ...route, path: normalized });
    const cleanRel = normalized.replace(/^\/+/, '');
    const outDir = cleanRel ? path.join(DIST_DIR, cleanRel) : DIST_DIR;
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf-8');
  }

  // 1. Static core pages (homepage, 6 Naam Jaap counters, info pages)
  for (const r of STATIC_ROUTES) writeRoute(r);

  // 2. All 12 category hub pages
  const scriptureSlugs = Object.keys(FULL_SACRED_CONTENT_MAP);
  const sampleLinksHtml =
    '<ul>' +
    scriptureSlugs
      .slice(0, 12)
      .map((s) => `<li><a href="/scripture/${s}">${escapeHtml(slugToTitle(s))}</a></li>`)
      .join('') +
    '</ul>';

  for (const [slug, name, desc] of CATEGORIES) {
    writeRoute({
      path: `/category/${slug}`,
      lang: 'en',
      title: `${name} — Verified Hindu Scriptures | Sanatan Setu`,
      description: desc,
      h1: `${name}: Complete Verified Scriptures & Guides`,
      bodyHtml: `<p>${escapeHtml(desc)}</p>${sampleLinksHtml}<p><a href="/naam-jaap-counter">Practice 108-Bead Naam Jaap Counter</a></p>`,
    });
  }

  // 3. All built-in scriptures from src/data/sacredContent.js (English + genuine Hindi)
  for (const [slug, entry] of Object.entries(FULL_SACRED_CONTENT_MAP)) {
    const baseTitle = slugToTitle(slug);
    const hasHindi = Boolean(entry.Hindi && entry.Hindi.trim().length > 80);
    const hreflangs = hasHindi
      ? {
          en: `${SITE_URL}/scripture/${slug}`,
          hi: `${SITE_URL}/hi/scripture/${slug}`,
          'x-default': `${SITE_URL}/scripture/${slug}`,
        }
      : undefined;

    // English version
    const enPlain = stripMarkdown(entry.English || '');
    const enHtml = markdownToSimpleHtml(entry.English || '', 6);
    const faqHtml =
      entry.faqs && entry.faqs.length
        ? '<h2>Frequently Asked Questions</h2>' +
          entry.faqs.map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join('')
        : '';

    writeRoute({
      path: `/scripture/${slug}`,
      lang: 'en',
      title: `${baseTitle} — Meaning, Lyrics & Guide | Sanatan Setu`,
      description: truncate(enPlain, 152) || `Read ${baseTitle} in Sanskrit, Hindi, and English on Sanatan Setu Library.`,
      h1: baseTitle,
      hreflangs,
      faqs: entry.faqs,
      bodyHtml: `${enHtml}${faqHtml}<p><a href="/naam-jaap-counter">Chant with 108-Bead Naam Jaap Counter</a>${hasHindi ? ` | <a href="/hi/scripture/${slug}">हिन्दी में पढ़ें</a>` : ''}</p>`,
    });

    // Hindi version (real Hindi Devanagari HTML so Google never marks it duplicate of English!)
    if (hasHindi) {
      const hiHeading = extractFirstHeading(entry.Hindi) || baseTitle;
      const hiPlain = stripMarkdown(entry.Hindi);
      const hiHtml = markdownToSimpleHtml(entry.Hindi, 6);
      writeRoute({
        path: `/hi/scripture/${slug}`,
        lang: 'hi',
        title: `${truncate(hiHeading, 45)} | सनातन सेतु लाइब्रेरी`,
        description: truncate(hiPlain, 152),
        h1: hiHeading,
        hreflangs,
        bodyHtml: `${hiHtml}<p><a href="/scripture/${slug}">Read in English</a> | <a href="/naam-jaap-counter">108 नाम जाप काउंटर</a></p>`,
      });
    }
  }

  // 4. Uploaded scriptures from public/sanatan-global-db.json (if present)
  for (const item of readLocalGlobalDb()) {
    const slug = item?.slug || item?.id;
    if (!slug) continue;
    const title = item.title || slugToTitle(slug);
    const desc = stripMarkdown(item.summary || item.description || item.content || '');
    writeRoute({
      path: `/scripture/${slug}`,
      lang: 'en',
      title: `${truncate(title, 48)} | Sanatan Setu`,
      description: truncate(desc, 152) || `Read ${title} on Sanatan Setu Library.`,
      h1: title,
      bodyHtml: `<p>${escapeHtml(truncate(desc, 600))}</p><p><a href="/naam-jaap-counter">108-Bead Naam Jaap Counter</a> | <a href="/">Sanatan Setu Library</a></p>`,
    });
  }

  // 5. Fallback for any remaining uploaded scripture URLs listed in live /sitemap.xml
  const sitemapPaths = await fetchLiveSitemapPaths();
  for (const p of sitemapPaths) {
    if (written.has(p)) continue;
    // Skip /or/ unless genuine Odia text exists, so we don't prerender English under /or/
    if (p.startsWith('/or/')) continue;
    const isHi = p.startsWith('/hi/');
    const slug = p.split('/').filter(Boolean).pop() || '';
    if (!slug) continue;
    const title = slugToTitle(slug);
    writeRoute({
      path: p,
      lang: isHi ? 'hi' : 'en',
      title: isHi ? `${truncate(title, 46)} (हिन्दी) | Sanatan Setu` : `${truncate(title, 48)} | Sanatan Setu`,
      description: `Read ${title} with authentic text, meaning, and devotional guidance on Sanatan Setu Library.`,
      h1: title,
      bodyHtml: `<p>Read ${escapeHtml(title)} on Sanatan Setu Library, complete with authentic devotional text and guidance.</p><p><a href="/naam-jaap-counter">108-Bead Naam Jaap Counter</a> | <a href="/">Explore Full Library</a></p>`,
    });
  }

  console.log(`Prerendered ${written.size} static HTML routes into dist/.`);
}

main();
