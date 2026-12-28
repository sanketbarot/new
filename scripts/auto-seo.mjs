#!/usr/bin/env node
/**
 * AI ToolCor Calculator - Daily Automatic SEO Updater
 * Updates sitemap.xml, robots.txt, JSON-LD freshness, and generates data/seo-report.json.
 * Zero external dependencies.
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const BASE_URL = 'https://calculator.aitoolcor.com';
const TODAY = new Date().toISOString().split('T')[0];

function loadToolsData() {
    const toolsFile = path.join(ROOT, 'js', 'tools-data.js');
    const code = fs.readFileSync(toolsFile, 'utf8');
    const sandbox = { console: { log: () => {} } };
    vm.createContext(sandbox);
    vm.runInContext(code + '\nthis.__ALL_TOOLS = ALL_TOOLS;', sandbox);
    return Array.isArray(sandbox.__ALL_TOOLS) ? sandbox.__ALL_TOOLS : [];
}

function buildSitemap(tools) {
    const categories = [
        ['finance', 'FINANCE TOOLS'],
        ['health', 'HEALTH TOOLS'],
        ['business', 'BUSINESS TOOLS'],
        ['daily-use', 'DAILY USE TOOLS'],
        ['education', 'EDUCATION TOOLS'],
        ['math', 'MATH TOOLS'],
        ['utility', 'UTILITY TOOLS']
    ];

    const lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
        '        xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"',
        '        xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9 http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd">',
        '',
        '    <!-- Homepage -->',
        '    <url>',
        `        <loc>${BASE_URL}/</loc>`,
        `        <lastmod>${TODAY}</lastmod>`,
        '        <changefreq>daily</changefreq>',
        '        <priority>1.0</priority>',
        '    </url>'
    ];

    let urlCount = 1;
    for (const [cat, label] of categories) {
        const catTools = tools.filter(t => t.cat === cat && t.active !== false);
        const existing = catTools.filter(t =>
            fs.existsSync(path.join(ROOT, 'pages', t.cat, `${t.slug}.html`))
        );
        lines.push('', `    <!-- ===== ${label} (${existing.length}) ===== -->`);
        for (const t of existing) {
            const priority = t.popular ? '0.9' : '0.8';
            lines.push(
                `    <url><loc>${BASE_URL}/pages/${t.cat}/${t.slug}.html</loc><lastmod>${TODAY}</lastmod><changefreq>daily</changefreq><priority>${priority}</priority></url>`
            );
            urlCount++;
        }
    }

    lines.push('', '</urlset>');
    fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), lines.join('\n'), 'utf8');
    return urlCount;
}

function updateRobotsTxt() {
    const robotsPath = path.join(ROOT, 'robots.txt');
    if (!fs.existsSync(robotsPath)) return;
    let content = fs.readFileSync(robotsPath, 'utf8');
    content = content.replace(/# Last updated: \d{4}-\d{2}-\d{2}/, `# Last updated: ${TODAY}`);
    fs.writeFileSync(robotsPath, content, 'utf8');
}

function auditAndUpdatePages(tools) {
    const htmlFiles = [path.join(ROOT, 'index.html')];
    for (const t of tools) {
        const p = path.join(ROOT, 'pages', t.cat, `${t.slug}.html`);
        if (fs.existsSync(p)) htmlFiles.push(p);
    }

    let validJsonLd = 0;
    let missingCanonical = 0;
    let missingDescription = 0;

    for (const file of htmlFiles) {
        let html = fs.readFileSync(file, 'utf8');
        let changed = false;

        if (!/<link\s+rel=["']canonical["']/i.test(html)) missingCanonical++;
        if (!/<meta\s+name=["']description["']/i.test(html)) missingDescription++;

        const ldMatch = html.match(/<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
        if (ldMatch) {
            try {
                const parsed = JSON.parse(ldMatch[1]);
                validJsonLd++;
                // Keep homepage WebSite dateModified fresh daily
                if (file.endsWith('index.html') && Array.isArray(parsed['@graph'])) {
                    for (const node of parsed['@graph']) {
                        if (node['@type'] === 'WebSite' || node['@type'] === 'WebApplication') {
                            if (node.dateModified !== TODAY) {
                                node.dateModified = TODAY;
                                changed = true;
                            }
                        }
                    }
                    if (changed) {
                        const updatedLd = JSON.stringify(parsed, null, 4);
                        html = html.replace(ldMatch[1], `\n    ${updatedLd.replace(/\n/g, '\n    ')}\n    `);
                        fs.writeFileSync(file, html, 'utf8');
                    }
                }
            } catch {
                // Invalid JSON-LD counted by not incrementing validJsonLd
            }
        }
    }

    return {
        totalPages: htmlFiles.length,
        validJsonLd,
        missingCanonical,
        missingDescription
    };
}

function main() {
    const tools = loadToolsData();
    const indexedUrls = buildSitemap(tools);
    updateRobotsTxt();
    const audit = auditAndUpdatePages(tools);

    const score = Math.round(
        ((audit.validJsonLd / Math.max(1, audit.totalPages)) * 60) +
        (((audit.totalPages - audit.missingCanonical) / Math.max(1, audit.totalPages)) * 20) +
        (((audit.totalPages - audit.missingDescription) / Math.max(1, audit.totalPages)) * 20)
    );

    const report = {
        lastRun: new Date().toISOString(),
        date: TODAY,
        indexedUrls,
        ...audit,
        score
    };

    const dataDir = path.join(ROOT, 'data');
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(path.join(dataDir, 'seo-report.json'), JSON.stringify(report, null, 2), 'utf8');

    console.log(`✅ Auto-SEO completed for ${TODAY}: ${indexedUrls} URLs indexed, SEO score ${score}/100`);
}

main();
