# GetMattered plugin

Auto-Apply That Ends on an Interview. GetMattered finds jobs that fit your resume, tailors your resume and cover letter for each role, and applies on the employer's own hiring system. It can send right away or wait for your approval.

## Set up

Install the plugin in Claude Code:

```
/plugin install getmattered --marketplace getmattered/getmattered-mcp
```

It declares one server, the hosted GetMattered server at `https://mcp.getmattered.com/mcp` (see `.claude-plugin/plugin.json`). On the first tool call your browser opens once, and you sign in with Google or an email link. There is no API key.

In the Claude apps (web, desktop and mobile), add the same hosted server as a connector: Settings, then Connectors, then Add custom connector, with the address `https://mcp.getmattered.com/mcp`.

## What you can ask

- Show me my best job matches.
- Apply to the best match for me and hold it for my review.
- What applications are waiting for my approval?

## What is in it

The connector reads your job matches, writes resumes and cover letters, sends applications and shows which ones the employer confirmed. The fourteen workflows are in `skills/`.

## Privacy

- GetMattered keeps your resume and profile on your GetMattered account.
- When you apply, it sends your resume, cover letter and form answers to the employer's own hiring system.
- If the employer needs an account (Workday, for example), GetMattered creates it. It reads the verification email through your relay inbox.
- The reply and follow-up tools send email from your relay address or your connected Gmail or Outlook. Your assistant shows you the exact email and asks before it goes out.
- You choose the control. Your assistant sends a job you name after you say yes, or you review and approve each application first. Auto Apply (top plan) sends new matches with no per-job review.
- Our AI providers, through OpenRouter, read your resume and job emails to find jobs and apply for you. We never sell your data or use it to train AI.

The [privacy policy](https://getmattered.com/legal/privacy) and [terms](https://getmattered.com/legal/terms) are the binding statement.

## Help

- Email: support@getmattered.com
- Status: [getmattered.com/status](https://getmattered.com/status)
- Issues: [github.com/getmattered/getmattered-mcp/issues](https://github.com/getmattered/getmattered-mcp/issues)
