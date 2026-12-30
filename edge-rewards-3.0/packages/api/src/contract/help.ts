import { z } from 'zod';
import { endpoint } from '../endpoint';
import { Href, Id, ISODateTime, Ok, Status } from './common';
import { OrderKind } from './orders';

/**
 * Help centre: topics, FAQs and service requests ("tickets").
 * A request can be about one order (any kind in My orders) or about the account in general.
 */

export const HelpTopic = z
  .object({
    id: Id.meta({ example: 'points' }),
    title: z.string().meta({ example: 'Points and miles' }),
    sub: z.string().meta({ example: 'Earning, expiry, transfers' }),
    icon: z.string().meta({ description: 'Icon name (see the UI icon set)', example: 'sparkles' }),
    faqCount: z.number().int(),
  })
  .meta({ id: 'HelpTopic' });
export type HelpTopic = z.infer<typeof HelpTopic>;

export const Faq = z
  .object({
    id: Id,
    topicId: Id,
    q: z.string(),
    a: z.string().meta({ description: 'Plain text. Paragraphs separated by a blank line.' }),
    links: z.array(z.object({ label: z.string(), href: Href })).default([]),
  })
  .meta({ id: 'Faq' });
export type Faq = z.infer<typeof Faq>;

export const IssueType = z
  .enum(['not_received', 'delayed', 'damaged', 'wrong_item', 'cancel_refund', 'points_missing', 'code_not_working', 'payment', 'booking_change', 'other'])
  .meta({ id: 'IssueType' });
export type IssueType = z.infer<typeof IssueType>;

export const TicketStep = z.object({
  title: z.string(),
  sub: z.string().nullable(),
  at: ISODateTime.nullable(),
  state: z.enum(['done', 'current', 'todo']),
});

export const TicketMessage = z.object({
  id: Id,
  from: z.enum(['customer', 'agent']),
  name: z.string(),
  body: z.string(),
  at: ISODateTime,
});

export const TicketSummary = z
  .object({
    id: Id.meta({ example: 'SR4821930' }),
    subject: z.string(),
    issue: IssueType,
    status: Status,
    createdAt: ISODateTime,
    updatedAt: ISODateTime,
    order: z
      .object({ id: Id, kind: OrderKind, title: z.string(), image: z.string().nullable(), href: Href })
      .nullable()
      .meta({ description: 'The order this request is about, if any' }),
  })
  .meta({ id: 'TicketSummary' });
export type TicketSummary = z.infer<typeof TicketSummary>;

export const Ticket = TicketSummary.extend({
  resolveBy: ISODateTime.meta({ description: 'Promised resolution time (SLA)' }),
  timeline: z.array(TicketStep),
  messages: z.array(TicketMessage),
}).meta({ id: 'Ticket' });
export type Ticket = z.infer<typeof Ticket>;

export const Contact = z.object({
  phone: z.string().meta({ example: '1860 419 5555' }),
  phoneHours: z.string(),
  email: z.string(),
  responseTime: z.string().meta({ example: 'We reply within 24 hours' }),
});

const T = 'Help';

export const home = endpoint({
  id: 'help.home',
  method: 'GET',
  path: '/help',
  tag: T,
  summary: 'Help centre: topics, popular questions and contact options',
  response: z.object({ topics: z.array(HelpTopic), popular: z.array(Faq), contact: Contact }),
});

export const topic = endpoint({
  id: 'help.topic',
  method: 'GET',
  path: '/help/topics/{id}',
  tag: T,
  summary: 'One help topic with its FAQs',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: z.object({ topic: HelpTopic, faqs: z.array(Faq), related: z.array(HelpTopic) }),
});

export const searchFaqs = endpoint({
  id: 'help.search',
  method: 'GET',
  path: '/help/search',
  tag: T,
  summary: 'Search FAQs',
  query: z.object({ q: z.string().min(1) }),
  response: z.object({ q: z.string(), faqs: z.array(Faq) }),
});

export const faqFeedback = endpoint({
  id: 'help.faq.feedback',
  method: 'POST',
  path: '/help/faqs/{id}/feedback',
  tag: T,
  summary: 'Was this answer helpful?',
  params: z.object({ id: Id }),
  body: z.object({ helpful: z.boolean() }),
  response: Ok,
});

export const issueTypes = endpoint({
  id: 'help.issues',
  method: 'GET',
  path: '/help/issues',
  tag: T,
  summary: 'Issue types that apply to an order kind (or to the account when no kind is given)',
  query: z.object({ kind: OrderKind.optional() }),
  response: z.array(z.object({ id: IssueType, label: z.string(), hint: z.string() })),
});

export const listTickets = endpoint({
  id: 'help.tickets.list',
  method: 'GET',
  path: '/help/requests',
  tag: T,
  summary: 'Your service requests, newest first',
  response: z.array(TicketSummary),
});

export const getTicket = endpoint({
  id: 'help.tickets.get',
  method: 'GET',
  path: '/help/requests/{id}',
  tag: T,
  summary: 'One service request with its timeline and messages',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: Ticket,
});

export const createTicket = endpoint({
  id: 'help.tickets.create',
  method: 'POST',
  path: '/help/requests',
  tag: T,
  summary: 'Raise a service request',
  description: 'Errors: 404 `order_not_found` when `orderId` is not one of the customer’s orders. 409 `duplicate` when an open request already exists for the same order and issue (details.id is that request).',
  body: z.object({
    orderId: Id.optional().meta({ description: 'From My orders. Leave out for account-level requests.' }),
    issue: IssueType,
    message: z.string().min(20).max(1000),
    contactBy: z.enum(['phone', 'email']).default('phone'),
  }),
  response: Ticket,
});

export const replyTicket = endpoint({
  id: 'help.tickets.reply',
  method: 'POST',
  path: '/help/requests/{id}/messages',
  tag: T,
  summary: 'Add a message to an open request',
  description: 'Errors: 409 `closed` when the request is already resolved.',
  params: z.object({ id: Id }),
  body: z.object({ body: z.string().min(2).max(1000) }),
  response: Ticket,
});
