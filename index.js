// بلومي الأصلية على نيكونيان — طبقة توافق فقط.
// كود بلومي وواجهتها وتصميمها من Pluniala كما هي (entry.js وui/*)،
// وهذه الطبقة تنفّذ واجهات Tavo التي تستعملها فوق واجهات نيكونيان.
// الإذن الكتابي من Pluniala بتاريخ 2026-12-29 بشروطها في LICENSE.
// النسخة المصدر: 0.13.7 — قناتها: https://t.me/pluni_tavo

const BASE = new URL('.', import.meta.url).href;
const VER = '0.13.7-ar11'; // بصمة نسخة بكل أصل: تحديث فوق قديم لا يأخذ ملفات مكاشة
const ctx = () => globalThis.SillyTavern.getContext();
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

// ---------- الاتصال المباشر بلا حجب CORS ----------
// بلومي الأصلية تطلب مزودها الخاص من الصفحة مباشرة (fetch إلى
// ‎/chat/completions و/models)، ومزودون مثل دولفين لا يسمحون بطلبات
// الصفحات فيحجبها المتصفح قبل أن تصل. خادم نيكونيان نفسه عنده مصدر
// «مخصص» يمرّر الطلب خادمياً، فنحوّل طلبي بلومي إليه بعنوانها ومفتاحها
// ونموذجها كما كتبها المستخدم: المفتاح يمر بترويسة الطلب فقط ولا تحفظه
// هذه الطبقة، والبث يعود كما هو، وحقول إطفاء التفكير تمر بجسم الطلب،
// وإشارة القطع نفسها تصل فزر الإيقاف ومهلة الخمول يعملان كما بالأصل.
// إن غاب مسار الخادم (404/405) أو تعذر الوصول إليه سقطنا للطلب المباشر
// الأصلي، فلا أسوأ من قبل. الاعتراض مقصور على طلبي بلومي: مسار ينتهي
// بـ/chat/completions أو /models من أصل مختلف، ونداء من ملفات بلومي.
const nativeFetch = globalThis.fetch ? globalThis.fetch.bind(globalThis) : null;
let csrfTokenCache = '';
async function backendHeaders() {
    try {
        const h = ctx().getRequestHeaders?.();
        if (h && typeof h === 'object') return { ...h };
    } catch (e) { /* noop */ }
    if (!csrfTokenCache) {
        try {
            const r = await nativeFetch('/csrf-token');
            const j = await r.json().catch(() => ({}));
            csrfTokenCache = j.token || '';
        } catch (e) { /* noop */ }
    }
    return csrfTokenCache ? { 'X-CSRF-Token': csrfTokenCache } : {};
}
function headerEntries(headers) {
    const out = [];
    if (!headers) return out;
    try {
        if (typeof headers.forEach === 'function' && typeof headers.get === 'function') {
            headers.forEach((v, k) => out.push([k, v]));
        } else if (Array.isArray(headers)) {
            for (const pair of headers) if (pair) out.push([pair[0], pair[1]]);
        } else {
            for (const [k, v] of Object.entries(headers)) out.push([k, v]);
        }
    } catch (e) { /* noop */ }
    return out;
}
function includeHeadersYaml(headers) {
    // ترويسات بلومي كما هي عدا ما يضعه الخادم بنفسه؛ القيم مقتبسة JSON
    // وهو اقتباس YAML صالح، فلا تكسرها رموز بالمفتاح.
    const skip = new Set(['content-type', 'accept', 'host', 'content-length', 'origin', 'referer']);
    return headerEntries(headers)
        .filter(([k]) => k && !skip.has(String(k).toLowerCase()))
        .map(([k, v]) => `${k}: ${JSON.stringify(String(v))}`)
        .join('\n');
}
async function backendPost(path, payload, signal) {
    const send = async () => nativeFetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await backendHeaders()) },
        body: JSON.stringify(payload),
        signal,
    });
    let res = await send();
    if (res.status === 403 && csrfTokenCache) {
        // رمز CSRF قديم: جدّده مرة واحدة ثم أعد الطلب نفسه.
        csrfTokenCache = '';
        res = await send();
    }
    return res;
}
async function routeUnavailable(res) {
    if (res.status === 404 || res.status === 405) return true;
    if (res.status === 403) {
        const text = await res.clone().text().catch(() => '');
        return /csrf/i.test(text); // رفض الخادم نفسه لا خطأ المزود
    }
    return false;
}
async function routeDirectFetch(input, init) {
    const url = new URL(String(input), globalThis.location.href);
    const isChat = /\/chat\/completions\/?$/i.test(url.pathname);
    const isModels = /\/models\/?$/i.test(url.pathname);
    const method = String(init.method || 'GET').toUpperCase();
    const base = url.href.replace(/\/(chat\/completions|models)\/?$/i, '');
    const includeHeaders = includeHeadersYaml(init.headers);
    if (isChat && method === 'POST') {
        let body = {};
        try { body = JSON.parse(String(init.body || '{}')); } catch (e) { return null; }
        const { model, messages, max_tokens, stream, temperature, ...extra } = body;
        const payload = {
            chat_completion_source: 'custom',
            custom_url: base,
            custom_include_headers: includeHeaders,
            // JSON صالح كـYAML، فيمرّر thinking/reasoning/stream_options كما هي.
            custom_include_body: Object.keys(extra).length ? JSON.stringify(extra) : '',
            custom_exclude_body: '',
            model,
            messages,
            max_tokens,
            stream: !!stream,
            temperature,
        };
        const res = await backendPost('/api/backends/chat-completions/generate', payload, init.signal);
        if (await routeUnavailable(res)) return null; // لا مسار خادم: مباشر كما بالأصل
        return res; // البث والخطأ يعودان لبلومي كما هما، ومنطق إعادتها يعمل
    }
    if (isModels && method === 'GET') {
        const res = await backendPost('/api/backends/chat-completions/status', {
            chat_completion_source: 'custom',
            custom_url: base,
            custom_include_headers: includeHeaders,
        }, init.signal);
        if (!res.ok) return null;
        const j = await res.clone().json().catch(() => null);
        if (!j || !Array.isArray(j.data)) return null;
        return new Response(JSON.stringify(j), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        });
    }
    return null;
}
if (nativeFetch && !globalThis.__plumiDirectRouteInstalled) {
    globalThis.__plumiDirectRouteInstalled = true;
    globalThis.fetch = async function plumiRoutedFetch(input, init = {}) {
        try {
            const raw = typeof input === 'string' || input instanceof URL ? String(input) : null;
            if (raw && /^https?:\/\//i.test(raw)) {
                const url = new URL(raw);
                const sameOrigin = url.origin === globalThis.location.origin;
                const plumiPath = /\/(chat\/completions|models)\/?$/i.test(url.pathname);
                // نداء من إضافة أخرى معروف بمساره لا يُمس؛ وإن تعذر معرفة
                // المنادي من المكدس فالمسار الضيق وحده يكفي.
                const stack = String(new Error().stack || '');
                const otherExtension = stack.includes('extensions/third-party/') && !stack.includes('plumi');
                if (!sameOrigin && plumiPath && !otherExtension) {
                    const routed = await routeDirectFetch(raw, init).catch((e) => {
                        if (init.signal && init.signal.aborted) throw e; // قطع المستخدم أو الخمول لا يُعاد
                        return null; // تعذر الخادم: سقوط للمباشر الأصلي
                    });
                    if (routed) return routed;
                }
            }
        } catch (e) {
            if (init.signal && init.signal.aborted) throw e;
            // أي عطل بالتمرير لا يكسر الطلب الأصلي.
        }
        return nativeFetch(input, init);
    };
}

