# SimpleClaw

A simplified, user-friendly AI chat gateway. Based on [OpenClaw](https://github.com/openclaw/openclaw), but designed for non-technical users who just want to chat with AI.

## What is SimpleClaw?

SimpleClaw gives you a clean, modern chat interface (like ChatGPT or Claude) that connects to **any AI provider** -- OpenAI, Anthropic, Google Gemini, Ollama, and 30+ more. It also bridges your AI to messaging apps like Telegram, Discord, Slack, WhatsApp, and more.

### Why SimpleClaw over OpenClaw?

| | OpenClaw | SimpleClaw |
|---|---|---|
| **Target user** | Developers, power users | Everyone |
| **UI** | Dashboard with 15+ tabs | Clean chat + simple settings |
| **Theme** | Dark by default | Light, modern, friendly |
| **Navigation** | Complex tab groups | Chat, Settings, Advanced (hidden) |
| **Chat** | Single session dropdown | Multi-chat sidebar (like ChatGPT) |

## Quick Start

```bash
# Install dependencies
pnpm install

# Run gateway + UI in dev mode
pnpm dev

# Open http://localhost:3080 in your browser
```

## Development

```bash
pnpm install    # Install dependencies
pnpm dev        # Run in dev mode
pnpm build      # Build for production
pnpm test       # Run tests
```

## Based on OpenClaw

SimpleClaw is a fork of OpenClaw with a simplified UI. It includes the full OpenClaw gateway, all messaging channels, all AI providers, and all extensions.

## License

MIT
