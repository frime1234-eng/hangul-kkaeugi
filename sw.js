// sw.js — 한글 깨우기 서비스 워커 (앱 셸 + 오디오 전체 오프라인 캐시)
//
// 캐시 대상: 이 앱의 정적 파일 전부
//   index.html, manifest.json, 아이콘 3종, audio/*.mp3 114개 (letter 40 · guide 25 · syl 24 · word 12 · sent 8 · phrase 5)
//   → 상대 경로 './' 로 저장하므로 저장소가 어느 주소에 올라가도 그 하위 경로(scope) 안에서만 동작한다.
// 캐시하지 않음: 이 앱 범위 밖 요청 · 다른 출처 요청 · GET 이외의 요청.
// 정책:
//   · install  — APP_SHELL 전체를 미리 받아 캐시 (오프라인에서도 모든 단계와 소리가 열린다)
//   · activate — 예전 버전 캐시는 정리
//   · fetch    — 페이지 이동은 네트워크 우선(실패 시 캐시된 index.html),
//                정적 파일은 캐시 우선 + 뒤에서 갱신(stale-while-revalidate)

const CACHE_VERSION = 'v1.2.0';
const CACHE_NAME = `hangul-kkaeugi-shell-${CACHE_VERSION}`;
const SCOPE_URL = new URL('./', self.location.href);

const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './audio/guide_01.mp3',
  './audio/guide_02.mp3',
  './audio/guide_03.mp3',
  './audio/guide_04.mp3',
  './audio/guide_05.mp3',
  './audio/guide_06.mp3',
  './audio/guide_07.mp3',
  './audio/guide_08.mp3',
  './audio/guide_09.mp3',
  './audio/guide_10.mp3',
  './audio/guide_11.mp3',
  './audio/guide_12.mp3',
  './audio/guide_13.mp3',
  './audio/guide_14.mp3',
  './audio/guide_15.mp3',
  './audio/guide_16.mp3',
  './audio/guide_17.mp3',
  './audio/guide_18.mp3',
  './audio/guide_19.mp3',
  './audio/guide_20.mp3',
  './audio/guide_21.mp3',
  './audio/guide_22.mp3',
  './audio/guide_23.mp3',
  './audio/guide_24.mp3',
  './audio/guide_25.mp3',
  './audio/letter_01.mp3',
  './audio/letter_02.mp3',
  './audio/letter_03.mp3',
  './audio/letter_04.mp3',
  './audio/letter_05.mp3',
  './audio/letter_06.mp3',
  './audio/letter_07.mp3',
  './audio/letter_08.mp3',
  './audio/letter_09.mp3',
  './audio/letter_10.mp3',
  './audio/letter_11.mp3',
  './audio/letter_12.mp3',
  './audio/letter_13.mp3',
  './audio/letter_14.mp3',
  './audio/letter_15.mp3',
  './audio/letter_16.mp3',
  './audio/letter_17.mp3',
  './audio/letter_18.mp3',
  './audio/letter_19.mp3',
  './audio/letter_20.mp3',
  './audio/letter_21.mp3',
  './audio/letter_22.mp3',
  './audio/letter_23.mp3',
  './audio/letter_24.mp3',
  './audio/letter_25.mp3',
  './audio/letter_26.mp3',
  './audio/letter_27.mp3',
  './audio/letter_28.mp3',
  './audio/letter_29.mp3',
  './audio/letter_30.mp3',
  './audio/letter_31.mp3',
  './audio/letter_32.mp3',
  './audio/letter_33.mp3',
  './audio/letter_34.mp3',
  './audio/letter_35.mp3',
  './audio/letter_36.mp3',
  './audio/letter_37.mp3',
  './audio/letter_38.mp3',
  './audio/letter_39.mp3',
  './audio/letter_40.mp3',
  './audio/phrase_1_well.mp3',
  './audio/phrase_2_sticker.mp3',
  './audio/phrase_3_oops.mp3',
  './audio/phrase_4_reward.mp3',
  './audio/phrase_5_hello.mp3',
  './audio/sent_01.mp3',
  './audio/sent_02.mp3',
  './audio/sent_03.mp3',
  './audio/sent_04.mp3',
  './audio/sent_05.mp3',
  './audio/sent_06.mp3',
  './audio/sent_07.mp3',
  './audio/sent_08.mp3',
  './audio/syl_01.mp3',
  './audio/syl_02.mp3',
  './audio/syl_03.mp3',
  './audio/syl_04.mp3',
  './audio/syl_05.mp3',
  './audio/syl_06.mp3',
  './audio/syl_07.mp3',
  './audio/syl_08.mp3',
  './audio/syl_09.mp3',
  './audio/syl_10.mp3',
  './audio/syl_11.mp3',
  './audio/syl_12.mp3',
  './audio/syl_13.mp3',
  './audio/syl_14.mp3',
  './audio/syl_15.mp3',
  './audio/syl_16.mp3',
  './audio/syl_17.mp3',
  './audio/syl_18.mp3',
  './audio/syl_19.mp3',
  './audio/syl_20.mp3',
  './audio/syl_21.mp3',
  './audio/syl_22.mp3',
  './audio/syl_23.mp3',
  './audio/syl_24.mp3',
  './audio/word_01.mp3',
  './audio/word_02.mp3',
  './audio/word_03.mp3',
  './audio/word_04.mp3',
  './audio/word_05.mp3',
  './audio/word_06.mp3',
  './audio/word_07.mp3',
  './audio/word_08.mp3',
  './audio/word_09.mp3',
  './audio/word_10.mp3',
  './audio/word_11.mp3',
  './audio/word_12.mp3',
];

// 이 앱 셸 목록에 있는 URL 만 캐시에 쓴다
const SHELL_URLS = new Set(APP_SHELL.map((p) => new URL(p, self.location.href).href));
const isShellUrl = (u) => SHELL_URLS.has(u.origin + u.pathname);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }

  // 1) 다른 출처·이 앱 범위 밖은 서비스 워커가 관여하지 않는다
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf(SCOPE_URL.pathname) !== 0) return;

  // 2) 페이지 이동(navigation): 네트워크 우선, 오프라인이면 캐시된 index.html
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('./index.html').then((cached) => cached || caches.match('./')))
    );
    return;
  }

  // 3) 정적 파일(아이콘·오디오 등): 캐시 우선 + 백그라운드 갱신
  //    네트워크 응답을 캐시에 쓰는 것은 APP_SHELL 목록의 URL 일 때만
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === 'basic' && isShellUrl(url)) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached || Response.error());
      return cached || network;
    })
  );
});
