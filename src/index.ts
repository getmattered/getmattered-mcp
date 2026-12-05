#!/usr/bin/env node
/**
 * GetMattered MCP bridge.
 *
 * GetMattered runs as a hosted remote MCP server over Streamable HTTP at
 * https://mcp.getmattered.com/mcp. Modern clients should connect to that URL
 * directly. This bridge exists for clients that can only speak stdio, and for
 * sandboxes that introspect a server by starting it as a local process.
 *
 * It is a message relay, not a reimplementation: every JSON-RPC message is
 * forwarded verbatim in both directions, so the bridge stays correct across
 * protocol revisions and never has to know what a tool does.
 *
 * It is also a small CLI, so a script or a chat bot can drive the whole job
 * search without an MCP client:
 *
 *   getmattered-mcp init                        add GetMattered to Claude Code, Codex, Claude Desktop, Cursor
 *   getmattered-mcp link                        sign in to the cloud, or show the account already linked
 *   getmattered-mcp login                       sign in once in the browser
 *   getmattered-mcp tools                       list the tools
 *   getmattered-mcp call <tool> '<json args>'   run one tool, print its result
 *   getmattered-mcp logout                      forget the stored sign-in
 *   getmattered-mcp                             run as a stdio MCP server
 *
 * GETMATTERED_LOGIN_ON_START=1 (set by the Claude Desktop extension, manifest.json)
 * opens the browser sign-in on the first tool call when no sign-in is stored.
 */
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPClientTransport, StreamableHTTPError } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import {
  CancelledNotificationSchema,
  isJSONRPCErrorResponse,
  isJSONRPCRequest,
  isJSONRPCResultResponse,
  type JSONRPCMessage,
} from '@modelcontextprotocol/sdk/types.js';

import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

import { credentialsPath, DEFAULT_ENDPOINT, getAccessToken, login, logout } from './auth.js';
import { processEnv, runInit } from './init.js';
import { type Account, link } from './link.js';
import { createLoginGate } from './login-gate.js';
import { resolveToolName } from './tool-names.js';

const VERSION = '1.21.10';
const FLUSH_GRACE_MS = 1500;
// How long tool calls wait for the browser sign-in, from the moment it opens, before
// they go out unauthenticated. Under the MCP SDK's 60 s default request timeout, so
// the host still waits for the answer.
const LOGIN_WAIT_MS = 45_000;

// GETMATTERED_MCP_URL overrides the default endpoint.
const endpoint = process.env.GETMATTERED_MCP_URL?.trim() || DEFAULT_ENDPOINT;

function log(message: string) {
  // stdout carries the protocol. Diagnostics go to stderr only.
  process.stderr.write(`[getmattered-mcp] ${message}\n`);
}

async function authHeaders(userAgent: string) {
  const headers: Record<string, string> = { 'user-agent': userAgent };
  const token = await getAccessToken(endpoint, log);
  if (token) headers.authorization = `Bearer ${token}`;
  return { headers, signedIn: Boolean(token) };
}

async function connectClient() {
  const { headers, signedIn } = await authHeaders('getmattered-mcp-cli');
  if (!signedIn) {
    log('not signed in. Run: getmattered-mcp login');
    process.exit(2);
  }
  const client = new Client({ name: 'getmattered-mcp-cli', version: VERSION });
  await client.connect(new StreamableHTTPClientTransport(new URL(endpoint), { requestInit: { headers } }));
  return client;
}

async function listTools() {
  const client = await connectClient();
  const { tools } = await client.listTools();
  for (const tool of tools) {
    const firstSentence = (tool.description ?? '').split(/(?<=\.)\s/)[0];
    process.stdout.write(`${tool.name}\t${firstSentence}\n`);
  }
  await client.close();
}

async function callTool(name: string | undefined, rawArgs: string | undefined) {
  if (!name) {
    log("usage: getmattered-mcp call <tool> '<json args>'");
    process.exit(64);
  }
  let args: Record<string, unknown> = {};
  if (rawArgs) {
    try {
      args = JSON.parse(rawArgs) as Record<string, unknown>;
    } catch {
      log('the arguments must be one JSON object, for example {"limit": 5}');
      process.exit(64);
    }
  }
  const client = await connectClient();
  const { tools } = await client.listTools();
  const toolName = resolveToolName(name, tools.map(tool => tool.name));
  const result = await client.callTool({ name: toolName, arguments: args });
  // Structured output when the tool has it (machine-readable for bots),
  // otherwise the tool's text.
  if (result.structuredContent) {
    process.stdout.write(`${JSON.stringify(result.structuredContent, null, 2)}\n`);
  } else {
    const content = Array.isArray(result.content) ? result.content : [];
    for (const part of content) {
      if (part && typeof part === 'object' && 'text' in part) process.stdout.write(`${String(part.text)}\n`);
    }
  }
  await client.close();
  if (result.isError) process.exit(1);
}