// نيكونيان يكشف المحادثة الحالية بـ characterId/groupId وchatId اسم ملف المحادثة
// (characters[this_chid]?.chat)؛ عند الإقلاع على الشاشة الرئيسية لا محادثة بعد.
function chatOpenNow() {
    try {
        const c = ctx();
        if (c.groupId) return true;
        if (c.characterId !== null && c.characterId !== undefined && c.characterId !== ''
            && (c.characters || [])[c.characterId]) return true;
        return !!c.chatId;
    } catch (e) { return false; }
}
function translatePlumiError(text) {
    return String(text || '')
        .replace('Плуми · хранительница мира не запустилась:', 'بلومي — حارسة العالم لم تُقلع:')
        .replace('чат не открыт — Плуми не к чему привязаться', 'لا محادثة مفتوحة — افتح محادثة أولاً ثم اضغط بلومي')
        .replace('объект tavo недоступен во фрагменте панели', 'واجهة التوافق غير متاحة بعد');
}

// ---------- التخزين: متغيرات المحادثة والعامة ----------
function chatVars() {
    const c = ctx();
    if (!c.chatMetadata.plumi_original_vars || typeof c.chatMetadata.plumi_original_vars !== 'object') {
        c.chatMetadata.plumi_original_vars = {};
    }
    return c.chatMetadata.plumi_original_vars;
}
function globalVars() {
    const c = ctx();
    if (!c.extensionSettings.plumi_original_global || typeof c.extensionSettings.plumi_original_global !== 'object') {
        c.extensionSettings.plumi_original_global = {};
    }
    return c.extensionSettings.plumi_original_global;
}
function persistChat() { try { (ctx().saveMetadataDebounced || ctx().saveMetadata)?.call(ctx()); } catch (e) { /* noop */ } }
function persistGlobal() { try { ctx().saveSettingsDebounced(); } catch (e) { /* noop */ } }
function varStore(scope) { return scope === 'global' ? globalVars() : chatVars(); }
function varPersist(scope) { if (scope === 'global') persistGlobal(); else persistChat(); }

// بذرة اللغة: واجهة عربية (القاموس العربي) وسجلات بالعربية، ما لم يغيّرها المستخدم.
(function seedLang() {
    try {
        const g = globalVars();
        if (!g.pblk_settings) {
            // البحث بالمعنى مطفي افتراضياً، ويُفعَّل من إعدادات بلومي نفسها.
            g.pblk_settings = { lang: 'Arabic', langSet: true, uiLang: 'en', semOn: false, loreSem: false, trackerLore: 'keys' };
            persistGlobal();
        }
    } catch (e) { /* noop */ }
})();

