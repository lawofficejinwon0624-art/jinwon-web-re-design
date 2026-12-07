/* Existing Jinwon HQ service; no browser credentials or conversation storage. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JinwonAi = factory();
})(typeof window === 'object' ? window : this, function () {
  'use strict';
  const ORIGIN = 'https://jinwon-marketing-hq.vercel.app';
  const safeUrl = value => {
    try {
      const u = new URL(value);
      return u.protocol === 'https:' && !u.username && !u.password &&
        (u.hostname === 'www.jinwonlaw.co.kr' || u.hostname === 'accident.knia.or.kr' || u.hostname === 'searchadvisor.naver.com' || u.hostname === 'law.go.kr' || u.hostname.endsWith('.go.kr') || u.hostname === 'www.kca.go.kr') ? u.href : '';
    } catch { return ''; }
  };
  function normalize(data) {
    if (!data || !['ai', 'guidance'].includes(data.kind) || typeof data.answer !== 'string' || !data.answer.trim() || data.answer.length > 5000 || !Array.isArray(data.sources)) throw new Error('답변 형식을 확인하지 못했습니다. 공개 문답을 확인해 주세요.');
    return { kind: data.kind, answer: data.answer, followUp: typeof data.followUp === 'string' ? data.followUp.slice(0, 500) : '', needsConsultation: data.needsConsultation === true,
      sources: data.sources.slice(0, 6).filter(s => s && typeof s.title === 'string' && safeUrl(s.url)).map(s => ({ title: s.title.slice(0, 200), url: safeUrl(s.url), verifiedAt: typeof s.verifiedAt === 'string' ? s.verifiedAt.slice(0, 10) : '',
        references: (Array.isArray(s.references) ? s.references : []).slice(0, 6).filter(r => r && typeof r.title === 'string' && safeUrl(r.url)).map(r => ({ title: r.title.slice(0, 200), url: safeUrl(r.url) })) })) };
  }
  function createClient({ hostname, fetchImpl = (...args) => fetch(...args), requestId = () => crypto.randomUUID() } = {}) {
    const enabled = ['www.jinwonlaw.co.kr', 'jinwonlaw.co.kr'].includes(hostname);
    async function call(route, payload) {
      if (!enabled) throw new Error('실시간 답변은 진원 공식 홈페이지에서 이용해 주세요.');
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), payload ? 55000 : 10000);
      try {
        const response = await fetchImpl(ORIGIN + '/api/ai/' + route, { method: payload ? 'POST' : 'GET', credentials: 'omit', cache: 'no-store', signal: controller.signal,
          ...(payload ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) } : {}) });
        const data = await response.json();
        if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error.slice(0, 300) : 'AI 연결을 잠시 이용할 수 없습니다.');
        return data;
      } catch (error) {
        if (error.name === 'AbortError') throw new Error('답변이 지연되고 있습니다. 아래 공개 자료를 확인하거나 잠시 후 다시 이용해 주세요.');
        throw error;
      } finally { clearTimeout(timeout); }
    }
    return { enabled,
      status: async () => enabled ? (await call('status')).available === true : false,
      async ask({ question, history = [], topic, consent }) {
        if (consent !== true || !['traffic', 'industrial', 'insurance'].includes(topic) || typeof question !== 'string' || !question.trim() || question.length > 1000) throw new Error('AI 이용 안내와 질문을 확인해 주세요.');
        if (/\d{6}[-\s]?[1-8]\d{6}|01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(question)) throw new Error('연락처·이메일·주민등록번호 등 개인정보는 제외해 주세요.');
        const prior = history.slice(-18).map(m => ({ role: m.role, content: String(m.content).slice(0, 2500) }));
        while (prior.length && prior.reduce((n, m) => n + m.content.length, question.length) > 10000) prior.splice(0, 2);
        if (prior.length % 2 || prior.some((m, i) => m.role !== (i % 2 ? 'assistant' : 'user'))) throw new Error('새 대화를 시작해 주세요.');
        return normalize(await call('chat', { requestId: requestId(), consent: true, topic, messages: [...prior, { role: 'user', content: question.trim() }] }));
      }
    };
  }
  return { createClient, normalize, safeUrl };
});
