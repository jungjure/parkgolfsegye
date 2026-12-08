// 간편 로그인(카카오·네이버·구글) 단추 (2026-11-26)
// 2026-11-29 사용자 "카카오로 시작하기 네이버 구글로 시작하기를 누르면 별도의 입력없이 바로 로그인이 되도록 해 지역 전화번호 물어보지말게하고 지워줘":
//   로그인 뒤 지역·휴대폰·별명·동의를 묻던 창을 지움. 동의는 단추 아래 안내 문구로 받고, 첫 로그인 때 동의 일시만 자동 저장.
//   별명은 카카오·네이버·구글이 주는 이름(없으면 '회원' + 6자). 지역·휴대폰은 마이페이지에서 원하면 직접 적음.
// 불러오는 곳: app.js 끝에서 모든 화면에 자동으로 넣음. 글꼴은 부모(Pretendard)를 그대로 씀.
(function(){
  if (window.__pgsSocial) return; window.__pgsSocial = 1;
  var KAKAO_REST = '37a816e2fd44b04bb2f29b65e243b448';          // 카카오 REST 키 (인가 주소에 원래 드러나는 공개 값)
  var NAVER_ID = '6k3CxRUrmkKprj09zDMH';            // 네이버 로그인 Client ID (공개 값)
  var FN = 'https://rzteighnvqroxuqqwhov.supabase.co/functions/v1/social-login';
  var ORIGIN = location.origin.indexOf('parkgolfsegye.co.kr') > -1 ? location.origin : 'https://parkgolfsegye.co.kr';
  var REDIRECT = ORIGIN + '/oauth.html';
  var root = document.body.getAttribute('data-root') || '';
  var page = document.body.getAttribute('data-page') || '';

  function css(){
    if (document.getElementById('pgs-social-css')) return;
    var s = document.createElement('style'); s.id = 'pgs-social-css';
    s.textContent = '.sns-box{max-width:420px;margin-top:14px}.sns-or{display:flex;align-items:center;gap:10px;color:var(--sub,#666);font-size:13px;margin:4px 0 10px}.sns-or:before,.sns-or:after{content:"";flex:1;height:1px;background:var(--line,#ddd)}'
      + '.sbtn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:46px;border-radius:8px;border:1px solid transparent;font:inherit;font-size:16px;font-weight:700;cursor:pointer;margin-bottom:8px}'
      + '.sbtn svg{width:20px;height:20px;flex:none}.sbtn.kakao{background:#FEE500;color:#191919}.sbtn.naver{background:#03C75A;color:#fff}.sbtn.google{background:#fff;color:#1f1f1f;border-color:#dadce0}'
      + '.sns-note{font-size:12px;color:var(--sub,#666);line-height:1.5;margin:4px 0 0}'
      + '#pgs-pp{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px}'
      + '#pgs-pp .pp{background:#fff;border-radius:12px;max-width:420px;width:100%;padding:22px 20px;box-shadow:0 10px 30px rgba(0,0,0,.25);max-height:92vh;overflow:auto;box-sizing:border-box}'
      + '#pgs-pp h2{margin:0 0 6px;font-size:20px}#pgs-pp p{margin:0 0 14px;font-size:14px;color:var(--sub,#555);line-height:1.6}'
      + '#pgs-pp label{display:block;font-size:14px;margin-bottom:10px}#pgs-pp input[type=text],#pgs-pp select{width:100%;box-sizing:border-box;height:42px;border:1px solid var(--line,#ccc);border-radius:8px;padding:0 10px;font:inherit;font-size:15px;margin-top:4px;background:#fff}'
      + '#pgs-pp .two{display:flex;gap:8px}#pgs-pp .two select{flex:1;min-width:0}#pgs-pp .ck{display:flex;align-items:flex-start;gap:6px;font-size:14px}#pgs-pp .ck input{margin-top:3px}'
      + '#pgs-pp .acts{display:flex;gap:8px;margin-top:14px}#pgs-pp .acts button{flex:1;height:44px;border-radius:8px;font:inherit;font-size:15px;font-weight:700;cursor:pointer;border:1px solid var(--line,#ccc);background:#fff;color:#1a1a1a}#pgs-pp .acts .ok{background:var(--main,#0b5d3b);color:#fff;border-color:transparent}'
      + '#pgs-pp .msg{font-size:13px;color:#c62828;min-height:18px;margin:6px 0 0}';
    document.head.appendChild(s);
  }
  var ICON = {
    kakao: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#191919" d="M12 3C6.48 3 2 6.55 2 10.93c0 2.83 1.88 5.31 4.71 6.71l-1.2 4.36c-.1.38.33.68.66.46l5.2-3.45c.21.02.42.03.63.03 5.52 0 10-3.55 10-7.93S17.52 3 12 3z"/></svg>',
    naver: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M15.56 12.84 8.17 2H2v20h6.44V11.16L15.83 22H22V2h-6.44z"/></svg>',
    google: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.27c0-.82-.07-1.6-.2-2.36H12v4.47h6.45a5.5 5.5 0 0 1-2.39 3.62v3h3.86c2.26-2.09 3.58-5.17 3.58-8.73z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.86-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.29v3.1A11.99 11.99 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.27 14.29A7.2 7.2 0 0 1 4.89 12c0-.79.14-1.56.38-2.29V6.6H1.29A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.29 5.4l3.98-3.11z"/><path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.43-3.43C17.94 1.19 15.23 0 12 0 7.31 0 3.26 2.69 1.29 6.6l3.98 3.11C6.22 6.86 8.87 4.75 12 4.75z"/></svg>'
  };
  function rand(){ var a = new Uint8Array(12); crypto.getRandomValues(a); return Array.prototype.map.call(a, function(x){ return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function safeNext(n){ return n && /^(admin\/)?[\w\-]+\.html(\?[\w=&%\-]*)?$/.test(n) ? n : 'index.html'; }

  // 1) 로그인·회원가입 화면에 간편 로그인 단추
  function buttons(){
    var host = document.getElementById('social-login');
    if (!host) return;
    css();
    host.className = 'sns-box';
    host.innerHTML = '<div class="sns-or">간편 로그인</div>'
      + '<button type="button" class="sbtn kakao" data-p="kakao">' + ICON.kakao + '카카오로 시작하기</button>'
      + '<button type="button" class="sbtn naver" data-p="naver">' + ICON.naver + '네이버로 시작하기</button>'
      + '<button type="button" class="sbtn google" data-p="google">' + ICON.google + '구글로 시작하기</button>'
      + '<p class="sns-note">따로 입력할 것 없이 바로 로그인됩니다. 처음이시면 자동으로 회원가입이 되며, 시작하면 <a href="' + root + 'terms.html">이용약관</a>과 <a href="' + root + 'privacy.html">개인정보처리방침</a>에 동의하고 만 14세 이상임을 확인한 것으로 봅니다.</p>';
    host.addEventListener('click', function(e){
      var b = e.target.closest('.sbtn'); if (!b) return;
      start(b.getAttribute('data-p'));
    });
  }
  async function start(p){
    var next = safeNext(new URLSearchParams(location.search).get('next'));
    var st = p.charAt(0) + rand();
    sessionStorage.setItem('pgs_oauth', JSON.stringify({ p: p, st: st, next: next }));
    if (p === 'kakao') {
      location.href = 'https://kauth.kakao.com/oauth/authorize?response_type=code&client_id=' + KAKAO_REST + '&redirect_uri=' + encodeURIComponent(REDIRECT) + '&state=' + st + '&scope=profile_nickname';
    } else if (p === 'naver') {
      location.href = 'https://nid.naver.com/oauth2.0/authorize?response_type=code&client_id=' + NAVER_ID + '&redirect_uri=' + encodeURIComponent(REDIRECT) + '&state=' + st;
    } else if (p === 'google') {
      var r = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: REDIRECT + '?p=google', queryParams: { prompt: 'select_account' } } });
      if (r.error) alert('구글 로그인을 시작하지 못했습니다. 잠시 뒤 다시 해 주세요.');
    }
  }

  // 2) oauth.html: 돌아온 코드로 로그인 마무리
  async function callback(){
    var box = document.getElementById('oauth-msg');
    function say(t, err){ if (box) { box.textContent = t; box.className = 'form-msg' + (err ? ' err' : ''); } }
    var q = new URLSearchParams(location.search);
    var saved = {}; try { saved = JSON.parse(sessionStorage.getItem('pgs_oauth') || '{}'); } catch (e) {}
    var next = safeNext(saved.next);
    if (q.get('error')) { say('로그인이 취소되었습니다. 로그인 화면에서 다시 시도해 주세요.', true); return; }
    try {
      if (saved.p === 'kakao' || saved.p === 'naver') {
        if (!q.get('code') || q.get('state') !== saved.st) { say('로그인 정보가 맞지 않습니다. 로그인 화면에서 다시 시도해 주세요.', true); return; }
        say('로그인하는 중입니다...');
        var C = window.PGS_CONFIG || {};
        var r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.SUPABASE_ANON_KEY }, body: JSON.stringify({ provider: saved.p, code: q.get('code'), state: q.get('state'), redirect_uri: REDIRECT }) });
        var j = await r.json();
        if (!j.token_hash) { say('로그인하지 못했습니다. 잠시 뒤 다시 시도해 주세요.', true); return; }
        var v = await sb.auth.verifyOtp({ token_hash: j.token_hash, type: 'email' });
        if (v.error) v = await sb.auth.verifyOtp({ token_hash: j.token_hash, type: 'magiclink' });
        if (v.error) { say('로그인하지 못했습니다. 잠시 뒤 다시 시도해 주세요.', true); return; }
      } else {
        // 구글: Supabase가 주소에 담아 준 정보로 로그인됨
        if (q.get('code')) { try { await sb.auth.exchangeCodeForSession(q.get('code')); } catch (e) {} }
        var s = null;
        for (var i = 0; i < 20 && !s; i++) { s = (await sb.auth.getSession()).data.session; if (!s) await new Promise(function(ok){ setTimeout(ok, 300); }); }
        if (!s) { say('로그인하지 못했습니다. 로그인 화면에서 다시 시도해 주세요.', true); return; }
      }
      sessionStorage.removeItem('pgs_oauth');
      // 첫 간편 로그인: 단추 아래 안내로 받은 동의 일시만 저장 (따로 묻지 않음)
      try { var ss = (await sb.auth.getSession()).data.session; if (ss) { var pr = await sb.from('profiles').select('agreed_at').eq('id', ss.user.id).maybeSingle(); if (pr.data && !pr.data.agreed_at) await sb.from('profiles').update({ agreed_at: new Date().toISOString() }).eq('id', ss.user.id); } } catch (e) {}
      say('로그인되었습니다. 이동합니다...');
      location.replace(root + next);
    } catch (e) { say('로그인 중 문제가 생겼습니다. 다시 시도해 주세요.', true); }
  }

  function go(){
    if (!window.sb) return;
    buttons();
    if (page === 'oauth') callback();   // 로그인 뒤 지역·휴대폰을 묻는 창은 2026-11-29 지움
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
