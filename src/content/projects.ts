import type { InkColor } from '../game/Game';
import type { Entry } from './experience';

export type EmblemKind = 'mesh' | 'rays' | 'chain' | 'fanout';

export interface Project extends Entry {
  emblem: EmblemKind;
  ink: InkColor;
}

const repo = (name: string) => `https://github.com/AurkoDatta/${name}`;

export const projects: Project[] = [
  {
    id: 'sgvs',
    emblem: 'mesh',
    ink: 'indigo',
    when: 'Capstone, Oct 2026 to now',
    title: 'SGVS',
    subtitle: 'Peer-to-peer group screen sharing',
    summary:
      'A desktop app for sharing screens in a group call over direct peer-to-peer connections, built by a team of six. I work on the client and on its link to the networking and capture modules.',
    details: [
      'Desktop client in C# and .NET with Avalonia UI and MVVM; the call, screen-selection and stream-quality views keep each core flow within four clicks.',
      'The UI talks to the Go and WebRTC networking module and the C++ and FFmpeg capture module through a shared-memory IPC library written in C.',
      'Targets set in the test strategy: under 150 ms local video latency and over 90% network efficiency, measured in Wireshark, for calls of up to 10.',
      'GitFlow branching, peer-reviewed pull requests, and GitHub Actions building and testing every pull request.',
    ],
    stack: ['C#', '.NET', 'Avalonia', 'Go', 'WebRTC', 'C++', 'FFmpeg'],
  },
  {
    id: 'rtx',
    emblem: 'rays',
    ink: 'rust',
    title: 'RTX',
    subtitle: 'Path tracer with live render streaming',
    summary:
      'A Monte Carlo path tracer written in Rust. A Node API runs it as a child process per job and streams the image to a React scene editor over WebSockets while samples accumulate.',
    details: [
      'Bounding volume hierarchy for ray–object acceleration.',
      'Four materials: diffuse, metal, glass with Fresnel and Snell refraction, and emissive.',
      'Cosine-weighted sampling and next-event estimation for area lights.',
      'Accounts, saved scenes and a render gallery in PostgreSQL.',
    ],
    stack: ['Rust', 'Node.js', 'React', 'PostgreSQL'],
    href: repo('RTX'),
  },
  {
    id: 'rbac-audit',
    emblem: 'chain',
    ink: 'brass',
    title: 'RBAC & Audit',
    subtitle: 'Access control with a tamper-evident log',
    summary:
      'An admin platform with allow and deny role permissions and per-resource ACL overrides, resolved through strictly ordered tiers with deny by default.',
    details: [
      'Every security event is chained with SHA-256 and written under a Postgres advisory lock.',
      'A verify endpoint recomputes the chain and reports any row whose content or previous-hash link no longer matches.',
      'A database trigger rejects UPDATE and DELETE on audit rows.',
      'Refresh-token rotation with reuse detection, covered by unit and end-to-end tests.',
    ],
    stack: ['NestJS', 'Prisma', 'React', 'PostgreSQL'],
    href: repo('rbac-audit-platform'),
  },
  {
    id: 'webhook-relay',
    emblem: 'fanout',
    ink: 'indigo',
    title: 'Webhook Relay',
    subtitle: 'Multi-tenant event delivery',
    summary:
      'Applications send events to an ingest API, and a BullMQ worker fans each one out to every subscribed endpoint as a separate signed delivery.',
    details: [
      'Payloads are signed with HMAC-SHA256 using the application’s secret.',
      'Retries back off from 10 seconds to 12 hours, capped by plan tier.',
      'Every attempt is recorded: status code, latency and response body.',
      'Dashboard for applications, endpoints, delivery history and manual replay.',
    ],
    stack: ['Node.js', 'BullMQ', 'Redis', 'PostgreSQL', 'React'],
    href: repo('webhook-relay'),
  },
];