// ---------- الملفات: داخل بيانات المحادثة ----------
function fileStore() {
    const v = chatVars();
    if (!v.__plumi_files || typeof v.__plumi_files !== 'object') v.__plumi_files = {};
    return v.__plumi_files;
}
function fileNameOf(name) { return String(name || '').split('/').pop(); }
const fileApi = {
    async save(name, data, opts = {}) {
        const store = fileStore();
        store[fileNameOf(name)] = String(data ?? '');
        persistChat();
        return 'files/chat/' + fileNameOf(name);
    },
    async load(name, opts = {}) {
        const store = fileStore();
        const v = store[fileNameOf(name)];
        if (v === undefined) throw new Error('file not found: ' + name);
        return v;
    },
    async delete(name) {
        const store = fileStore();
        delete store[fileNameOf(name)];
        persistChat();
        return true;
    },
    async list(opts = {}) {
        const names = Object.keys(fileStore());
        const limit = Number(opts.limit) || 200;
        const start = opts.cursor ? Number(opts.cursor) || 0 : 0;
        const items = names.slice(start, start + limit).map((n) => ({ name: n, path: 'files/chat/' + n }));
        const next = start + limit < names.length ? String(start + limit) : null;
        return { items, nextCursor: next };
    },
    url(name) {
        const v = fileStore()[fileNameOf(name)];
        return typeof v === 'string' && v.startsWith('data:') ? v : '';
    },
    async export(name, text) {
        const blob = new Blob([String(text ?? '')], { type: 'application/octet-stream' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = fileNameOf(name) || 'plumi-export.txt';
        document.body.append(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
        return true;
    },
    async import() {
        return new Promise((resolve) => {
            const input = document.createElement('input');
            input.type = 'file';
            input.onchange = async () => {
                const f = input.files && input.files[0];
                if (!f) return resolve(null);
                resolve({ name: f.name, text: await f.text() });
            };
            input.oncancel = () => resolve(null);
            input.click();
        });
    },
};

// ---------- البحث بالمعنى: متجهات معجمية محلية ----------
// نيكونيان لا يعرض واجهة تضمين عامة للإضافات، فالبحث بالمعنى يعمل محلياً
// بمتجهات كلمات مخزنة بإعدادات الإضافة؛ الميزة موجودة بلا استدعاء خارجي.
function embedText(text) {
    const words = String(text || '').toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || [];
    const vec = new Map();
    for (const w of words) vec.set(w, (vec.get(w) || 0) + 1);
    let norm = 0;
    for (const v of vec.values()) norm += v * v;
    norm = Math.sqrt(norm) || 1;
    for (const [k, v] of vec) vec.set(k, v / norm);
    return vec;
}
function cosine(a, b) {
    let s = 0;
    const [small, big] = a.size < b.size ? [a, b] : [b, a];
    for (const [k, v] of small) if (big.has(k)) s += v * big.get(k);
    return s;
}
function vectorStore() {
    const g = globalVars();
    if (!g.__plumi_vectors || typeof g.__plumi_vectors !== 'object') g.__plumi_vectors = {};
    return g.__plumi_vectors;
}
function collectionApi(name) {
    const store = vectorStore();
    if (!store[name] || typeof store[name] !== 'object') store[name] = {};
    const coll = store[name];
    return {
        async list(opts = {}) {
            const ids = Object.keys(coll);
            const limit = Number(opts.limit) || 100;
            const start = opts.cursor ? Number(opts.cursor) || 0 : 0;
            const items = ids.slice(start, start + limit).map((id) => ({ id }));
            const next = start + limit < ids.length ? String(start + limit) : null;
            return { items, nextCursor: next };
        },
        async upsertText(items) {
            for (const it of items || []) {
                coll[String(it.id)] = { text: String(it.text || ''), data: clone(it.data || {}) };
            }
            persistGlobal();
            return { ok: true };
        },
        async remove(ids) {
            for (const id of ids || []) delete coll[String(id)];
            persistGlobal();
            return { ok: true };
        },
        async drop() {
            delete store[name];
            persistGlobal();
            return { ok: true };
        },
        async searchText(query, opts = {}) {
            const q = embedText(query);
            const limit = Number(opts.limit) || 100;
            return Object.entries(coll)
                .map(([id, v]) => ({ id, distance: 1 - cosine(q, embedText(v.text)) }))
                .sort((a, b) => a.distance - b.distance)
                .slice(0, limit);
        },
    };
}

// ---------- الشخصيات والشخصية وكتب العالم ----------
function currentCharacters() {
    const c = ctx();
    if (c.groupId) {
        const group = (c.groups || []).find((g) => String(g.id) === String(c.groupId));
        const members = (group && group.members) || [];
        return members.map((avatar) => {
            const ch = (c.characters || []).find((x) => x.avatar === avatar);
            return { id: avatar, name: (ch && ch.name) || avatar };
        });
    }
    const ch = (c.characters || [])[c.characterId];
    return ch ? [{ id: ch.avatar || String(c.characterId), name: ch.name || c.name2 || '' }] : [];
}
function cardOf(id) {
    const c = ctx();
    const ch = (c.characters || []).find((x) => x.avatar === id) || (c.characters || [])[c.characterId];
    if (!ch) return null;
    const data = ch.data || {};
    return {
        id: ch.avatar || String(id),
        name: ch.name || data.name || '',
        description: data.description || ch.description || '',
        personality: data.personality || ch.personality || '',
        scenario: data.scenario || ch.scenario || '',
        first_mes: data.first_mes || ch.first_mes || '',
        mes_example: data.mes_example || ch.mes_example || '',
        character_book: data.character_book || null,
        data,
    };
}
function chatLorebooks() {
    const c = ctx();
    const out = [];
    const wi = c.chatMetadata && c.chatMetadata.world_info;
    if (wi) out.push({ id: wi, name: wi });
    const aux = c.chatMetadata && c.chatMetadata.aux_worlds;
    if (Array.isArray(aux)) for (const n of aux) if (n && n !== wi) out.push({ id: n, name: n });
    return out;
}
async function lorebookOf(name) {
    const c = ctx();
    if (!name || typeof c.loadWorldInfo !== 'function') return null;
    try {
        const book = await c.loadWorldInfo(name);
        if (!book) return null;
        const entries = Object.values(book.entries || {}).map((e) => ({
            name: e.comment || '',
            comment: e.comment || '',
            content: e.content || '',
            keys: e.key || [],
            key: e.key || [],
            enabled: !e.disable,
            disable: !!e.disable,
            constant: !!e.constant,
        }));
        return { id: name, name, entries };
    } catch (e) { return null; }
}

// ---------- التوليد عبر ملف اتصال نيكونيان ----------
// كما بالأصلية على تافو: طلب واحد برسالة مستخدم واحدة وحد الرد الذي
// تطلبه بلومي نفسها، لكن هنا بالبث وإطفاء التفكير صراحة، لأن ملف
// نيكونيان قد يحمل تفكيراً مشتغلاً يبطئ القراءة، والانتظار بلا بث
// يجعل التعليق يبدو أطول. المهلة على الخمول لا على الرد كله: 45 ثانية
// لأول جزء و30 بين الأجزاء، وعند تعليق قبل أي جزء إعادة واحدة.
const GEN_FIRST_MS = Number(globalThis.__PLUMI_GEN_FIRST_MS) || 45000;
const GEN_IDLE_MS = Number(globalThis.__PLUMI_GEN_IDLE_MS) || 30000;
let plumiStopAt = 0;
document.addEventListener('click', (e) => {
    if (e.target?.closest?.('.pblk-work-stop')) plumiStopAt = Date.now();
}, true);
function chunkText(chunk) {
    if (typeof chunk === 'string') return chunk;
    return chunk?.choices?.[0]?.delta?.content
        || chunk?.choices?.[0]?.message?.content
        || chunk?.content || chunk?.text || '';
}
async function readStream(result, startedAt, ctl) {
    let text = '';
    let lastAt = Date.now();
    const iter = result[Symbol.asyncIterator]();
    while (true) {
        if (plumiStopAt >= startedAt) {
            try { ctl?.abort(); } catch (e) { /* noop */ }
            throw new Error('أُوقف طلب بلومي بزر الإيقاف');
        }
        const budget = text ? GEN_IDLE_MS : GEN_FIRST_MS;
        let timer;
        const next = await Promise.race([
            iter.next(),
            new Promise((_, reject) => {
                timer = setTimeout(() => {
                    // قطع الطلب نفسه لا الانتظار فقط، حتى لا تتراكم طلبات
                    // موقفة عند المزود تبطئ المحاولة التالية.
                    try { ctl?.abort(); } catch (e) { /* noop */ }
                    reject(new Error('__plumi_timeout__'));
                }, budget);
            }),
        ]).finally(() => clearTimeout(timer));
        if (next.done) break;
        const piece = chunkText(next.value);
        if (piece) { text += piece; lastAt = Date.now(); }
        else if (Date.now() - lastAt > budget) throw new Error('__plumi_timeout__');
    }
    return text;
}
let sendService = null;
async function generateViaProfile(prompt, maxTokens) {
    const c = ctx();
    const cm = c.extensionSettings?.connectionManager || {};
    const profiles = cm.profiles || [];
    if (!profiles.length) throw new Error('لا ملف اتصال في نيكونيان لطلب بلومي — أنشئ ملف اتصال أولاً');
    if (!sendService) {
        sendService = c.ConnectionManagerRequestService
            || (await import('../../shared.js')).ConnectionManagerRequestService;
    }
    const score = (p) => {
        const s = `${p.name || ''} ${p.model || ''} ${p['api-url'] || ''}`;
        if (/dolphin|dphn|deepseek/i.test(s)) return 0;
        if (cm.selectedProfile && p.id === cm.selectedProfile) return 1;
        return 2;
    };
    const ordered = [...profiles].sort((a, b) => score(a) - score(b));
    const AR_STYLE = '\n\n[تعليمة أخيرة ملزمة: اكتب كل مخرجاتك بعربية طبيعية احترافية مفهومة، لا ترجمة حرفية ركيكة. صِغ المعنى كما يقوله عربي فصيح، بجمل قصيرة واضحة، وتجنب التراكيب المنقولة عن الإنجليزية أو الروسية. أسماء الأعلام كما هي، والوسوم الإنجليزية بين قوسين كما هي.]';
    const messages = [{ role: 'user', content: String(prompt || '') + AR_STYLE }];
    const startedAt = Date.now();
    let lastErr = null;
    let timedOut = false;
    for (const profile of ordered) {
        // محاولتان عند التعليق قبل أي جزء؛ الخطأ الصريح ينتقل للملف التالي.
        // إن رفض المزود حقول إطفاء التفكير أعدنا بلا بها مرة، كما بالأصلية.
        let noThink = true;
        for (let attempt = 0; attempt < 2; attempt++) {
            if (plumiStopAt >= startedAt) throw new Error('أُوقف طلب بلومي بزر الإيقاف');
            try {
                const override = noThink
                    ? { thinking: { type: 'disabled' }, reasoning_effort: 'none' }
                    : undefined;
                const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
                const result = await sendService.sendRequest(profile.id, messages, maxTokens || 6000, {
                    stream: true, extractData: true, includePreset: false, includeInstruct: false,
                    signal: ctl ? ctl.signal : undefined,
                }, override);
                const text = result && typeof result[Symbol.asyncIterator] === 'function'
                    ? await readStream(result, startedAt, ctl)
                    : (typeof result === 'string' ? result
                        : (result?.content || result?.text || result?.choices?.[0]?.message?.content || ''));
                if (text) return text;
                lastErr = new Error(`ملف «${profile.name || profile.id}» رجع فارغاً`);
                break;
            } catch (e) {
                const msg = (e && e.message) || String(e);
                if (msg === '__plumi_timeout__') {
                    timedOut = true;
                    lastErr = new Error(`ملف «${profile.name || profile.id}» علّق بلا رد`);
                    if (attempt === 0 && plumiStopAt < startedAt) {
                        try { globalThis.toastr?.warning('بلومي: علّق الاتصال بلا رد، أعيد المحاولة مرة واحدة'); } catch (err) { /* noop */ }
                        continue;
                    }
                    break;
                }
                if (noThink && /thinking|reasoning|unknown|unrecognized|unsupported|extra/i.test(msg)) {
                    noThink = false;
                    attempt--; // إعادة بلا حقول التفكير لا تُحسب محاولة تعليق
                    continue;
                }
                lastErr = new Error(`ملف «${profile.name || profile.id}»: ${msg}`);
                break;
            }
        }
    }
    if (plumiStopAt >= startedAt) throw new Error('أُوقف طلب بلومي بزر الإيقاف');
    throw new Error(timedOut
        ? 'بلومي: الاتصال يعلّق بلا رد حتى بعد إعادة المحاولة — جرّب بعد قليل أو بدّل ملف الاتصال. آخر خطأ: ' + ((lastErr && lastErr.message) || 'غير معروف')
        : 'فشل اتصال بلومي بكل ملفات نيكونيان — آخر خطأ: ' + ((lastErr && lastErr.message) || 'غير معروف'));
}

// ---------- واجهة Tavo ----------
const pluginHandlers = { on: {}, sidebar: {}, input: {}, last: {} };
const tavo = {
    plugin: {
        i18n: { locale: 'ar', requestedLocale: 'ar' },
        on(kind, fn) { (pluginHandlers.on[kind] ||= []).push(fn); },
        onSidebarAction(id, fn) { pluginHandlers.sidebar[id] = fn; },
        onInputAction(id, fn) { pluginHandlers.input[id] = fn; },
        onLastMessageAction(id, fn) { pluginHandlers.last[id] = fn; },
    },
    variable: {
        async get(name, scope) { return clone(varStore(scope)[name]); },
        async set(name, value, scope) {
            varStore(scope)[name] = clone(value); varPersist(scope); return true;
        },
        async unset(name, scope) { delete varStore(scope)[name]; varPersist(scope); return true; },
        async list(scope) { return clone(varStore(scope)) || {}; },
    },
    get(name) { return clone(chatVars()[name]); },
    set(name, value) { chatVars()[name] = clone(value); persistChat(); return true; },
    chat: {
        async current() {
            const c = ctx();
            if (!chatOpenNow()) return null;
            return {
                id: chatIdNow(),
                characters: currentCharacters(),
                persona: { id: 'persona', name: c.name1 || 'User' },
                lorebooks: chatLorebooks(),
            };
        },
        async update(patch) {
            // إزالة كتاب عالم خدمي قديم: لا مقابل مباشراً، تُتجاهل بأمان.
            return true;
        },
    },
    message: {
        async find() {
            const c = ctx();
            const chars = currentCharacters();
            return (c.chat || []).map((m, i) => ({
                id: i,
                role: m.is_user ? 'user' : (m.is_system ? 'system' : 'assistant'),
                content: String(m.mes || ''),
                characterId: m.is_user ? undefined : (chars[0] && chars[0].id),
                hidden: !!m.is_system,
            }));
        },
        async current() {
            const c = ctx();
            const chat = c.chat || [];
            for (let i = chat.length - 1; i >= 0; i--) {
                if (!chat[i].is_user) return { id: i, role: 'assistant' };
            }
            return null;
        },
    },
    character: {
        async get(id) { return cardOf(id); },
        async list() { return (ctx().characters || []).map((ch) => ({ id: ch.avatar, name: ch.name })); },
        async find(name) {
            return (ctx().characters || [])
                .filter((ch) => String(ch.name || '').toLowerCase().includes(String(name || '').toLowerCase()))
                .map((ch) => ({ id: ch.avatar, name: ch.name }));
        },
    },
    persona: {
        async get() {
            const c = ctx();
            let description = '';
            try { description = c.powerUserSettings?.persona_description || ''; } catch (e) { /* noop */ }
            return { id: 'persona', name: c.name1 || 'User', description };
        },
    },
    lorebook: {
        async get(id) { return lorebookOf(id); },
        async find(name) {
            const names = typeof ctx().getWorldInfoNames === 'function' ? ctx().getWorldInfoNames() : [];
            const hit = name ? names.filter((n) => n === name || n.toLowerCase().includes(String(name).toLowerCase())) : names;
            const out = [];
            for (const n of hit.slice(0, 20)) {
                const b = await lorebookOf(n);
                if (b) out.push(b);
            }
            return out;
        },
    },
    async generate(prompt, opts = {}) {
        const maxTokens = Number(opts?.settings?.maxCompletionTokens) || 6000;
        return generateViaProfile(prompt, maxTokens);
    },
    file: fileApi,
    vector: { collection: collectionApi },
    embedding: {
        async generate(text) {
            const parts = Array.isArray(text) ? text : [text];
            const vectors = parts.map((t) => {
                const vec = embedText(t);
                const arr = new Array(64).fill(0);
                for (const [w, v] of vec) {
                    let h = 0;
                    for (let i = 0; i < w.length; i++) h = ((h << 5) - h + w.charCodeAt(i)) | 0;
                    arr[Math.abs(h) % 64] += v;
                }
                return arr;
            });
            return { vectors, embeddingSpaceId: 'plumi-local-lexical' };
        },
    },
    memory: {
        async getShortTermLength() { return 0; },
    },
    utils: {
        toast(text) {
            try { globalThis.toastr?.info(translatePlumiError(text)); } catch (e) { /* noop */ }
        },
    },
};
globalThis.tavo = tavo;

// ---------- أحداث نيكونيان إلى entry الأصلية ----------
function dispatch(kind, ev) {
    for (const fn of pluginHandlers.on[kind] || []) {
        try { fn(ev); } catch (e) { /* noop */ }
    }
}
function chatIdNow() {
    const c = ctx();
    let id = c.chatId;
    if (!id && typeof c.getCurrentChatId === 'function') {
        try { id = c.getCurrentChatId(); } catch (e) { /* noop */ }
    }
    return String(id || `${c.groupId || ''}|${c.characterId ?? ''}`);
}
function wireEvents() {
    const c = ctx();
    const on = (type, fn) => { if (type) c.eventSource.on(type, fn); };
    on(c.eventTypes.MESSAGE_RECEIVED, (id) => {
        dispatch('generation:success', { chatId: chatIdNow(), message: { id, role: 'assistant' } });
        mountMesStrip();
    });
    on(c.eventTypes.MESSAGE_SENT, (id) => dispatch('message:added', { chatId: chatIdNow(), message: { id, role: 'user' } }));
    on(c.eventTypes.MESSAGE_DELETED, (id) => dispatch('message:deleted', { chatId: chatIdNow(), message: { id } }));
    on(c.eventTypes.MESSAGE_EDITED, (id) => dispatch('message:updated', { chatId: chatIdNow(), message: { id } }));
    on(c.eventTypes.GENERATION_STOPPED, () => dispatch('generation:cancelled', { chatId: chatIdNow() }));
    on(c.eventTypes.CHAT_CHANGED, () => {
        mountMesStrip();
        // بلومي الأصلية تُقلع مربوطة بمحادثة واحدة؛ عند فتح محادثة أو تبديلها
        // نعيد تحميل لوحتها (blocks ثم main) حتى ترتبط بالمحادثة الحالية.
        setTimeout(() => { ensurePanelForCurrentChat(); }, 350);
    });
    // قبل توليد الراوي: بلومي تجمع ورقتها وتحقن بعمقها كما بالأصل.
    on(c.eventTypes.GENERATION_STARTED, async (type, options, dryRun) => {
        if (dryRun || type === 'quiet' || options?.quiet_prompt) return;
        const handlers = pluginHandlers.on['generation:prepare'] || [];
        const parts = [];
        const ev = {
            chatId: chatIdNow(),
            addContext(part) { parts.push(part); },
        };
        for (const fn of handlers) {
            try { await fn(ev); } catch (e) { /* noop */ }
        }
        const cc = ctx();
        // مسح حقن سابق ثم وضع أجزاء بلومي بعمق كل جزء.
        for (let i = 0; i < 8; i++) cc.setExtensionPrompt('plumi_original_' + i, '', 1, 0, false, 0);
        parts.slice(0, 8).forEach((p, i) => {
            cc.setExtensionPrompt('plumi_original_' + i, String(p.text || ''), 1,
                Math.max(0, Number(p.position?.depth) || 0), false, 0);
        });
    });
}

// ---------- تحميل ملفات الأصلية كما هي ----------
function loadCss(href) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.append(link);
}
function loadScript(src) {
    return new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.onload = resolve;
        s.onerror = reject;
        document.head.append(s);
    });
}
let mesMountedFor = null;
function mountMesStrip() {
    try {
        const msgs = document.querySelectorAll('#chat .mes:not(.user_mes)');
        const last = msgs[msgs.length - 1];
        if (!last) return;
        const mesId = last.getAttribute('mesid');
        if (mesMountedFor === mesId && document.getElementById('pblk-mes')) return;
        document.getElementById('pblk-mes-wrap')?.remove();
        const wrap = document.createElement('div');
        wrap.id = 'pblk-mes-wrap';
        wrap.dir = 'rtl';
        const root = document.createElement('div');
        root.id = 'pblk-mes';
        wrap.append(root);
        last.append(wrap);
        mesMountedFor = mesId;
        // mes.js يقرأ جذرها عند التحميل، فيُعاد تحميلها لكل رد أخير جديد.
        loadScript(BASE + 'ui/mes.js?v=' + Date.now()).catch(() => {});
    } catch (e) { /* noop */ }
}
function addOpenButton() {
    if (document.getElementById('plumi-original-open')) return;
    const btn = document.createElement('button');
    btn.id = 'plumi-original-open';
    btn.type = 'button';
    btn.title = 'بلومي — حارسة العالم';
    btn.innerHTML = `<img src="${BASE}icons/plumi.png" alt="بلومي" style="width:26px;height:26px;border-radius:50%;pointer-events:none">`;
    btn.style.cssText = 'position:fixed;inset-inline-end:14px;bottom:96px;z-index:99999;width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(30,24,40,.85);display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;pointer-events:auto;touch-action:manipulation';
    btn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!chatOpenNow()) {
            try { globalThis.toastr?.info('بلومي — افتح محادثة أولاً ثم اضغط بلومي'); } catch (err) { /* noop */ }
            return;
        }
        await ensurePanelForCurrentChat();
        const fn = pluginHandlers.input['plumi-open-input'] || pluginHandlers.sidebar['plumi-open'];
        if (fn) fn();
    });
    document.body.append(btn);
}

