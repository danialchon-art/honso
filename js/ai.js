// 사이트 자체 AI. (1) 이용자 기기에서 직접 돌아가는 공개 모델 (2) 운영자가 연결한 서버
const LOCAL_LIB = 'https://esm.run/@mlc-ai/web-llm@0.2.85';
const LOCAL_MODELS = {
  strong: { size: '약 2.3GB', memory: '그래픽 메모리 약 3.5GB', find: [/^Qwen3-4B-q4f16_1-MLC$/], find32: [/^Qwen3-4B-q4f32_1-MLC$/] },
};
const LOCAL_LIMIT = 2000; // 기기 내 모델이 한 번에 읽을 수 있는 글자 수(안내용)
// 작은 모델은 긴 지시를 따르지 못하므로 짧게 시킨다.
const LOCAL_ASK = { sort: '아래 글의 사실을 날짜순 번호 목록으로만 정리하세요.', other: '아래 주장에 대해 상대방이 할 만한 반박 3개를 번호로 쓰세요.', judge: '아래 사건에서 판사가 물을 만한 질문 5개를 번호로 쓰세요.', polish: '아래 글을 법원 서면에 맞는 존댓말로 고치세요. 고친 글만 쓰세요.' };
const localPrompt = (task, text) => `${LOCAL_ASK[task]} 글에 없는 사실, 판례, 법조문은 쓰지 마세요.\n\n${text}`;
// 같은 구절이 세 번 넘게 이어지면 고장 난 답변으로 본다.
function isLooping(t) { const x = t.replace(/\s+/g, ' '); if (x.length < 160) return false; const tail = x.slice(-40); return x.split(tail).length > 3; }
const stripThink = t => t.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trimStart();
const pickModel = (ids, m, f16) => { for (const re of f16 ? [...m.find, ...m.find32] : m.find32) { const id = ids.find(x => re.test(x)); if (id) return id; } return null; };

const localAI = {
  engine: null, ready: null,
  async support() {
    if (!globalThis.navigator?.gpu) return { ok: false, why: '이 브라우저는 기기 내 AI에 필요한 WebGPU를 지원하지 않습니다. 최신 크롬이나 엣지, 사파리 26 이상에서 열어 주십시오.' };
    try { const a = await navigator.gpu.requestAdapter(); return a ? { ok: true, f16: a.features.has('shader-f16') } : { ok: false, why: '이 기기의 그래픽 장치로는 기기 내 AI를 실행할 수 없습니다.' }; } catch { return { ok: false, why: '그래픽 장치를 확인하지 못했습니다.' }; }
  },
  async load(key, onProgress) {
    if (this.ready === key) return;
    const s = await this.support(); if (!s.ok) throw new Error(s.why);
    const lib = await import(LOCAL_LIB), id = pickModel(lib.prebuiltAppConfig.model_list.map(m => m.model_id), LOCAL_MODELS[key], s.f16);
    if (!id) throw new Error('이 기기에 맞는 모델을 찾지 못했습니다.');
    if (this.engine) { await this.engine.unload(); this.engine = null; this.ready = null; }
    this.engine = await lib.CreateMLCEngine(id, { initProgressCallback: r => onProgress(Math.max(0, Math.min(1, r.progress || 0))) });
    this.ready = key;
  },
  async ask(prompt, { onText, signal }) {
    let all = '', cut = false; const stop = () => this.engine.interruptGenerate(); signal.addEventListener('abort', stop);
    try {
      const st = await this.engine.chat.completions.create({ messages: [{ role: 'user', content: prompt }], stream: true, temperature: 0.2, max_tokens: 900, frequency_penalty: 0.4, extra_body: { enable_thinking: false } });
      for await (const c of st) { all += c.choices[0]?.delta?.content || ''; if (c.choices[0]?.finish_reason === 'length') cut = true; if (isLooping(all)) { stop(); throw Object.assign(new Error('AI가 같은 말을 되풀이해 답변을 버렸습니다. 사건 분석 결과를 이용하십시오.'), { shown: true }); } onText({ text: stripThink(all) || '검토하고 있습니다.' }); }
    } finally { signal.removeEventListener('abort', stop); }
    return { text: stripThink(all), truncated: cut };
  },
};

const serverAI = {
  // 지시문은 서버가 갖고 있고, 여기서는 작업 이름과 글만 보낸다.
  async ask(task, text, { onText, signal }) {
    const r = await fetch(AI_SERVER, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ task, text }), signal });
    if (!r.ok) throw Object.assign(new Error((await r.text()).slice(0, 200) || 'AI 서버가 응답하지 않습니다.'), { shown: true });
    let all = ''; const rd = r.body.getReader(), d = new TextDecoder();
    for (;;) { const { done, value } = await rd.read(); if (done) break; all += d.decode(value, { stream: true }); onText({ text: all }); }
    if (!all.trim()) throw Object.assign(new Error('AI가 답변을 만들지 못했습니다. 다시 요청하십시오.'), { shown: true });
    return { text: all, truncated: false };
  },
};

// 답변에 새로 생긴 날짜·금액을 찾는다. 입력에 없던 숫자는 AI가 지어냈을 수 있다.
function newFacts(input, output) {
  const dates = t => new Set([...t.matchAll(/(\d{4})\s*[.년\-/]\s*(\d{1,2})\s*[.월\-/]\s*(\d{1,2})/g)].map(m => `${+m[1]}. ${+m[2]}. ${+m[3]}.`));
  const sums = t => new Map([...t.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(억|천만|백만|만|천)?\s*원/g)].map(m => [Math.round(+m[1].replace(/,/g, '') * ({ 억: 1e8, 천만: 1e7, 백만: 1e6, 만: 1e4, 천: 1e3 }[m[2]] || 1)), m[0].trim()]));
  const a = dates(input), b = sums(input);
  return [...[...dates(output)].filter(x => !a.has(x)), ...[...sums(output)].filter(([n]) => !b.has(n)).map(([, s]) => s)];
}
if (typeof module !== 'undefined') module.exports = { isLooping, newFacts, stripThink, pickModel, LOCAL_MODELS };
