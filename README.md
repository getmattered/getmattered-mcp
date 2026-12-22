<div align="center">

<img src="https://getmattered.com/icon-512.png" alt="GetMattered" width="96" height="96" />

# GetMattered: a job search MCP server

**Auto-Apply That Ends on an Interview**

Find jobs that fit, tailor your resume and cover letter, and send each application on the employer's own hiring system, from the assistant you already use. Every application goes into your job application tracker with the employer's confirmation.

[![Glama quality score](https://glama.ai/mcp/servers/getmattered/getmattered-mcp/badges/score.svg)](https://glama.ai/mcp/servers/getmattered/getmattered-mcp)
[![MCP Registry](https://img.shields.io/badge/MCP%20Registry-com.getmattered%2Fgetmattered-blue)](https://registry.modelcontextprotocol.io/v0/servers?search=getmattered)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

**[Status](https://getmattered.com/status)** · **[Website](https://getmattered.com)** · **[Privacy](https://getmattered.com/legal/privacy)** · **[Terms](https://getmattered.com/legal/terms)**

</div>

## Connect

GetMattered is a hosted MCP server at one fixed address. There is no API key. You sign in once in a browser, with Google or an email link.

```
https://mcp.getmattered.com/mcp
```

[![Add to Cursor](https://cursor.com/deeplink/mcp-install-dark.svg)](https://cursor.com/install-mcp?name=getmattered&config=eyJ1cmwiOiJodHRwczovL21jcC5nZXRtYXR0ZXJlZC5jb20vbWNwIn0=)
[![Install in VS Code](https://img.shields.io/badge/VS_Code-Install_Server-0098FF?logo=visualstudiocode&logoColor=white)](https://insiders.vscode.dev/redirect/mcp/install?name=getmattered&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A//mcp.getmattered.com/mcp%22%7D)
[![Add to Poke (iMessage)](https://img.shields.io/badge/iMessage-Add_to_Poke-34C759?logo=imessage&logoColor=white)](https://poke.com/integrations/new?name=GetMattered&url=https%3A%2F%2Fmcp.getmattered.com%2Fmcp)

- **ChatGPT:** [open GetMattered in ChatGPT](https://chatgpt.com/plugins/plugin_asdk_app_6adce5a7d5d881918e5bba3849d7d836), add it and sign in.
- **Claude:** in Settings, then Connectors, choose Add custom connector with the address above, and sign in.
- **Claude Code:** install the plugin below. It connects to the address above.

Five free applications from ChatGPT, Claude or any MCP client. Upgrade any time for more.

## Plugin and skills

This repository is also a plugin marketplace and a Gemini CLI extension, with eleven job-search skills in `plugins/getmattered/skills`. The plugin declares one server, the hosted address above.

Claude Code: `claude plugin marketplace add getmattered/getmattered-mcp`, then `claude plugin install getmattered@getmattered`. Enable auto-update for the getmattered marketplace in /plugin > Marketplaces to receive each new release.

Codex: `codex plugin marketplace add getmattered/getmattered-mcp`, then `codex plugin add getmattered@getmattered`.

Gemini CLI: `gemini extensions install https://github.com/getmattered/getmattered-mcp`.

## Watch the demo

[![GetMattered demo: AI auto-apply to jobs that ends on an interview](https://img.youtube.com/vi/8Nf6ELL98ds/maxresdefault.jpg)](https://www.youtube.com/watch?v=8Nf6ELL98ds)

## Privacy

- GetMattered keeps your resume and profile on your GetMattered account.
- When you apply, it sends your resume, cover letter and form answers to the employer's own hiring system.
- If the employer needs an account (Workday, for example), GetMattered creates it. It reads the verification email through your relay inbox.
- The reply and follow-up tools send email from your relay address or your connected Gmail or Outlook. Your assistant shows you the exact email and asks before it goes out.
- You choose the control. Your assistant sends a job you name after you say yes, or you review and approve each application first. Auto Apply (top plan) sends new matches with no per-job review.
- Our AI providers, through OpenRouter, read your resume and job emails to find jobs and apply for you. We never sell your data or use it to train AI.

The [privacy policy](https://getmattered.com/legal/privacy) and [terms](https://getmattered.com/legal/terms) are the binding statement.

## Support

- Status: [getmattered.com/status](https://getmattered.com/status)
- Issues: [github.com/getmattered/getmattered-mcp/issues](https://github.com/getmattered/getmattered-mcp/issues)
- Email: support@getmattered.com
- Security: security@getmattered.com (see [SECURITY.md](SECURITY.md))
- Contributing: [CONTRIBUTING.md](.github/CONTRIBUTING.md) and the [code of conduct](.github/CODE_OF_CONDUCT.md)

## About this repository

The hosted server runs on Cloudflare Workers and its source is not public. This repository holds the `server.json` manifest, the plugin and skills, and the MIT licensed source of the `getmattered-mcp` npm package. See the [changelog](CHANGELOG.md).

This repository is published from GetMattered's own repository on every release, so pull requests here are read but not merged directly. Each `v*` tag runs [the release workflow](.github/workflows/release.yml), which publishes the same version to npm (with provenance), the MCP Registry and GitHub Releases.
