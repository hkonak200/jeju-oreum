/* ──────────────────────────────────────────────────────────
   가당오당 · AI 연결 설정 (이 파일 한 곳에서만 바꿔요)
   ──────────────────────────────────────────────────────────
   (이 파일은 견본이에요. 복사해서 config.js 로 이름을 바꿔 쓰세요. config.js 는 .gitignore 로 GitHub에 올라가지 않아요.)
   지금은 provider: 'none' (연결 안 함) 이라서 AI를 부르지 않고
   규칙 추천(docs/추천규칙.md)만 보여 줘요.

   provider 값
     'none' : 연결 안 함 (기본값)
     'http' : 내 서버(endpoint)로 요청을 보내요. docs/AI연결구조.md 참고
     'mock' : 서버 없이 화면만 시험하는 가짜 AI (규칙 추천으로 답을 만들어요)

   ⚠ API 키는 절대 이 파일에 넣지 마세요. 이 파일은 브라우저에 그대로 공개돼요.
     키는 endpoint 쪽 서버에만 두고, 서버가 AI에게 대신 요청해요.
*/
window.GAEDANG_CONFIG = {
  ai: {
    provider: 'none',
    endpoint: '',                         // 예: 'https://내-서버.example.com/api/recommend'
    systemPromptPath: 'prompts/system-prompt.md',  // 매번 똑같이 보낼 고정 지시
    timeoutMs: 15000,                     // 이 시간 안에 답이 없으면 규칙 추천으로 바꿔요
    autoAsk: false,                       // true면 결과 화면이 열릴 때 바로 물어봐요 (기본: 버튼을 눌러야 물어요)
    pickCount: 3                          // 추천 곳 수 (답 형식과 맞춰야 해요)
  }
};