// نصوص byLang الإنجليزية داخل اللوحة والشريط تُترجم بخريطة إنجليزي-عربي،
// داخل عناصر بلومي فقط حتى لا يُمس نص المحادثة.
async function arabizeByLang() {
    try {
        await loadScript(BASE + 'ui/i18n-en-ar.js?v=' + VER);
        const map = globalThis.__PLUMI_EN_AR || {};
        // عزل الاتجاه: وسم إنجليزي بين قوسين أو كلمة لاتينية داخل جملة عربية
        // يُلفّ بعنصر معزول حتى لا تنقلب مواضع الكلمات وعلامات الترقيم.
        const LATIN = /(\([A-Za-z][A-Za-z0-9 _\-]*\)|[A-Za-z][A-Za-z0-9_\-]*)/g;
        const isolateLatin = (n) => {
            const v = n.nodeValue;
            if (!v || !/[؀-ۿ]/.test(v) || !/[A-Za-z]/.test(v)) return;
            if (!n.parentNode || n.parentNode.closest('bdi,textarea,input,[contenteditable],script,style')) return;
            const parts = v.split(LATIN);
            if (parts.length < 2) return;
            const frag = document.createDocumentFragment();
            parts.forEach((p, i) => {
                if (!p) return;
                if (i % 2 === 1) {
                    const b = document.createElement('bdi');
                    b.textContent = p;
                    frag.append(b);
                } else frag.append(document.createTextNode(p));
            });
            n.parentNode.replaceChild(frag, n);
        };
        const trNode = (n) => {
            if (n.nodeType === 3) {
                const t = n.nodeValue.trim();
                // لا إسناد إن لم يتغير النص: قاموس فيه «.» تترجم لنفسها،
                // وإسنادها يطلق تغييراً يستدعي المراقب بلا نهاية فيجمّد الصفحة.
                if (t && map[t] && map[t] !== t) {
                    const v = n.nodeValue.replace(t, map[t]);
                    if (v !== n.nodeValue) n.nodeValue = v;
                }
                isolateLatin(n);
                return;
            }
            if (n.nodeType !== 1) return;
            if (n.closest && n.closest('bdi,textarea,input,[contenteditable],script,style')) return;
            for (const a of ['placeholder', 'title', 'aria-label']) {
                const v = n.getAttribute && n.getAttribute(a);
                if (v && map[v.trim()] && map[v.trim()] !== v) n.setAttribute(a, map[v.trim()]);
            }
            // لقطة ثابتة لا قائمة حية: عزل اللاتيني يستبدل العقدة بعدة عقد،
            // والمشي على القائمة الحية يعيد زيارة الإخوة أسياً ويجمّد الواجهة
            // (صفحة الأماكن خصوصاً لكثرة النص المختلط فيها).
            Array.from(n.childNodes).forEach(trNode);
        };
        const inPlumi = (n) => {
            const e = n.nodeType === 1 ? n : n.parentElement;
            return !!(e && e.closest && e.closest('.pblk-ov,#pblk-mes-wrap'));
        };
        document.querySelectorAll('.pblk-ov,#pblk-mes-wrap').forEach(trNode);
        // المضاف والمتغير فقط لا مسح اللوحة كلها عند كل تغيير، وبلا إعادة
        // دخول: تغييراتنا نفسها لا تستدعي جولة جديدة.
        let busy = false;
        new MutationObserver((muts) => {
            if (busy) return;
            busy = true;
            try {
                for (const m of muts) {
                    if (m.type === 'childList') m.addedNodes.forEach((n) => { if (inPlumi(n)) trNode(n); });
                    else if (m.type === 'characterData' && inPlumi(m.target)) trNode(m.target);
                }
            } finally { busy = false; }
        }).observe(document.body, { childList: true, subtree: true, characterData: true });
    } catch (e) { /* noop */ }
}