/** The account `token` signs in as (the profile tool), or null when the server refuses the token. */
async function readAccount(url: string, token: string): Promise<Account | null> {
  const client = new Client({ name: 'getmattered-mcp-cli', version: VERSION });
  try {
    await client.connect(new StreamableHTTPClientTransport(new URL(url), {
      requestInit: { headers: { 'user-agent': 'getmattered-mcp-cli', authorization: `Bearer ${token}` } },
    }));
    const result = await client.callTool({ name: 'getmattered_get_profile', arguments: {} });
    const profile = new Map(Object.entries(result.structuredContent ?? {}));
    const text = (key: string) => {
      const value = profile.get(key);
      return typeof value === 'string' && value.trim() ? value : undefined;
    };
    const id = text('id');
    if (result.isError || !id) return null;
    return { id, email: text('email'), name: text('name') };
  } catch (error) {
    if (error instanceof StreamableHTTPError && error.code === 401) return null;
    throw error;
  } finally {
    await client.close().catch(() => undefined);
  }
}

async function linkCommand() {
  const { alreadyLinked, account } = await link(endpoint, { getAccessToken, login, readAccount, log });
  const who = account.email ? `${account.name ? `${account.name} ` : ''}<${account.email}>` : `account ${account.id}`;
  process.stdout.write(`${alreadyLinked ? 'Already linked' : 'Linked'} to GetMattered as ${who}. Sign-in saved in ${credentialsPath()}\n`);
}

async function initCommand(args: string[]) {
  const terminal = process.stdin.isTTY && process.stdout.isTTY;
  const ask = async (question: string) => {
    const prompt = createInterface({ input: process.stdin, output: process.stdout });
    try {
      return await prompt.question(question);
    } finally {
      prompt.close();
    }
  };
  const code = await runInit({
    args,
    env: processEnv(),
    skillsSource: fileURLToPath(new URL('../plugins/getmattered/skills', import.meta.url)),
    ask: terminal ? ask : undefined,
    log: line => process.stdout.write(`${line}\n`),
  });
  process.stdout.write('', () => process.exit(code));
}

