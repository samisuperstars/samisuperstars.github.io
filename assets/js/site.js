/* =========================================================
   사이트 전체 인터랙션
   - 언어 전환(KO/EN), 스크롤 진행 막대, 맨 위로 버튼, 나타나기 효과,
     숫자 카운트, 연도별 논문 그래프, 이메일 복사, 홈 이미지 기울기
   - 내용 수정은 _data/portfolio.yml 에서 하세요. 이 파일은 평소 고칠 필요가 없습니다.
   ========================================================= */
(function () {
    'use strict';
    var root = document.documentElement;
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    root.classList.add('js');

    /* ---------- 1. 언어 전환 (KO / EN) ---------- */
    function getLang() { return root.getAttribute('data-lang') === 'en' ? 'en' : 'ko'; }
    window.getSiteLang = getLang;

    // data-en-aria-label / data-en-placeholder 가 있는 요소는 영문일 때 해당 값으로 바꿈
    var swapAttrs = ['aria-label', 'placeholder', 'title'];
    function applyAttrs(lang) {
        swapAttrs.forEach(function (attr) {
            document.querySelectorAll('[data-en-' + attr + ']').forEach(function (el) {
                if (!el.hasAttribute('data-ko-' + attr)) el.setAttribute('data-ko-' + attr, el.getAttribute(attr) || '');
                el.setAttribute(attr, el.getAttribute(lang === 'en' ? 'data-en-' + attr : 'data-ko-' + attr));
            });
        });
    }

    function setLang(lang, silent) {
        lang = lang === 'en' ? 'en' : 'ko';
        root.setAttribute('data-lang', lang);
        root.lang = lang;
        try { localStorage.setItem('site-lang', lang); } catch (e) {}
        document.querySelectorAll('[data-lang-btn]').forEach(function (b) {
            b.setAttribute('aria-pressed', b.getAttribute('data-lang-btn') === lang ? 'true' : 'false');
        });
        applyAttrs(lang);
        if (!silent) {
            document.dispatchEvent(new CustomEvent('lang:change', { detail: lang }));
            toast(lang === 'en' ? 'Switched to English' : '한국어로 전환했습니다');
        }
    }
    window.setSiteLang = setLang;
    document.querySelectorAll('[data-lang-btn]').forEach(function (b) {
        b.addEventListener('click', function (e) {
            e.stopPropagation();
            if (b.getAttribute('data-lang-btn') !== getLang()) setLang(b.getAttribute('data-lang-btn'));
        });
    });
    setLang(getLang(), true);

    /* ---------- 2. 토스트 메시지 ---------- */
    var toastEl = document.getElementById('toast');
    var toastTimer;
    function toast(msg) {
        if (!toastEl) return;
        toastEl.textContent = msg;
        toastEl.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { toastEl.classList.remove('is-visible'); }, 1800);
    }
    window.siteToast = toast;

    /* ---------- 3. 스크롤 진행 막대 + 맨 위로 ---------- */
    var bar = document.getElementById('scroll-progress-bar');
    var toTop = document.getElementById('to-top');
    var ticking = false;
    function onScroll() {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(function () {
            var max = document.documentElement.scrollHeight - window.innerHeight;
            var y = window.pageYOffset;
            if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? y / max : 0) + ')';
            if (toTop) toTop.classList.toggle('is-visible', y > 480);
            ticking = false;
        });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    if (toTop) toTop.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
    onScroll();

    /* ---------- 4. 스크롤하면 나타나기 + 숫자 카운트 ---------- */
    function countUp(el) {
        var target = parseInt(el.getAttribute('data-count'), 10) || 0;
        if (reduceMotion || target === 0) { el.textContent = target; return; }
        var start = null, dur = 1100;
        function step(t) {
            if (!start) start = t;
            var p = Math.min((t - start) / dur, 1);
            el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
            if (p < 1) requestAnimationFrame(step);
        }
        el.textContent = '0';
        requestAnimationFrame(step);
    }

    var revealEls = document.querySelectorAll('[data-reveal]');
    if ('IntersectionObserver' in window && !reduceMotion) {
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (en) {
                if (!en.isIntersecting) return;
                var el = en.target;
                // 같은 줄의 카드들이 차례로 나타나도록 약간씩 지연
                var siblings = el.parentElement ? Array.prototype.filter.call(el.parentElement.children, function (c) { return c.hasAttribute('data-reveal'); }) : [];
                var i = Math.max(0, siblings.indexOf(el));
                el.style.transitionDelay = Math.min(i, 4) * 50 + 'ms';
                el.classList.add('is-revealed');
                var num = el.querySelector('[data-count]');
                if (num) countUp(num);
                io.unobserve(el);
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
        revealEls.forEach(function (el) { io.observe(el); });
    } else {
        revealEls.forEach(function (el) { el.classList.add('is-revealed'); });
    }

    /* ---------- 5. 홈 이미지 기울기 (마우스 따라) ---------- */
    var heroImg = document.querySelector('#home .rounded-2xl.overflow-hidden');
    if (heroImg && !reduceMotion && window.matchMedia('(hover: hover)').matches) {
        heroImg.classList.add('tilt');
        heroImg.addEventListener('mousemove', function (e) {
            var r = heroImg.getBoundingClientRect();
            var x = (e.clientX - r.left) / r.width - 0.5;
            var y = (e.clientY - r.top) / r.height - 0.5;
            heroImg.style.transform = 'perspective(1000px) rotateY(' + (x * 4) + 'deg) rotateX(' + (-y * 4) + 'deg)';
        });
        heroImg.addEventListener('mouseleave', function () { heroImg.style.transform = ''; });
    }

    /* ---------- 5-a. About 사진: 마우스를 따라 기울기 + 빛 + 뒤 패턴 반대 이동 ---------- */
    var ap = document.getElementById('about-photo');
    if (ap && !reduceMotion && window.matchMedia('(hover: hover)').matches) {
        var tilt = ap.querySelector('.about-photo-tilt');
        var back = ap.querySelector('.about-photo-back');
        var raf = null;
        ap.addEventListener('pointermove', function (e) {
            var r = ap.getBoundingClientRect();
            var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
            if (raf) cancelAnimationFrame(raf);
            raf = requestAnimationFrame(function () {
                ap.classList.add('is-active');
                tilt.style.transform = 'rotateY(' + ((x - .5) * 12) + 'deg) rotateX(' + ((.5 - y) * 12) + 'deg) scale(1.02)';
                back.style.transform = 'translate(' + (14 - (x - .5) * 16) + 'px, ' + (14 - (y - .5) * 16) + 'px)';
                tilt.style.setProperty('--mx', (x * 100) + '%');
                tilt.style.setProperty('--my', (y * 100) + '%');
            });
        });
        ap.addEventListener('pointerleave', function () {
            if (raf) cancelAnimationFrame(raf);
            ap.classList.remove('is-active');
            tilt.style.transform = '';
            back.style.transform = '';
        });
    }

    /* ---------- 5-b. 홈 그림: 라벨에 마우스를 올리면 해당 분야 원 강조 ---------- */
    var hv = document.getElementById('hero-visual');
    if (hv) {
        hv.querySelectorAll('.hv-chip').forEach(function (chip) {
            var cls = 'hl-' + chip.getAttribute('data-domain');
            chip.addEventListener('mouseenter', function () { hv.classList.add(cls); });
            chip.addEventListener('mouseleave', function () { hv.classList.remove(cls); });
            chip.addEventListener('focus', function () { hv.classList.add(cls); });
            chip.addEventListener('blur', function () { hv.classList.remove(cls); });
        });
    }

    /* ---------- 6. Research 탭으로 바로 이동 ---------- */
    window.openResearch = function (i) {
        if (typeof window.selectResearchTopic === 'function') window.selectResearchTopic(i);
        else if (typeof showPage === 'function') showPage('research');
    };

    /* ---------- 7. 연도별 논문 그래프 ---------- */
    var chart = document.getElementById('pub-year-chart');
    if (chart) {
        var counts = {};
        document.querySelectorAll('.pub-item').forEach(function (it) {
            var y = it.getAttribute('data-year');
            if (y) counts[y] = (counts[y] || 0) + 1;
        });
        var years = Object.keys(counts).sort();
        if (years.length) {
            // 중간에 비어 있는 연도도 0으로 표시
            var first = +years[0], last = +years[years.length - 1], all = [];
            for (var y = first; y <= last; y++) all.push(String(y));
            var max = Math.max.apply(null, all.map(function (y) { return counts[y] || 0; }));
            chart.innerHTML = all.map(function (y) {
                var n = counts[y] || 0;
                return '<button type="button" class="pub-year-bar" data-year="' + y + '" aria-pressed="false" ' + (n ? '' : 'disabled ') +
                    'aria-label="' + y + ': ' + n + '"><span class="num">' + n + '</span><span class="bar" data-h="' + (n / max * 70) + '" style="height:' + (n / max * 70) + 'px"></span><span class="yr">\u2019' + y.slice(2) + '</span></button>';
            }).join('');
            chart.querySelectorAll('.pub-year-bar').forEach(function (b) {
                b.addEventListener('click', function () {
                    if (typeof setPubYear === 'function') setPubYear(b.getAttribute('data-year'));
                });
            });
            var grow = function () {
                chart.querySelectorAll('.bar').forEach(function (b) { b.style.transform = 'scaleY(1)'; });
            };
            // Publications 페이지가 보일 때 막대가 자라나도록
            if (document.getElementById('publications').classList.contains('active')) grow();
            document.addEventListener('page:shown', function (e) {
                if (e.detail !== 'publications') return;
                chart.querySelectorAll('.bar').forEach(function (b) { b.style.transform = 'scaleY(0)'; });
                setTimeout(grow, reduceMotion ? 0 : 120);
            });
            document.addEventListener('pubs:filtered', function (e) {
                var yr = e.detail && e.detail.year;
                chart.classList.toggle('has-year', !!yr);
                chart.querySelectorAll('.pub-year-bar').forEach(function (b) {
                    b.setAttribute('aria-pressed', b.getAttribute('data-year') === yr ? 'true' : 'false');
                });
            });
        }
    }

    /* ---------- 8. 이메일 복사 ---------- */
    document.querySelectorAll('[data-copy]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            var text = btn.getAttribute('data-copy');
            var done = function () { toast(getLang() === 'en' ? 'Email address copied' : '이메일 주소를 복사했습니다'); };
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(done, function () { window.prompt('', text); });
            } else {
                window.prompt('', text);
            }
        });
    });
})();