// تحميل لوحة بلومي الأصلية مربوطة بالمحادثة الحالية فقط.
// بلا محادثة لا نحمّلها أصلاً حتى لا تفشل إقلاعاً؛ وعند تبديل المحادثة
// نعيد blocks.js ثم main.js لأن النسخة الحية تربط نفسها بمحادثة واحدة
// وتسكت عند الانتقال لغيرها، كما في تافو حيث تُبنى اللوحة لكل محادثة.
let panelLoadingFor = null;
async function ensurePanelForCurrentChat() {
    if (!chatOpenNow()) return false;
    const id = chatIdNow();
    const inbox = globalThis.__plumiInbox;
    if (inbox && typeof inbox.reader === 'function' && String(inbox.chatId) === id
        && !document.getElementById('pblk-fail')) {
        mountMesStrip();
        return true;
    }
    if (panelLoadingFor === id) return false;
    panelLoadingFor = id;
    try {
        document.getElementById('pblk-fail')?.remove();
        if (inbox) inbox.reader = null;
        await loadScript(BASE + 'ui/blocks.js?v=' + Date.now());
        await loadScript(BASE + 'ui/main.js?v=' + Date.now());
        // انتظر قارئ صندوق الأحداث: علامة نجاح إقلاع اللوحة وربطها بالمحادثة،
        // وبعدها يظهر شريطها تحت الرد وزرها يعمل كما بالأصل.
        for (let i = 0; i < 50; i++) {
            const box = globalThis.__plumiInbox;
            if (box && typeof box.reader === 'function') break;
            if (document.getElementById('pblk-fail')) break;
            await new Promise((r) => setTimeout(r, 200));
        }
        mountMesStrip();
        return !!(globalThis.__plumiInbox && typeof globalThis.__plumiInbox.reader === 'function');
    } catch (e) {
        console.error('[plumi-original] panel load failed', e);
        return false;
    } finally {
        if (panelLoadingFor === id) panelLoadingFor = null;
    }
}

