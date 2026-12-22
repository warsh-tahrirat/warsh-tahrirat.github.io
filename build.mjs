// Builds the PWA: stylesheet with local font files, the app bundle, and reports what is ready.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const pwa = '/downloads/pwa';
const css = fs.readFileSync('/downloads/offline/style.css', 'utf8');
const fontFaces = '';  // الخطوط اتشالت مؤقتًا: الملفات مش في الزيب وبتعمل 404 — القرار عند الأب
fs.writeFileSync(`${pwa}/style.css`, fontFaces + css, 'utf8');

// رقم البيلد في app.ts بيتزامن من sw.js عشان الإعدادات ما تعرضش رقم قديم
{
    const swSrc = fs.readFileSync(`${pwa}/sw.js`, 'utf8');
    const m = swSrc.match(/warsh-tahrirat-v(\d+)/);
    if (m) {
        const tsPath = '/downloads/offline/app.ts';
        const ts = fs.readFileSync(tsPath, 'utf8');
        const synced = ts.replace(/const BUILD = '\d+';/, `const BUILD = '${m[1]}';`);
        if (synced !== ts) {
            fs.writeFileSync(tsPath, synced, 'utf8');
            console.log(`BUILD synced to ${m[1]}`);
        }
    }
}

execFileSync('npx', ['esbuild', '/downloads/offline/app.ts', '--bundle', '--minify', '--charset=utf8',
    '--format=iife', '--target=es2019', `--outfile=${pwa}/app.js`, '--log-level=warning'], { stdio: 'inherit' });

// ── precache.json: قائمة كل بيانات الفرش والأصول للتخزين الكامل من غير نت ──
{
    const list = [];
    const walk = (dir) => {
        for (const entry of fs.readdirSync(`${pwa}/${dir}`, { withFileTypes: true })) {
            const rel = `${dir}/${entry.name}`;
            if (entry.isDirectory()) walk(rel);
            else list.push(rel);
        }
    };
    walk('assets/farsh');
    walk('assets/usul');
    walk('assets/sakh');
    // صور الكلمات وصور الأصول بقت جوه ملفات السور وملف usul_images.json،
    // فمش محتاجين نطلبها كملفات لوحدها (ده اللي كان بيضرب حد الطلبات)
    const inlined = (rel) => rel.startsWith('assets/usul/');
    for (let i = list.length - 1; i >= 0; i -= 1) if (inlined(list[i])) list.splice(i, 1);
    // الترتيب مقصود: ملفات السور الأول، بعدها صور الكلمات، بعدها قارئ pdf، بعدها الأصول والشرح
    const rank = (rel) => {
        if (/^assets\/farsh\/s\d+\.json$/.test(rel)) return 0;
        if (rel.startsWith('assets/farsh/w/')) return 1;
        if (rel.startsWith('assets/pdf.')) return 2;
        if (rel.startsWith('assets/usul/')) return 3;
        return 4;
    };
    list.push('wafi_groups.json', 'wafi_sharh.json', 'wafi_bayt_pages.json', 'assets/shatibiyya.json', 'assets/sharh_keys.json', 'assets/pdf.min.js', 'assets/pdf.worker.min.js');
    list.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
    let bytes = 0;
    let hash = 2166136261;
    for (const rel of list) {
        const size = fs.statSync(`${pwa}/${rel}`).size;
        bytes += size;
        const key = `${rel}:${size}`;
        for (let i = 0; i < key.length; i++) {
            hash ^= key.charCodeAt(i);
            hash = Math.imul(hash, 16777619);
        }
    }
    const version = (hash >>> 0).toString(16);
    // كل الملفات: بيتحمّل بس لما المستخدم يدوس «نزّل كل حاجة للأوفلاين»
    fs.writeFileSync(`${pwa}/precache_full.json`, JSON.stringify({ v: version, files: list.map((rel) => `./${rel}`) }), 'utf8');
    // الأساس اللي لازم يشتغل من غير نت من أول فتحة: ملفات قليلة عشان ما نضربش rate limit
    const core = [
        'index.html', 'app.js', 'style.css', 'manifest.webmanifest',
        'icon-192.png', 'icon-512.png', 'icon-maskable-512.png',
        'wafi_groups.json', 'wafi_sharh.json', 'wafi_bayt_pages.json', 'matn_bayts.json',
        'assets/farsh_index.json', 'assets/farsh_img.json', 'assets/shatibiyya.json', 'assets/sharh_keys.json',
        'assets/usul_images.json',
    ];
    for (let n = 1; n <= 114; n += 1) {
        const rel = `assets/farsh/s${n}.json`;
        if (fs.existsSync(`${pwa}/${rel}`)) core.push(rel);
    }
    const missingCore = core.filter((rel) => !fs.existsSync(`${pwa}/${rel}`));
    if (missingCore.length) throw new Error('ناقص من الأساس: ' + missingCore.join(', '));
    fs.writeFileSync(`${pwa}/precache.json`, JSON.stringify({ v: version, files: core.map((rel) => `./${rel}`) }), 'utf8');
    console.log(`precache: ${core.length} ملف أساس، و${list.length} ملف في precache_full، نسخة ${version}`);
}

const files = fs.readdirSync(pwa, { recursive: true }).filter((f) => fs.statSync(`${pwa}/${f}`).isFile());
let total = 0;
for (const f of files.sort()) {
    const size = fs.statSync(`${pwa}/${f}`).size;
    total += size;
    console.log(String(size).padStart(8), f);
}
console.log('total', total, 'bytes');

// ── فحص دائم: كل مدخل شرح لازم رقم بيته يكون مطبوعًا في صفحة الوافي المكتوبة عنده ──
{
    const idxPath = `${pwa}/wafi_index.json`;
    const tsPath = '../offline/app.ts';
    if (fs.existsSync(idxPath) && fs.existsSync(tsPath)) {
        const idx = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
        const src = fs.readFileSync(tsPath, 'utf8');
        const a = src.indexOf('const SHARH');
        const b = src.indexOf('\n};', a);
        const block = src.slice(a, b);
        const bad = [];
        const unknown = [];
        for (const m of block.matchAll(/^\s{4}"(\d+)": (\{.*\}),?$/gm)) {
            let d;
            try { d = JSON.parse(m[2]); } catch { continue; }
            const n = Number(m[1]);
            const pages = [d.p, d.p2].filter((x) => typeof x === 'number');
            if (!pages.length) continue;
            const known = pages.filter((p) => idx[String(p)]);
            if (!known.length) { unknown.push(n); continue; }
            if (!known.some((p) => idx[String(p)].includes(n))) bad.push([n, pages]);
        }
        if (bad.length) console.error('\n✗ أرقام صفحات شرح لا تطابق صفحات الوافي:', JSON.stringify(bad));
        if (unknown.length) console.log(`  (${unknown.length} مدخل على صفحات غير مفهرسة: ${unknown.slice(0, 12).join(', ')}${unknown.length > 12 ? '…' : ''})`);
        if (bad.length) process.exit(1);
        console.log('  ✓ فحص صفحات الشروح: كلها مطابقة');
    }
}
