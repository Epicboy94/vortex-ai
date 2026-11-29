import Groq from 'groq-sdk';

let _groq: Groq | null = null;

export function getGroq(): Groq {
  if (_groq) return _groq;
  _groq = new Groq({
    apiKey: process.env.GROQ_API_KEY || 'missing-groq-api-key',
  });
  return _groq;
}

export const groq = new Proxy({} as Groq, {
  get(_target, prop) {
    const client = getGroq();
    const value = (client as unknown as Record<string | symbol, unknown>)[prop];
    if (typeof value === 'function') {
      return value.bind(client);
    }
    return value;
  },
});