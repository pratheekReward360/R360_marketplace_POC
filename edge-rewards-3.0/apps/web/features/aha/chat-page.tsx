'use client';

import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { ArrowDown, MessageCircle } from 'lucide-react';
import { use, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { account, aha, wallet } from '@edge/api';
import { useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AhaOrb, Button, EmptyState, Skeleton, Title, toast } from '@/components/ui';
import { ChatContext, type ChatApi } from './actions';
import { AhaIconTile, MiniOrb } from './bits';
import { AhaPhoneBar, AhaWebBar } from './chrome';
import { Composer } from './composer';
import { AhaReply, UserBubble } from './message';
import { ContextPanel } from './panel';
import { cardsOf, decisionsOf, promptFor, useAha } from './store';

/** /aha/[id] — resume a conversation. */
export function AhaConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <AhaChat key={id} initialId={id} initialPrompt={null} />;
}

/**
 * The AHA! chat. Web: conversation (left, ~760px) + live plan panel (right). Phone: full-screen chat with
 * its own top bar and the composer pinned to the bottom.
 */
export function AhaChat({ initialId, initialPrompt }: { initialId: string | null; initialPrompt: string | null }) {
  const [id, setId] = useState<string | null>(initialId);
  const [input, setInput] = useState('');
  const convo = useAha((s) => (id ? s.convos[id] : undefined));
  const hydrate = useAha((s) => s.hydrate);
  const sendTo = useAha((s) => s.send);
  const stopTo = useAha((s) => s.stop);
  const select = useAha((s) => s.select);
  const qc = useQueryClient();
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const remote = useApi(aha.getConversation, { params: { id: id ?? '_' } }, { enabled: !!id && !convo, retry: false, staleTime: 0 });
  useEffect(() => {
    if (remote.data) hydrate(remote.data);
  }, [remote.data, hydrate]);

  const create = useApiMutation(aha.createConversation);
  const streaming = !!convo?.streaming;
  const messages = convo?.messages ?? [];

  const onFinish = (reply: aha.Message) => {
    void qc.invalidateQueries({ queryKey: [aha.listConversations.id] });
    void qc.invalidateQueries({ queryKey: [aha.listWatch.id] });
    void qc.invalidateQueries({ queryKey: [wallet.getWallet.id] });
    if (reply.status === 'error' && !reply.parts.length) toast.error(reply.error?.message ?? 'Something went wrong');
  };

  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const [jump, setJump] = useState(false);
  const toBottom = (smooth = false) => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  };

  async function send(text: string) {
    const t = text.trim();
    if (!t || streaming) return;
    setInput('');
    stick.current = true;
    let cid = id;
    if (!cid || !useAha.getState().convos[cid]) {
      try {
        const c = await create.mutateAsync({ body: { context: { page: '/aha' } } });
        hydrate(c, true);
        cid = c.id;
        setId(c.id);
        window.history.replaceState(null, '', `/EdgeRewards3.0/aha/${c.id}`);
      } catch {
        setInput(t);
        toast.error('AHA! couldn’t start a chat. Check your connection and try again.');
        return;
      }
    }
    void sendTo(cid, { text: t }, onFinish);
  }

  const chat: ChatApi = {
    streaming,
    decisions: decisionsOf(messages),
    sendText: (t) => void send(t),
    decide: (a, decision) => {
      if (!id || streaming) return;
      stick.current = true;
      void sendTo(id, { action: { id: a.id, decision, label: a.label } }, onFinish);
    },
  };

  const retry = (m: aha.Message) => {
    if (!id) return;
    const p = promptFor(messages, m.id);
    if (!p) return;
    stick.current = true;
    if (p.decision) void sendTo(id, { action: { id: p.decision.actionId, decision: p.decision.decision, label: p.text } }, onFinish);
    else void sendTo(id, { text: p.text, retryOf: m.id }, onFinish);
  };

  const newChat = () => {
    if (streaming && id) stopTo(id);
    setId(null);
    setInput('');
    if (window.location.pathname !== '/EdgeRewards3.0/aha') window.history.pushState(null, '', '/EdgeRewards3.0/aha');
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  // /aha?q=… starts a new conversation with that prompt (once, even in StrictMode).
  const started = useRef(false);
  useEffect(() => {
    if (initialPrompt && !started.current) {
      started.current = true;
      void send(initialPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Focus the box on web (not on phones — it would pop the keyboard over the starters).
  useEffect(() => {
    if (!initialPrompt && window.matchMedia('(min-width: 1024px)').matches) inputRef.current?.focus();
  }, [initialPrompt]);

  // Follow the stream while the customer is at the bottom.
  useLayoutEffect(() => {
    if (stick.current && messages.length) toBottom();
  }, [messages]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const d = el.scrollHeight - el.scrollTop - el.clientHeight;
    stick.current = d < 140;
    setJump(d > 360);
  };

  const cards = cardsOf(messages);
  const selectedKey = convo?.selected ?? cards.at(-1)?.key ?? null;
  const last = messages.at(-1);
  const suggestions = !streaming && last?.role === 'assistant' && (last.status === 'complete' || last.status === 'needs_confirmation') ? last.suggestions : [];
  // Until the store has the conversation (fetch + hydrate), show the loading frame — never the empty-chat panel.
  const loading = !!id && !convo && !remote.error;
  const missing = !!id && !convo && !!remote.error;
  const empty = !loading && !missing && messages.length === 0;

  return (
    <ChatContext value={chat}>
      <div className="relative flex h-dvh flex-col overflow-hidden bg-canvas">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(60%_100%_at_30%_0%,rgb(244_235_249/.95),transparent_70%)]" />
        <AhaWebBar active="chat" onNewChat={newChat} />
        <AhaPhoneBar onNewChat={newChat} />

        <div className="relative min-h-0 flex-1 lg:container-edge lg:grid lg:grid-rows-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-7 xl:grid-cols-[minmax(0,1fr)_440px] xl:gap-8">
          <section aria-label="Conversation" className="relative flex h-full min-h-0 min-w-0 flex-col">
            <div ref={scroller} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <div className={cn('mx-auto flex min-h-full w-full max-w-[760px] flex-col px-4 pt-5 lg:px-0 lg:pt-8', empty || missing ? 'justify-center pb-6' : 'justify-end pb-6 lg:justify-start')}>
                {loading && <ChatSkeleton />}
                {missing && (
                  <EmptyState
                    icon={<MessageCircle />}
                    title="We couldn’t find that chat"
                    body="It may have been deleted. Start a new one and AHA! will pick it up from here."
                    action={
                      <Button onClick={newChat} leading={<MiniOrb size={26} />}>
                        Start a new chat
                      </Button>
                    }
                  />
                )}
                {empty && <EmptyChat onPick={(p) => void send(p)} />}
                {!loading && !missing && messages.length > 0 && (
                  <ol className="space-y-6" aria-live="polite" aria-relevant="additions">
                    {messages.map((m, i) => (
                      <li key={m.id}>
                        {m.role === 'user' ? (
                          <UserBubble message={m} />
                        ) : (
                          <AhaReply
                            message={m}
                            live={streaming && i === messages.length - 1}
                            selectedKey={selectedKey}
                            onSelectCard={(k) => id && select(id, k === cards.at(-1)?.key ? null : k)}
                            onRetry={i === messages.length - 1 && !streaming ? () => retry(m) : undefined}
                          />
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>

            {jump && (
              <button
                type="button"
                onClick={() => {
                  stick.current = true;
                  toBottom(true);
                }}
                className="absolute bottom-[156px] left-1/2 z-10 inline-flex h-9 -translate-x-1/2 items-center gap-1.5 rounded-full bg-white px-3.5 t-caption font-bold text-ink shadow-raised ring-1 ring-line"
              >
                <ArrowDown className="size-4" /> Latest
              </button>
            )}

            <div className="mx-auto w-full max-w-[760px]">
              <Composer
                value={input}
                onChange={setInput}
                onSubmit={(t) => void send(t)}
                onStop={() => id && stopTo(id)}
                streaming={streaming}
                busy={create.isPending}
                suggestions={suggestions}
                inputRef={inputRef}
              />
            </div>
          </section>

          <ContextPanel convo={convo} loading={loading} onSelect={(k) => id && select(id, k)} />
        </div>
      </div>
    </ChatContext>
  );
}

/** Empty chat: greeting + prompt starters (personalised by the back end). */
function EmptyChat({ onPick }: { onPick: (prompt: string) => void }) {
  const { data } = useApi(aha.starters);
  const { data: me } = useApi(account.me);
  const starters = data?.starters ?? [];
  const name = me?.firstName ?? '';
  return (
    <div className="py-4 lg:py-6">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-start lg:items-center lg:text-center">
        <AhaOrb size={64} glow />
        <Title as="h1" size="h2" lead={name ? `Hi ${name}, what shall we ` : 'What shall we '} accent="sort today?" className="mt-5 max-w-[560px]" />
        <p className="mt-2 max-w-[520px] t-body text-ink-2">I plan trips, find the best use of your points, and handle bills, gifts and subscriptions. I always ask before spending.</p>
      </motion.div>
      <ul className="mt-7 grid gap-2.5 sm:grid-cols-2 lg:mt-9 lg:gap-3">
        {starters.length
          ? starters.map((s, i) => (
              <motion.li key={s.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 * i }} className={cn(i >= 6 && 'max-lg:hidden')}>
                <button
                  type="button"
                  onClick={() => onPick(s.prompt)}
                  className="group flex h-full w-full items-center gap-3.5 rounded-lg border border-line bg-white p-3.5 text-left shadow-card transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised active:scale-[.99]"
                >
                  <AhaIconTile name={s.icon} />
                  <span className="min-w-0 flex-1">
                    <span className="block t-body-s font-bold text-ink">{s.title}</span>
                    <span className="block t-caption text-ink-3">{s.sub}</span>
                  </span>
                </button>
              </motion.li>
            ))
          : Array.from({ length: 6 }, (_, i) => (
              <li key={i}>
                <Skeleton className="h-[72px] w-full rounded-lg" />
              </li>
            ))}
      </ul>
      <p className="mt-6 t-caption text-ink-3 lg:text-center">
        Past chats are in{' '}
        <Link href="/aha/history" transitionTypes={['nav-forward']} className="tap-target font-bold text-burgundy hover:underline">
          History
        </Link>
        . See what I’m keeping an eye on in{' '}
        <Link href="/aha/watch" transitionTypes={['nav-forward']} className="tap-target font-bold text-burgundy hover:underline">
          AHA! is watching
        </Link>
        .
      </p>
    </div>
  );
}

function ChatSkeleton() {
  return (
    <div className="space-y-6" aria-hidden>
      <div className="flex justify-end">
        <Skeleton className="h-11 w-2/3 rounded-[20px]" />
      </div>
      <div className="flex gap-3">
        <Skeleton className="size-[30px] rounded-full" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-20 w-11/12 rounded-[20px]" />
          <Skeleton className="h-48 w-full max-w-[560px] rounded-lg" />
        </div>
      </div>
    </div>
  );
}