async function boot() {
    // اتجاه عربي للوحة والشريط مع بقاء التصميم والألوان والحركة كما هي.
    const rtl = document.createElement('style');
    rtl.textContent = '.pblk-ov,#pblk-mes-wrap{direction:rtl;unicode-bidi:isolate}.pblk-ov *,#pblk-mes-wrap *{text-align:start!important}.pblk-ov :is(.pblk-btn,.pblk-tab,.pblk-chip,.pblk-pick,.pblk-seg-b,.pblk-empty),#pblk-mes-wrap :is(.pblk-btn,.pblk-pick){text-align:center!important}'
        // ألوان الكتل كما بتافو حرفياً: المفعّلة مصبوغة بلون مجموعتها وحدّها،
        // وأيقونتها بدائرة مصمتة بلون المجموعة. تقوية ضد ثيمات نيكونيان فقط.
        + 'body .pblk-ov .pblk-chips-cards.pblk-tone .pblk-chip.on{background:color-mix(in srgb,var(--c) 32%,var(--pb-surface))!important;box-shadow:inset 0 0 0 2px var(--c)!important;color:var(--pb-text)!important}'
        + 'body .pblk-ov .pblk-chips-cards.pblk-tone .pblk-chip.on .pblk-chip-i.has-ic2 .pblk-ic2{background:var(--c)!important;color:var(--ci,var(--tn-ink))!important}'
        + 'body .pblk-ov .pblk-chips-cards.pblk-tone .pblk-chip .pblk-chip-i.has-ic2 .pblk-ic2 svg{stroke:currentColor}';
    document.head.append(rtl);
    // صور الماسكوت بالأصلية بمسار تافو المطلق /plugins/plumi.blocks/ui/img/
    // وهو غير موجود بنيكونيان فتظهر مربعات فارغة؛ نعيد كتابتها لمجلد الإضافة.
    const fixImg = (n) => {
        if (n.nodeType !== 1) return;
        const fix = (el) => {
            const src = el.getAttribute && el.getAttribute('src');
            if (src && src.includes('/plugins/plumi.blocks/')) {
                el.setAttribute('src', BASE + src.split('/plugins/plumi.blocks/')[1]);
            }
            const st = el.getAttribute && el.getAttribute('style');
            if (st && st.includes('/plugins/plumi.blocks/')) {
                el.setAttribute('style', st.replaceAll('/plugins/plumi.blocks/', BASE));
            }
        };
        fix(n);
        n.querySelectorAll && n.querySelectorAll('img,[style*="plumi.blocks"]').forEach(fix);
    };
    document.querySelectorAll('img,[style*="plumi.blocks"]').forEach(fixImg);
    new MutationObserver((muts) => {
        for (const m of muts) {
            m.addedNodes.forEach(fixImg);
            if (m.type === 'attributes') fixImg(m.target);
        }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'style'] });
    // رسالة فشل الإقلاع من ملف الأصلية تُعرض عربية إن بقيت.
    new MutationObserver(() => {
        const fail = document.getElementById('pblk-fail');
        if (fail && fail.title) fail.title = translatePlumiError(fail.title);
        document.querySelectorAll('body > div').forEach((n) => {
            if (n.textContent && n.textContent.includes('Плуми · хранительница мира не запустилась')) {
                n.textContent = translatePlumiError(n.textContent);
            }
        });
    }).observe(document.body, { childList: true, subtree: true });
    loadCss(BASE + 'ui/panel.css?v=' + VER);
    loadCss(BASE + 'ui/plumi.css?v=' + VER);
    loadCss(BASE + 'ui/frame.css?v=' + VER);
    loadCss(BASE + 'ui/mes.css?v=' + VER);
    loadCss(BASE + 'ui/rtl-ar.css?v=' + VER);
    await loadScript(BASE + 'ui/i18n.js?v=' + VER);
    await loadScript(BASE + 'ui/plumi.js?v=' + VER);
    await loadScript(BASE + 'entry.js?v=' + VER);
    wireEvents();
    arabizeByLang();
    addOpenButton();
    // اللوحة تُحمَّل فقط إن كانت محادثة مفتوحة؛ وإلا تنتظر حدث تبديل المحادثة.
    await ensurePanelForCurrentChat();
    mountMesStrip();
    const c = ctx();
    if (c.SlashCommandParser && c.SlashCommand) {
        try {
            c.SlashCommandParser.addCommandObject(c.SlashCommand.fromProps({
                name: 'plumi',
                helpString: 'فتح بلومي — حارسة العالم',
                callback: async () => {
                    await ensurePanelForCurrentChat();
                    const fn = pluginHandlers.input['plumi-open-input'] || pluginHandlers.sidebar['plumi-open'];
                    if (fn) fn();
                    return '';
                },
            }));
        } catch (e) { /* noop */ }
    }
}

export async function activate() {
    try { await boot(); } catch (e) { console.error('[plumi-original] boot failed', e); }
}
export function deactivate() {
    document.getElementById('plumi-original-open')?.remove();
    document.getElementById('pblk-mes-wrap')?.remove();
    document.querySelectorAll('.pblk-ov').forEach((n) => n.remove());
    try {
        const c = ctx();
        for (let i = 0; i < 8; i++) c.setExtensionPrompt('plumi_original_' + i, '', 1, 0, false, 0);
    } catch (e) { /* noop */ }
}
