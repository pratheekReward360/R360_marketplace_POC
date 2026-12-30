'use client';

import { create } from 'zustand';
import { aha, isApiError, stream } from '@edge/api';

/**
 * Live AHA! conversations. The stream runs here, outside React, so a reply keeps streaming when the
 * customer opens a deep link or another AHA! screen and comes back.
 */

export interface LiveConvo {
  id: string;
  title: string;
  topic: aha.Topic;
  messages: aha.Message[];
  streaming: boolean;
  /** When the current turn started (ms) — drives the "Working… 3s" timer. */
  startedAt: number | null;
  /** Panel selection on web: `${messageId}:${cardId}`; null follows the latest card. */
  selected: string | null;
}

type SendBody = { text: string; retryOf?: string } | { action: { id: string; decision: 'confirm' | 'decline'; label: string } };

interface State {
  convos: Record<string, LiveConvo>;
  hydrate: (c: aha.Conversation, force?: boolean) => void;
  send: (id: string, body: SendBody, onFinish?: (reply: aha.Message) => void) => Promise<void>;
  stop: (id: string) => void;
  select: (id: string, key: string | null) => void;
  forget: (id: string) => void;
  /** Web panel: the points share the customer is previewing for a plan card (slider ↔ footer total). */
  shares: Record<string, number>;
  setShare: (cardId: string, share: number) => void;
}

const controllers = new Map<string, AbortController>();
let seq = 0;

export const useAha = create<State>((set, get) => {
  const patch = (id: string, fn: (c: LiveConvo) => Partial<LiveConvo>) =>
    set((s) => {
      const c = s.convos[id];
      return c ? { convos: { ...s.convos, [id]: { ...c, ...fn(c) } } } : s;
    });

  return {
    convos: {},

    hydrate: (c, force) => {
      const cur = get().convos[c.id];
      if (cur && (cur.streaming || !force)) return;
      set((s) => ({ convos: { ...s.convos, [c.id]: { id: c.id, title: c.title, topic: c.topic, messages: c.messages, streaming: false, startedAt: null, selected: null } } }));
    },

    send: async (id, body, onFinish) => {
      const c = get().convos[id];
      if (!c || c.streaming) return;
      const at = new Date().toISOString();
      seq += 1;
      const retryOf = 'text' in body ? body.retryOf : undefined;
      const user: aha.Message | null = retryOf
        ? null
        : {
            id: `local_u${seq}`,
            role: 'user',
            createdAt: at,
            parts: [{ type: 'text', text: 'text' in body ? body.text : body.action.label }],
            status: 'complete',
            suggestions: [],
            error: null,
            durationMs: null,
            decision: 'action' in body ? { actionId: body.action.id, decision: body.action.decision } : null,
          };
      let reply = aha.emptyReply(`local_a${seq}`, at);
      let key = reply.id;
      const ctrl = new AbortController();
      controllers.set(id, ctrl);
      patch(id, (x) => ({
        messages: [...(retryOf ? x.messages.filter((m) => m.id !== retryOf) : x.messages), ...(user ? [user] : []), reply],
        streaming: true,
        startedAt: Date.now(),
        selected: null,
      }));
      const put = () => {
        const k = key;
        key = reply.id;
        const r = reply;
        patch(id, (x) => ({ messages: x.messages.map((m) => (m.id === k ? r : m)) }));
      };

      try {
        const input = 'text' in body ? { text: body.text, ...(retryOf ? { retryOf } : {}) } : { action: body.action };
        for await (const ev of stream(aha.send, { params: { id }, body: input }, ctrl.signal)) {
          reply = aha.reduceEvent(reply, ev);
          if (ev.type === 'start' && ev.title) patch(id, () => ({ title: ev.title! }));
          put();
        }
        if (reply.status === 'streaming') reply = { ...reply, status: 'complete' };
      } catch (e) {
        if (ctrl.signal.aborted || (e instanceof DOMException && e.name === 'AbortError')) {
          reply = { ...reply, status: 'stopped' };
        } else {
          const message = isApiError(e) ? e.message : 'AHA! lost the connection. Nothing was booked or charged.';
          reply = { ...reply, status: 'error', error: { code: isApiError(e) ? e.code : 'network', message, retryable: true } };
        }
      } finally {
        controllers.delete(id);
      }
      put();
      patch(id, () => ({ streaming: false, startedAt: null }));
      onFinish?.(reply);
    },

    stop: (id) => controllers.get(id)?.abort(),

    select: (id, k) => patch(id, () => ({ selected: k })),

    shares: {},
    setShare: (cardId, share) => set((s) => ({ shares: { ...s.shares, [cardId]: share } })),

    forget: (id) =>
      set((s) => {
        const next = { ...s.convos };
        delete next[id];
        return { convos: next };
      }),
  };
});

/** The user message a reply answered (for "Retry"). */
export function promptFor(messages: aha.Message[], replyId: string) {
  const i = messages.findIndex((m) => m.id === replyId);
  for (let j = i - 1; j >= 0; j--) {
    const m = messages[j]!;
    if (m.role === 'user') {
      const t = m.parts.find((p) => p.type === 'text');
      return { text: t?.type === 'text' ? t.text : '', decision: m.decision };
    }
  }
  return null;
}

/** Every card in a conversation, oldest first, keyed `${messageId}:${cardId}`. */
export function cardsOf(messages: aha.Message[]) {
  const out: { key: string; messageId: string; card: aha.Card }[] = [];
  for (const m of messages) for (const p of m.parts) if (p.type === 'card') out.push({ key: `${m.id}:${p.card.id}`, messageId: m.id, card: p.card });
  return out;
}

/** Steps of the latest reply (for the panel checklist). */
export function latestSteps(messages: aha.Message[]) {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i]!;
    if (m.role !== 'assistant') continue;
    const s = m.parts.find((p) => p.type === 'steps');
    return { message: m, steps: s?.type === 'steps' ? s.steps : [] };
  }
  return null;
}

/** Action ids the customer already answered in this conversation. */
export function decisionsOf(messages: aha.Message[]) {
  const m = new Map<string, 'confirm' | 'decline'>();
  for (const x of messages) if (x.decision) m.set(x.decision.actionId, x.decision.decision);
  return m;
}