async function bridge() {
  const { headers, signedIn } = await authHeaders('getmattered-mcp-bridge');
  const remote = new StreamableHTTPClientTransport(new URL(endpoint), {
    requestInit: { headers },
  });
  const local = new StdioServerTransport();

  // Sign-in on first use (GETMATTERED_LOGIN_ON_START=1): never before initialize.
  // The transport reads `headers` on every request, so the token reaches the
  // session that is already open; the server lets it continue after sign-in.
  const gate = createLoginGate({
    enabled: process.env.GETMATTERED_LOGIN_ON_START === '1',
    log,
    login: async () => {
      await login(endpoint, log);
      return getAccessToken(endpoint, log);
    },
    onToken: (token) => {
      headers.authorization = `Bearer ${token}`;
    },
    signedIn,
    waitMs: LOGIN_WAIT_MS,
  });

  // Streamable HTTP hands out an `Mcp-Session-Id` on the initialize response, and
  // every later request must carry it. A client that pipelines initialize and
  // tools/list in the same tick would otherwise send both before the id exists,
  // and the server rejects the second one. So messages queue in order until a
  // session is established, then flow concurrently.
  let handshake: Promise<unknown> = Promise.resolve();
  const sendUpstream = (message: JSONRPCMessage): Promise<void> => {
    if (remote.sessionId) return remote.send(message);
    const next = handshake.then(
      () => remote.send(message),
      () => remote.send(message),
    );
    handshake = next.catch(() => undefined);
    return next;
  };

  // Requests the host sent that the server has not answered yet. On shutdown the
  // bridge waits for them (up to FLUSH_GRACE_MS) so a host that closes stdin right
  // after its last request still reads the answer.
  const pending = new Set<string | number>();
  let settled: () => void = () => {};
  let shuttingDown = false;
  let stdoutWrites: Promise<void> = Promise.resolve();
  const answered = (id: string | number) => {
    pending.delete(id);
    if (pending.size === 0) settled();
  };

  remote.onmessage = (message: JSONRPCMessage) => {
    if (isJSONRPCResultResponse(message) || isJSONRPCErrorResponse(message)) {
      if (message.id !== undefined) answered(message.id);
    }
    stdoutWrites = stdoutWrites
      .then(() => local.send(message))
      .catch((error: unknown) => log(`stdout write failed: ${String(error)}`));
  };
  const forward = (message: JSONRPCMessage) => {
    void sendUpstream(message).catch((error: unknown) => {
      if (isJSONRPCRequest(message)) answered(message.id);
      log(`upstream send failed: ${String(error)}`);
    });
  };
  local.onmessage = (message: JSONRPCMessage) => {
    if (!isJSONRPCRequest(message)) {
      // A cancelled request gets no answer, so shutdown stops waiting for it. One
      // still held for the sign-in never reaches the server, and neither does its cancel.
      const cancelled = CancelledNotificationSchema.safeParse(message);
      const cancelledId = cancelled.success ? cancelled.data.params.requestId : undefined;
      if (cancelledId !== undefined && pending.has(cancelledId)) {
        const wasHeld = gate.cancel(cancelledId);
        answered(cancelledId);
        if (wasHeld) return;
      }
      forward(message);
      return;
    }
    pending.add(message.id);
    const wait = gate.hold(message.method, message.id);
    if (wait) {
      void wait.then((mayGo) => {
        if (mayGo) forward(message);
      });
    } else {
      forward(message);
    }
  };

  remote.onerror = (error) => {
    if (!shuttingDown) log(`upstream error: ${String(error)}`);
  };
  local.onerror = (error) => log(`stdio error: ${String(error)}`);

  // The stdio transport never reports end of input, so the bridge watches stdin
  // and the signals a host sends itself. Every path converges on one shutdown.
  const shutdown = async (reason: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    log(`${reason}, shutting down`);
    if (pending.size > 0) {
      await Promise.race([
        new Promise<void>(resolve => { settled = resolve; }),
        new Promise<void>(resolve => setTimeout(resolve, FLUSH_GRACE_MS)),
      ]);
    }
    await remote.close().catch(() => undefined);
    await stdoutWrites;
    process.stdout.write('', () => process.exit(0));
  };

  remote.onclose = () => void shutdown('upstream closed');
  local.onclose = () => void shutdown('stdio closed');
  process.stdin.once('end', () => void shutdown('stdin ended'));
  process.stdin.once('close', () => void shutdown('stdin closed'));
  const hostSignals: NodeJS.Signals[] = ['SIGHUP', 'SIGTERM', 'SIGINT'];
  for (const signal of hostSignals) {
    process.once(signal, () => void shutdown(`received ${signal}`));
  }

  await remote.start();
  await local.start();

  const howToSignIn = gate.signedIn || process.env.GETMATTERED_LOGIN_ON_START !== '1' ? 'run: getmattered-mcp login' : 'the first tool call opens the browser sign-in';
  log(`bridging stdio to ${endpoint}${signedIn ? ' signed in' : ` unauthenticated (${howToSignIn})`}`);
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  switch (command) {
    case 'init':
      return initCommand(rest);
    case 'link':
      return linkCommand();
    case 'login': {
      const path = await login(endpoint, log);
      log(`signed in. Credentials saved to ${path}`);
      return;
    }
    case 'logout':
      log(`signed out. Removed ${logout()}`);
      return;
    case 'tools':
      return listTools();
    case 'call':
      return callTool(rest[0], rest[1]);
    case '--version':
    case '-v':
      process.stdout.write(`${VERSION}\n`);
      return;
    case '--help':
    case '-h':
    case 'help':
      process.stdout.write([
        'getmattered-mcp: GetMattered from your terminal or any MCP client.',
        '',
        '  getmattered-mcp init                        add GetMattered to Claude Code, Codex, Claude Desktop, Cursor',
        '  getmattered-mcp link                        sign in to the cloud, or show the account already linked',
        '  getmattered-mcp login                       sign in once in the browser',
        '  getmattered-mcp tools                       list the tools',
        "  getmattered-mcp call <tool> '<json args>'   run one tool, print its result",
        '  getmattered-mcp logout                      forget the stored sign-in',
        '  getmattered-mcp                             run as a stdio MCP server',
        '',
        "Example: getmattered-mcp call getmattered_get_matches '{\"limit\": 5}'",
        '',
      ].join('\n'));
      return;
    case undefined:
    case 'serve':
      return bridge();
    default:
      log(`unknown command "${command}". Run: getmattered-mcp --help`);
      process.exit(64);
  }
}

main().catch((error: unknown) => {
  log(`failed to start: ${String(error)}`);
  process.exit(1);
});
