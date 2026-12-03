// ============================================================
//  عامل خدمة «مزيل همسة» — بيوصّل التحديثات تلقائيًا للي
//  ثبّتوا التطبيق: أي نسخة جديدة بتتفعّل على طول وبتشيل
//  الكاش القديم، والتطبيق بيفتح حتى لو النت قطع.
//  رقم الكاش بيزيد مع كل تحديث بننشره (نفس رقم نسخة التطبيق).
// ============================================================
var CACHE = 'muzil-hamsa-v38';
// كاشات الموديلات الكبيرة بتفضل زي ما هي — مش بتتمسح مع التحديثات أبدًا
var KEEP = ['htdemucs-model-v1', 'spleeter-2stems-v1'];
var PAGE_KEY = '__mzil_page__';
var CORE = ['manifest.json', 'icon-192.png', 'icon-512.png', 'icon-180.png', 'icon-maskable-512.png'];

// النسخة الجديدة بتتفعّل فورًا من غير ما تستنى قفل التطبيق
self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(CORE.map(function (u) {
        return fetch(u, { cache: 'no-store' }).then(function (r) {
          if (r && r.ok) return c.put(u, r);
        }).catch(function () {});
      }));
    }).catch(function () {})
  );
});

// أول ما النسخة الجديدة تشتغل: بنمسح كاش أي نسخة قديمة وبنستلم الصفحة
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE && KEEP.indexOf(k) === -1) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

// الصفحة بتقولنا «فعّل الجديد دلوقتي» أول ما التحديث يجهز
self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  // أي حاجة من بره موقع التطبيق (المكتبات والموديلات) بتعدّي زي ما هي
  if (url.origin !== self.location.origin) return;

  var isPage = req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/');
  if (isPage) {
    // الصفحة نفسها: الشبكة الأول دايمًا عشان أحدث نسخة توصل،
    // والكاش احتياطي بس لو النت قطع
    e.respondWith(
      fetch(req).then(function (r) {
        if (r && r.ok) {
          var copy = r.clone();
          caches.open(CACHE).then(function (c) { c.put(PAGE_KEY, copy); }).catch(function () {});
        }
        return r;
      }).catch(function () {
        return caches.match(PAGE_KEY).then(function (hit) {
          return hit || Response.error();
        });
      })
    );
    return;
  }

  // باقي ملفات التطبيق (الأيقونات والمانيفست): من الكاش على طول
  // مع تحديثها في الخلفية للمرة الجاية
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(req).then(function (r) {
        if (r && r.ok) {
          var copy = r.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
        }
        return r;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
