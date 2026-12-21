# 서버 연결형 AI 켜기

사이트에는 이미 이용자 기기에서 돌아가는 AI가 있습니다. 더 정확한 답변이 필요하면 이 서버를 연결합니다. **AI 이용료는 운영자가 냅니다.**

준비물: Cloudflare 계정, Claude Console(platform.claude.com) 계정과 결제 수단, Node.js

1. 이 폴더(`server`)에서 `npx wrangler login`
2. `npx wrangler kv namespace create USAGE` 를 실행하고, 나온 `id`를 `wrangler.jsonc`에 넣습니다.
3. `npx wrangler deploy` 를 실행하고, 나온 `https://honso-ai.….workers.dev` 주소를 적어 둡니다.
4. `npx wrangler secret put ANTHROPIC_API_KEY` 를 실행하고 API 키를 붙여 넣습니다. **키를 채팅이나 GitHub 파일에 적지 마십시오.**
5. `js/config.js`의 `AI_SERVER`에 3번 주소를 넣고 GitHub에 올립니다.

반드시 할 일

- Claude Console에서 **월 사용 한도**를 설정합니다. 이 서버의 하루 100회 제한은 동시에 요청이 몰리면 조금 넘을 수 있으므로 한도가 최종 안전장치입니다.
- 이용자의 글이 AI 회사로 전송되므로 개인정보 처리방침을 만들어 사이트에 연결합니다.
- 돈을 받거나 광고를 붙이기 전에 변호사법 검토를 받습니다.
