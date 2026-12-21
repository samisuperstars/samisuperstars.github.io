/* =========================================================
   Research 페이지 인터랙티브 동작
   - 데이터: index.html 의 <script id="research-data"> (= _data/portfolio.yml)
   - 내용 수정은 portfolio.yml 에서 하세요. 이 파일은 평소 고칠 필요가 없습니다.
   ========================================================= */
(function () {
    'use strict';

    var dataEl = document.getElementById('research-data');
    var app = document.getElementById('research-app');
    var staticEl = document.getElementById('research-static');
    if (!dataEl || !app) return;

    var DATA;
    try { DATA = JSON.parse(dataEl.textContent); } catch (e) { return; }
    var researches = (DATA && DATA.researches) || [];
    if (!researches.length) return;
    var scope = (DATA.scope) || {};
    var domains = (scope.domains || []).slice(0, 3);
    var publications = DATA.publications || [];

    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // 벤 다이어그램 원 3개의 위치와 색 (기존 research-scope.svg 와 동일)
    var VENN = [
        { cx: 320, cy: 175, color: '#0d9488', text: '#0f766e', lx: 320, ly: 30 },
        { cx: 250, cy: 290, color: '#059669', text: '#047857', lx: 105, ly: 400 },
        { cx: 390, cy: 290, color: '#65a30d', text: '#4d7c0f', lx: 535, ly: 400 }
    ];
    var MODULE_COLORS = ['#059669', '#0d9488', '#65a30d', '#10b981', '#0f766e', '#84cc16', '#047857', '#34d399'];

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    // 언어: 영문일 때 xxx_en 값이 있으면 그것을, 없으면 한글 값을 사용
    function isEn() { return document.documentElement.getAttribute('data-lang') === 'en'; }
    function L(obj, key) {
        if (!obj) return '';
        var en = obj[key + '_en'];
        return (isEn() && en != null && en !== '') ? en : obj[key];
    }
    function T(ko, en) { return isEn() ? en : ko; }

    // "한글 제목 (English Title)" → 현재 언어의 주 제목(main)과 보조 제목(sub)
    function splitTitle(t) {
        var m = String(t || '').match(/^(.*?)\s*\((.*)\)\s*$/);
        var ko = m ? m[1] : String(t || ''), en = m ? m[2] : '';
        return isEn() && en ? { ko: en, en: ko, main: en } : { ko: ko, en: en, main: ko };
    }
    function domainByKey(k) {
        for (var i = 0; i < domains.length; i++) if (domains[i].key === k) return i;
        return -1;
    }

    // 연구 주제 아이콘: "fa-"로 시작하면 FontAwesome, 아니면 assets/images/pictos/<이름>.svg
    var PICTO_BASE = (function () {
        var s = document.querySelector('script[src*="assets/js/research.js"]');
        // 스크립트의 전체 주소(s.src)를 기준으로 계산해야 CSS 안에서 쓰여도 경로가 어긋나지 않음
        return s ? s.src.replace(/assets\/js\/research\.js.*$/, 'assets/images/pictos/') : '/assets/images/pictos/';
    })();
    function iconHTML(icon) {
        icon = String(icon || '');
        if (icon.indexOf('fa-') === 0) return '<i class="fa-solid ' + esc(icon) + '" aria-hidden="true"></i>';
        return '<span class="picto" style="--picto: url(\'' + PICTO_BASE + esc(icon) + '.svg\')" aria-hidden="true"></span>';
    }
    window.researchIconHTML = iconHTML;

    // 논문 제목 → 관련 연구 주제 (Publications 페이지에서도 사용)
    function relatedPubs(res) {
        var kws = (res.keywords || []).map(function (k) { return String(k).toLowerCase(); });
        if (!kws.length) return [];
        return publications.filter(function (p) {
            var t = String(p.title || '').toLowerCase();
            return kws.some(function (k) { return t.indexOf(k) !== -1; });
        });
    }
    window.researchTopicsForTitle = function (title) {
        var t = String(title || '').toLowerCase();
        var out = [];
        researches.forEach(function (r, i) {
            var hit = (r.keywords || []).some(function (k) { return t.indexOf(String(k).toLowerCase()) !== -1; });
            if (hit) {
                var m = String(r.title || '').match(/^(.*?)\s*\((.*)\)\s*$/);
                out.push({ index: i, title: m ? m[1] : r.title, title_en: m ? m[2] : r.title, icon: r.icon });
            }
        });
        return out;
    };

    var currentIndex = 0;
    var activeDomain = -1; // -1 = 가운데(전체)
    var timers = [];
    function clearTimers() { timers.forEach(clearTimeout); timers = []; }

    /* ---------------- 1. 벤 다이어그램 ---------------- */
    function buildVenn() {
        var wrap = document.getElementById('rs-venn');
        var svg = '<svg class="rs-venn" viewBox="0 0 640 430" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="' + T('연구 범위 다이어그램', 'Research scope diagram') + '">';
        domains.forEach(function (d, i) {
            var v = VENN[i];
            svg += '<g class="rs-domain" data-domain="' + i + '" tabindex="0" role="button" aria-pressed="false" aria-label="' + esc(L(d, 'name')) + '">' +
                '<circle cx="' + v.cx + '" cy="' + v.cy + '" r="130" fill="' + v.color + '" stroke="' + v.color + '"/>' +
                '<text x="' + v.lx + '" y="' + v.ly + '" text-anchor="middle" font-size="15" font-weight="700" fill="' + v.text + '">' + esc(isEn() ? (d.english || d.name) : d.name) + '</text>' +
                '<text x="' + v.lx + '" y="' + (v.ly + 17) + '" text-anchor="middle" font-size="10.5" fill="' + v.text + '">' + esc(isEn() ? d.name : d.english) + '</text>' +
                '</g>';
        });
        svg += '<circle class="rs-pulse" cx="320" cy="258" r="30" fill="none" stroke="#064e3b" stroke-width="2"/>' +
            '<g class="rs-center is-active" tabindex="0" role="button" aria-pressed="true" aria-label="' + T('세 분야가 만나는 지점 보기', 'Where the three fields meet') + '">' +
            '<circle cx="320" cy="258" r="30" fill="#064e3b"/>' +
            '<text x="320" y="262" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">GDL</text>' +
            '</g></svg>';
        wrap.innerHTML = svg;

        var root = wrap.querySelector('svg');
        root.querySelectorAll('.rs-domain').forEach(function (g) {
            var idx = +g.getAttribute('data-domain');
            activate(g, function () { selectDomain(activeDomain === idx ? -1 : idx); });
        });
        activate(root.querySelector('.rs-center'), function () { selectDomain(-1); });
    }

    function activate(el, fn) {
        el.addEventListener('click', fn);
        el.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); }
        });
    }

    function selectDomain(idx) {
        activeDomain = idx;
        var root = document.querySelector('#rs-venn svg');
        root.classList.toggle('has-active', idx >= 0);
        root.querySelectorAll('.rs-domain').forEach(function (g) {
            var on = +g.getAttribute('data-domain') === idx;
            g.classList.toggle('is-active', on);
            g.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        var c = root.querySelector('.rs-center');
        c.classList.toggle('is-active', idx < 0);
        c.setAttribute('aria-pressed', idx < 0 ? 'true' : 'false');

        // 탭 강조
        document.querySelectorAll('.rs-tab').forEach(function (t, i) {
            var related = idx >= 0 && (researches[i].domains || []).indexOf(domains[idx].key) !== -1;
            t.classList.toggle('is-related', related);
        });
        renderScopePanel();
    }

    function domainChips(res) {
        return (res.domains || []).map(function (k) {
            var i = domainByKey(k);
            if (i < 0) return '';
            return '<span class="rs-chip"><span class="rs-chip-dot" style="background:' + VENN[i].color + '"></span>' + esc(isEn() ? (domains[i].english || domains[i].name) : domains[i].name) + '</span>';
        }).join(' ');
    }

    function researchLinks(list) {
        return '<div class="rs-topic-chips">' + list.map(function (i) {
            var r = researches[i], t = splitTitle(r.title);
            return '<button type="button" class="rs-topic-chip" data-goto="' + i + '">' +
                '<span class="rs-topic-chip-num">0' + (i + 1) + '</span>' + iconHTML(r.icon) + '<span>' + esc(t.main) + '</span></button>';
        }).join('') + '</div>';
    }

    function renderScopePanel() {
        var panel = document.getElementById('rs-scope-panel');
        var html, list;
        if (activeDomain < 0) {
            list = researches.map(function (_, i) { return i; });
            html = '<p class="kicker text-xs font-bold uppercase text-primary-700">Research Scope</p>' +
                '<h3 class="text-xl font-extrabold text-slate-900 mt-1">' + esc(scope.center_title || '') + '</h3>' +
                '<p class="text-sm text-slate-600 leading-relaxed mt-2">' + esc(L(scope, 'center_text') || '') + '</p>' +
                '<p class="rs-hint mt-3"><i class="fa-solid fa-hand-pointer"></i> ' + T('원을 눌러 각 분야를 살펴보세요.', 'Click a circle to explore each field.') + '</p>';
        } else {
            var d = domains[activeDomain];
            list = [];
            researches.forEach(function (r, i) { if ((r.domains || []).indexOf(d.key) !== -1) list.push(i); });
            html = '<p class="kicker text-xs font-bold uppercase" style="color:' + VENN[activeDomain].text + '">' + esc(isEn() ? d.name : d.english) + '</p>' +
                '<h3 class="text-xl font-extrabold text-slate-900 mt-1">' + esc(isEn() ? (d.english || d.name) : d.name) + '</h3>' +
                '<p class="text-sm text-slate-600 leading-relaxed mt-2">' + esc(L(d, 'description')) + '</p>';
        }
        html += list.length ? '<p class="rs-scope-sub">' + T('관련 연구 주제', 'Related research topics') + '</p>' + researchLinks(list) : '';
        panel.innerHTML = '<div class="rs-scope-panel">' + html + '</div>';
        panel.querySelectorAll('[data-goto]').forEach(function (b) {
            b.addEventListener('click', function () {
                selectResearch(+b.getAttribute('data-goto'));
                var tabs = document.getElementById('rs-tabs');
                var top = tabs.getBoundingClientRect().top + window.pageYOffset - 84;
                window.scrollTo({ top: top, behavior: reduceMotion ? 'auto' : 'smooth' });
            });
        });
    }

    /* ---------------- 2. 탭 ---------------- */
    function buildTabs() {
        var tabs = document.getElementById('rs-tabs');
        tabs.setAttribute('aria-label', T('연구 주제', 'Research topics'));
        tabs.innerHTML = researches.map(function (r, i) {
            var t = splitTitle(r.title);
            return '<button type="button" class="rs-tab" role="tab" id="rs-tab-' + i + '" aria-controls="rs-panel" aria-selected="false" tabindex="-1" data-i="' + i + '">' +
                '<span class="rs-tab-icon">' + iconHTML(r.icon) + '</span>' +
                '<span><span class="rs-tab-num">' + (i < 9 ? '0' : '') + (i + 1) + '</span>' +
                '<span class="rs-tab-title">' + esc(t.main) + '</span>' +
                (t.en ? '<span class="rs-tab-en">' + esc(t.en) + '</span>' : '') + '</span></button>';
        }).join('');
        tabs.querySelectorAll('.rs-tab').forEach(function (b) {
            b.addEventListener('click', function () { selectResearch(+b.getAttribute('data-i')); });
            b.addEventListener('keydown', function (e) {
                var n = researches.length, i = +b.getAttribute('data-i'), j = null;
                if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % n;
                if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + n) % n;
                if (e.key === 'Home') j = 0;
                if (e.key === 'End') j = n - 1;
                if (j !== null) { e.preventDefault(); selectResearch(j); document.getElementById('rs-tab-' + j).focus(); }
            });
        });
    }

    function selectResearch(i) {
        currentIndex = i;
        document.querySelectorAll('.rs-tab').forEach(function (t, k) {
            t.setAttribute('aria-selected', k === i ? 'true' : 'false');
            t.tabIndex = k === i ? 0 : -1;
        });
        document.getElementById('rs-panel').setAttribute('aria-labelledby', 'rs-tab-' + i);
        renderPanel();
    }
    // 홈 화면의 분야 라벨 → Research 페이지에서 해당 분야 선택
    window.openResearchDomain = function (i) {
        if (typeof showPage === 'function') showPage('research');
        selectDomain(i);
    };
    window.selectResearchTopic = function (i) {
        if (typeof showPage === 'function') showPage('research');
        selectResearch(i);
    };

    /* ---------------- 3. 연구 주제 패널 ---------------- */
    function renderPanel() {
        clearTimers();
        var res = researches[currentIndex];
        var t = splitTitle(res.title);
        var panel = document.getElementById('rs-panel');
        var row = function (ko, en, inner, id) {
            return '<div class="rs-row"' + (id ? ' id="' + id + '"' : '') + '><h4 class="rs-row-title">' + T(ko, en) + '</h4><div class="rs-row-body">' + inner + '</div></div>';
        };
        var n = researches.length, prev = (currentIndex - 1 + n) % n, next = (currentIndex + 1) % n;
        var navBtn = function (i, dir) {
            var tt = splitTitle(researches[i].title);
            return '<button type="button" class="rs-nav-btn is-' + dir + '" data-goto-topic="' + i + '">' +
                '<span class="rs-nav-dir">' + (dir === 'prev' ? '← ' + T('이전 주제', 'Previous') : T('다음 주제', 'Next') + ' →') + '</span>' +
                '<span class="rs-nav-title">' + esc(tt.main) + '</span></button>';
        };
        panel.innerHTML =
            '<div class="rs-card rs-panel-body">' +
            '<div class="rs-head">' +
            '<span class="rs-head-num">0' + (currentIndex + 1) + '</span>' +
            '<div><h3 class="rs-head-title">' + esc(t.main) + '</h3>' +
            (t.en ? '<p class="rs-head-en">' + esc(t.en) + '</p>' : '') +
            '<div class="flex flex-wrap gap-1.5 mt-3">' + domainChips(res) + '</div></div>' +
            '<div class="rs-panel-icon">' + iconHTML(res.icon) + '</div>' +
            '</div>' +
            row('개요', 'Overview', '<p class="rs-desc">' + esc(L(res, 'description')) + '</p>') +
            row('직접 해보기', 'Try it', '<div id="rs-figure"></div>') +
            row('관련 논문', 'Publications', '<div id="rs-pubs"></div>', 'rs-pubs-row') +
            (n > 1 ? '<div class="rs-nav">' + navBtn(prev, 'prev') + navBtn(next, 'next') + '</div>' : '') +
            '</div>';
        panel.querySelectorAll('[data-goto-topic]').forEach(function (b) {
            b.addEventListener('click', function () {
                selectResearch(+b.getAttribute('data-goto-topic'));
                var tabs = document.getElementById('rs-tabs');
                window.scrollTo({ top: tabs.getBoundingClientRect().top + window.pageYOffset - 84, behavior: reduceMotion ? 'auto' : 'smooth' });
            });
        });

        var fig = document.getElementById('rs-figure');
        if (res.interactive === 'matrix' && res.matrix) renderMatrix(fig, res.matrix);
        else if (res.interactive === 'flow' && res.flow) renderFlow(fig, res.flow, res.decision);
        else if (res.diagram) {
            fig.innerHTML = '<div class="rs-figure overflow-x-auto"><img src="' + esc(res.diagram) + '" alt="' + esc(t.main) + '" class="w-full min-w-[520px] h-auto"></div>';
        }
        renderPubs(document.getElementById('rs-pubs'), res);
    }

    /* ---------- 3-a. 모듈 드라이버 매트릭스 ---------- */
    function renderMatrix(el, mx) {
        var drivers = (isEn() && mx.drivers_en && mx.drivers_en.length ? mx.drivers_en : mx.drivers) || [];
        var parts = (mx.parts || []).map(function (p) { return { name: L(p, 'name'), drivers: p.drivers }; });
        var initial = parts.map(function (p) { return drivers.map(function (_, c) { return !!(p.drivers || [])[c]; }); });
        var state = initial.map(function (r) { return r.slice(); });

        var head = drivers.map(function (d) { return '<th scope="col">' + esc(d) + '</th>'; }).join('');
        var rows = parts.map(function (p, r) {
            return '<tr data-row="' + r + '"><th scope="row">' + esc(p.name) + '</th>' + drivers.map(function (d, c) {
                return '<td><button type="button" class="rs-cell" data-r="' + r + '" data-c="' + c + '" aria-label="' + esc(p.name) + ' · ' + esc(d) + '"><span class="rs-dot"></span></button></td>';
            }).join('') + '</tr>';
        }).join('');

        el.innerHTML =
            '<div class="rs-figure">' +
            '<div class="rs-figure-head"><span class="rs-hint"><i class="fa-solid fa-hand-pointer"></i> ' + T('점을 눌러 드라이버를 켜고 끄면, 같은 드라이버 조합의 부품끼리 모듈이 다시 묶입니다.', 'Click a dot to toggle a driver. Parts with identical driver sets are regrouped into modules.') + '</span>' +
            '<button type="button" class="rs-btn" data-reset><i class="fa-solid fa-rotate-left" aria-hidden="true"></i> ' + T('초기화', 'Reset') + '</button></div>' +
            '<div class="rs-matrix-grid">' +
            '<div><p class="rs-figure-title mb-2">' + esc(L(mx, 'title') || T('모듈 드라이버 매트릭스', 'Module Driver Matrix')) + '</p>' +
            '<div class="overflow-x-auto"><table class="rs-mx"><thead><tr><th></th>' + head + '</tr></thead><tbody>' + rows + '</tbody></table></div></div>' +
            '<div><p class="rs-figure-title mb-2">' + T('모듈화 결과', 'Resulting modules') + '</p><div class="rs-stat" aria-live="polite"></div><div class="rs-modules"></div></div>' +
            '</div></div>';

        var table = el.querySelector('.rs-mx');
        var statEl = el.querySelector('.rs-stat');
        var modsEl = el.querySelector('.rs-modules');

        function computeModules() {
            var map = {}, order = [];
            state.forEach(function (row, r) {
                var key = row.map(function (b) { return b ? 1 : 0; }).join('');
                if (!(key in map)) { map[key] = []; order.push(key); }
                map[key].push(r);
            });
            // 드라이버 없는 부품은 맨 뒤로
            order.sort(function (a, b) { return (a.indexOf('1') === -1) - (b.indexOf('1') === -1); });
            var letter = 0;
            return order.map(function (key) {
                var empty = key.indexOf('1') === -1;
                var on = [];
                key.split('').forEach(function (b, c) { if (b === '1') on.push(drivers[c]); });
                return {
                    rows: map[key], empty: empty,
                    name: empty ? T('미분류', 'Unassigned') : T('모듈 ', 'Module ') + String.fromCharCode(65 + letter),
                    color: empty ? '#94a3b8' : MODULE_COLORS[letter++ % MODULE_COLORS.length],
                    why: empty ? T('드라이버 없음', 'No driver') : on.join(' · ') + (on.length > 1 ? T(' 공통', ' (shared)') : T(' 특화', ' only'))
                };
            });
        }

        function update() {
            var mods = computeModules();
            var rowColor = {};
            mods.forEach(function (m) { m.rows.forEach(function (r) { rowColor[r] = m.color; }); });

            table.querySelectorAll('.rs-cell').forEach(function (b) {
                var r = +b.getAttribute('data-r'), c = +b.getAttribute('data-c'), on = state[r][c];
                b.setAttribute('aria-pressed', on ? 'true' : 'false');
                var dot = b.firstChild;
                dot.style.background = on ? rowColor[r] : 'transparent';
                dot.style.borderColor = on ? rowColor[r] : '';
            });

            var realMods = mods.filter(function (m) { return !m.empty; }).length;
            statEl.innerHTML = T('부품 ', 'Parts ') + '<b>' + parts.length + '</b>' + T('개', '') + ' <i class="fa-solid fa-arrow-right" aria-hidden="true"></i> ' + T('모듈 ', 'Modules ') + '<b>' + realMods + '</b>' + T('개', '');

            modsEl.innerHTML = mods.map(function (m, k) {
                var names = m.rows.map(function (r) { return parts[r].name.replace(/^(부품|Part)\s*/, ''); }).join(', ');
                return '<div class="rs-module' + (m.empty ? ' is-empty' : '') + '" data-mod="' + k + '" style="border-color:' + m.color + '">' +
                    '<span class="rs-module-badge" style="background:' + m.color + '">' + (m.empty ? '–' : m.name.slice(-1)) + '</span>' +
                    '<span><span class="rs-module-name block">' + esc(m.name) + '</span>' +
                    '<span class="rs-module-parts block">' + esc(names) + '</span>' +
                    '<span class="rs-module-why block">' + esc(m.why) + '</span></span></div>';
            }).join('');

            modsEl.querySelectorAll('.rs-module').forEach(function (card) {
                var m = mods[+card.getAttribute('data-mod')];
                card.addEventListener('mouseenter', function () { highlightRows(m.rows); });
                card.addEventListener('mouseleave', function () { highlightRows(null); });
            });
        }

        function highlightRows(rows) {
            table.querySelectorAll('tbody tr').forEach(function (tr) {
                var r = +tr.getAttribute('data-row');
                tr.classList.toggle('is-hl', !!rows && rows.indexOf(r) !== -1);
                tr.classList.toggle('is-dim', !!rows && rows.indexOf(r) === -1);
            });
        }

        table.addEventListener('click', function (e) {
            var b = e.target.closest('.rs-cell');
            if (!b) return;
            var r = +b.getAttribute('data-r'), c = +b.getAttribute('data-c');
            state[r][c] = !state[r][c];
            update();
        });
        el.querySelector('[data-reset]').addEventListener('click', function () {
            state = initial.map(function (r) { return r.slice(); });
            update();
        });
        update();
    }

    /* ---------- 3-b. 단계별 흐름 ---------- */
    function renderFlow(el, flow, decision) {
        var steps = flow.steps || [];
        // 노드 순서: 입력 → 단계들 → 출력
        var nodes = [];
        if (flow.input) nodes.push({ kind: 'input', data: flow.input, label: 'Input' });
        steps.forEach(function (s, i) { nodes.push({ kind: 'step', data: s, label: 'Step ' + (i + 1) }); });
        if (flow.output) nodes.push({ kind: 'output', data: flow.output, label: 'Output' });

        function nodeBtn(n, idx, extra) {
            return '<button type="button" class="rs-node ' + (extra || '') + '" data-node="' + idx + '">' +
                '<span class="rs-node-title">' + esc(L(n.data, 'title')) + '</span>' +
                (n.data.subtitle ? '<span class="rs-node-sub">' + esc(L(n.data, 'subtitle')) + '</span>' : '') + '</button>';
        }

        var idx = 0, html = '<div class="rs-flow">';
        if (flow.input) html += '<div>' + nodeBtn(nodes[idx], idx++) + '</div><div class="rs-arrow" data-arrow="0"><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></div>';
        else html += '<div></div><div></div>';
        html += '<div class="rs-core"><p class="rs-core-title">' + esc(L(flow, 'core_title') || '') + '</p><p class="rs-core-sub">' + esc(L(flow, 'core_subtitle') || '') + '</p>';
        steps.forEach(function (s, i) {
            html += '<button type="button" class="rs-step' + (s.highlight ? ' is-highlight' : '') + '" data-node="' + (idx++) + '">' +
                '<span class="rs-step-num">' + (i + 1) + '</span>' +
                '<span><span class="rs-step-title">' + esc(L(s, 'title')) + '</span>' +
                (s.subtitle ? '<span class="rs-step-sub">' + esc(L(s, 'subtitle')) + '</span>' : '') + '</span></button>';
        });
        html += '</div>';
        if (flow.output) html += '<div class="rs-arrow" data-arrow="1"><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></div><div>' + nodeBtn(nodes[idx], idx++, 'is-output') + '</div>';
        html += '</div>';

        el.innerHTML =
            '<div class="rs-figure">' +
            '<div class="rs-figure-head"><span class="rs-hint"><i class="fa-solid fa-hand-pointer"></i> ' + T('각 단계를 눌러 설명을 보거나, 흐름을 재생해 보세요.', 'Click a step for details, or play the full flow.') + '</span>' +
            '<button type="button" class="rs-btn rs-btn-primary" data-play><i class="fa-solid fa-play" aria-hidden="true"></i> ' + T('흐름 재생', 'Play flow') + '</button></div>' +
            html +
            '<div class="rs-progress" aria-hidden="true"><span></span></div>' +
            '<div class="rs-detail" aria-live="polite"></div>' +
            '</div>' +
            (decision ? '<div data-decision></div>' : '');

        var detail = el.querySelector('.rs-detail');
        var bar = el.querySelector('.rs-progress > span');
        var playBtn = el.querySelector('[data-play]');
        var nodeEls = el.querySelectorAll('[data-node]');
        var inputCount = flow.input ? 1 : 0;

        function setActive(k, playing) {
            nodeEls.forEach(function (n, j) {
                n.classList.toggle('is-active', j === k);
                n.classList.toggle('is-done', playing && j < k);
                n.setAttribute('aria-pressed', j === k ? 'true' : 'false');
            });
            var a0 = el.querySelector('[data-arrow="0"]'), a1 = el.querySelector('[data-arrow="1"]');
            if (a0) a0.classList.toggle('is-on', k >= inputCount);
            if (a1) a1.classList.toggle('is-on', k === nodes.length - 1 && !!flow.output);
            bar.style.transform = 'scaleX(' + (k < 0 ? 0 : (k + 1) / nodes.length) + ')';

            if (k < 0) {
                detail.innerHTML = '<p class="rs-detail-text">' + T('단계를 선택하면 여기에 설명이 표시됩니다.', 'Select a step to see its description here.') + '</p>';
                return;
            }
            var n = nodes[k];
            detail.classList.remove('is-swap'); void detail.offsetWidth; detail.classList.add('is-swap');
            detail.innerHTML = '<p class="rs-detail-kicker">' + esc(n.label) + '</p>' +
                '<p class="rs-detail-title">' + esc(L(n.data, 'title')) + '</p>' +
                (n.data.detail ? '<p class="rs-detail-text">' + esc(L(n.data, 'detail')) + '</p>' : '');
        }

        nodeEls.forEach(function (n, j) {
            n.addEventListener('click', function () { stop(); setActive(j, false); });
        });

        var playing = false;
        function stop() {
            clearTimers(); playing = false;
            playBtn.innerHTML = '<i class="fa-solid fa-play" aria-hidden="true"></i> ' + T('흐름 재생', 'Play flow');
        }
        playBtn.addEventListener('click', function () {
            if (playing) { stop(); return; }
            playing = true;
            playBtn.innerHTML = '<i class="fa-solid fa-pause" aria-hidden="true"></i> ' + T('일시정지', 'Pause');
            var delay = reduceMotion ? 1800 : 1500;
            nodes.forEach(function (_, k) {
                timers.push(setTimeout(function () { setActive(k, true); }, k * delay));
            });
            timers.push(setTimeout(function () {
                stop();
                var d = el.querySelector('.rs-decision');
                if (d) { d.classList.remove('rs-card'); void d.offsetWidth; d.classList.add('rs-card'); }
            }, nodes.length * delay));
        });

        setActive(-1, false);
        if (decision) renderDecision(el.querySelector('[data-decision]'), decision);
    }

    /* ---------- 3-c. 가중치 의사결정 ---------- */
    function renderDecision(el, dec) {
        var crit = (isEn() && dec.criteria_en ? dec.criteria_en : dec.criteria) || ['A', 'B'];
        var alts = dec.alternatives || [];
        el.innerHTML =
            '<div class="rs-decision">' +
            '<div class="flex flex-wrap items-center gap-2"><span class="rs-figure-title"><i class="fa-solid fa-sliders text-primary-600 mr-1" aria-hidden="true"></i> ' + T('직접 해보기 · ', 'Try it · ') + esc(L(dec, 'title') || '') + '</span><span class="rs-tag">' + T('예시 데이터', 'Illustrative data') + '</span></div>' +
            '<div class="rs-slider-row"><span>' + esc(crit[1]) + '</span>' +
            '<input type="range" class="rs-range" min="0" max="100" step="5" value="50" aria-label="' + esc(crit[0]) + T(' 가중치', ' weight') + '">' +
            '<span>' + esc(crit[0]) + '</span></div>' +
            '<p class="text-xs text-slate-500 -mt-2 mb-3 text-center" data-weights aria-live="polite"></p>' +
            '<div data-alts></div>' +
            '<div class="rs-legend"><span><i style="background:#059669"></i>' + esc(crit[0]) + '</span><span><i style="background:#84cc16"></i>' + esc(crit[1]) + '</span></div>' +
            '</div>';

        var range = el.querySelector('.rs-range');
        var wEl = el.querySelector('[data-weights]');
        var altsEl = el.querySelector('[data-alts]');
        altsEl.innerHTML = alts.map(function (a, i) {
            return '<div class="rs-alt" data-alt="' + i + '"><div class="rs-alt-head"><span>' + esc(L(a, 'name')) + '<span class="rs-win" hidden>' + T('선정', 'Selected') + '</span></span><span class="rs-alt-score"></span></div>' +
                '<div class="rs-bar"><span class="rs-bar-a"></span><span class="rs-bar-b"></span></div></div>';
        }).join('');

        function update() {
            var w = +range.value / 100;
            wEl.textContent = crit[0] + ' ' + Math.round(w * 100) + '% : ' + crit[1] + ' ' + Math.round((1 - w) * 100) + '%';
            var totals = alts.map(function (a) {
                var s = a.scores || [0, 0];
                return { a: w * (+s[0] || 0), b: (1 - w) * (+s[1] || 0) };
            });
            var best = 0;
            totals.forEach(function (t, i) { if (t.a + t.b > totals[best].a + totals[best].b) best = i; });
            altsEl.querySelectorAll('.rs-alt').forEach(function (row, i) {
                var t = totals[i];
                row.classList.toggle('is-winner', i === best);
                row.querySelector('.rs-win').hidden = i !== best;
                row.querySelector('.rs-alt-score').textContent = (t.a + t.b).toFixed(1);
                row.querySelector('.rs-bar-a').style.width = t.a + '%';
                row.querySelector('.rs-bar-b').style.width = t.b + '%';
            });
        }
        range.addEventListener('input', update);
        update();
    }

    /* ---------------- 4. 관련 논문 ---------------- */
    function renderPubs(el, res) {
        var list = relatedPubs(res);
        var rowEl = document.getElementById('rs-pubs-row');
        if (!list.length) { el.innerHTML = ''; if (rowEl) rowEl.hidden = true; return; }
        if (rowEl) rowEl.querySelector('.rs-row-title').insertAdjacentHTML('beforeend', ' <span class="rs-row-count">' + list.length + '</span>');
        var LIMIT = 5;
        function draw(all) {
            var shown = all ? list : list.slice(0, LIMIT);
            el.innerHTML =
                '<div class="rs-pubs">' +
                shown.map(function (p) {
                    return '<button type="button" class="rs-pub" data-title="' + esc(p.title) + '" data-year="' + esc(p.year) + '">' +
                        '<span class="rs-pub-year">' + esc(p.year) + '</span>' +
                        '<span class="rs-pub-title">' + esc(p.title) + '<span class="rs-pub-venue">' + esc(String(p.journal || '').split('(')[0].trim()) + '</span></span></button>';
                }).join('') +
                (list.length > LIMIT ? '<button type="button" class="rs-btn mt-3" data-more>' + (all ? T('접기', 'Show less') : T('더 보기', 'Show more') + ' (+' + (list.length - LIMIT) + ')') + '</button>' : '') +
                '</div>';
            el.querySelectorAll('.rs-pub').forEach(function (b) {
                b.addEventListener('click', function () {
                    if (typeof window.openPublication === 'function') window.openPublication(b.getAttribute('data-title'), b.getAttribute('data-year'));
                });
            });
            var more = el.querySelector('[data-more]');
            if (more) more.addEventListener('click', function () { draw(!all); });
        }
        draw(false);
    }

    /* ---------------- 시작 ---------------- */
    try {
        buildVenn();
        buildTabs();
        selectResearch(0);
        selectDomain(-1);
        app.hidden = false;
        if (staticEl) staticEl.hidden = true;
        document.dispatchEvent(new CustomEvent('research:ready'));
        document.addEventListener('lang:change', function () {
            var keepDomain = activeDomain;
            buildVenn();
            buildTabs();
            selectResearch(currentIndex);
            selectDomain(keepDomain);
        });
    } catch (err) {
        // 오류가 나면 정적 버전을 그대로 보여줍니다.
        app.hidden = true;
        if (staticEl) staticEl.hidden = false;
        if (window.console) console.error('[research] ', err);
    }
})();
