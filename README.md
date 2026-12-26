<h1 align="center">Orey</h1>

<p align="center">
  <b>The open-source AI coding agent for your terminal.</b>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/orey-ai"><img src="https://img.shields.io/npm/v/orey-ai" alt="npm version" /></a>
  <a href="https://github.com/rupam2232/orey/blob/main/LICENSE"><img src="https://img.shields.io/github/license/rupam2232/orey" alt="License" /></a>
  <a href="https://github.com/rupam2232/orey/actions/workflows/publish.yml"><img src="https://img.shields.io/github/actions/workflow/status/rupam2232/orey/publish.yml" alt="Build status" /></a>
  <a href="https://github.com/sponsors/rupam2232"><img src="https://img.shields.io/badge/sponsor-rupam2232-ea4aaa?logo=github-sponsors" alt="Sponsor"/></a>
</p>

<p align="center">
  <img style="border-radius: 10px" src="https://raw.githubusercontent.com/rupam2232/orey/main/.github/assets/orey.png" alt="Orey start screen in the terminal" width="100%" />
</p>

Orey is an open-source, terminal-native AI coding agent for understanding repositories, planning implementation work, and making changes you can review directly in terminal chat.

It combines read-only codebase intelligence and structured planning with an Agent that can inspect files and apply edits. Shell commands, MCP calls, and direct URL requests require approval.

## Highlights

- Terminal-first workflow built with OpenTUI.
- Streaming AI responses from your selected AI provider.
- Agent mode with inline file-change diffs and per-action revert.
- Approval prompts before shell commands, direct URL requests, and MCP calls.
- Plan mode for structured implementation planning.
- Ask mode for read-only codebase questions.
- OpenRouter, OpenAI, Anthropic, Google, and xAI model selection from inside the terminal UI.
- Supports multiple themes with live preview and persistent selection.
- Optional web search and crawling with Firecrawl.
- MCP server tools in Agent mode, with approval before each call.
- Persistent local sessions and configuration under `~/.orey`.
- Native binaries for Linux, macOS, and Windows.

## Installation & Setup

### npm

The npm package is named `orey-ai`. The command is named `orey`:

```bash
npm install -g orey-ai
orey --version # Verify the installation
```

The package installs the native binary for your operating system and CPU architecture automatically.

### GitHub Releases

You can also download a standalone binary from the [releases page](https://github.com/rupam2232/orey/releases).

| Platform | Archive |
|----------|---------|
| Linux x64 | `orey-linux-x64.tar.gz` |
| Linux ARM64 | `orey-linux-arm64.tar.gz` |
| Linux x64 musl | `orey-linux-x64-musl.tar.gz` |
| Linux ARM64 musl | `orey-linux-arm64-musl.tar.gz` |
| Linux x64 baseline | `orey-linux-x64-baseline.tar.gz` |
| Linux x64 baseline musl | `orey-linux-x64-baseline-musl.tar.gz` |
| macOS Intel | `orey-darwin-x64.zip` |
| macOS Apple Silicon | `orey-darwin-arm64.zip` |
| macOS Intel baseline | `orey-darwin-x64-baseline.zip` |
| Windows x64 | `orey-windows-x64.zip` |
| Windows ARM64 | `orey-windows-arm64.zip` |
| Windows x64 baseline | `orey-windows-x64-baseline.zip` |

The x64 baseline builds are for older processors without AVX2. Extract the
matching archive and run the binary:

```bash
./orey
```

On Windows PowerShell, run:

```powershell
.\orey.exe
```

Release archives are standalone binaries, not operating-system installers. They include the Bun runtime, so you don't need Bun or Node.js installed separately. To run `orey` from any directory, place the extracted binary in a directory on your `PATH`.

## Update

Use the same installation method you originally chose.

For npm:

```bash
npm install --global orey-ai@latest
```

For a standalone release, download and extract the newest archive from the [releases page](https://github.com/rupam2232/orey/releases), then replace the existing binary on your `PATH`.

Verify the installed version:

```bash
orey --version
```

## Usage

Start Orey from inside the repository you want to work on:

```bash
cd path/to/project
orey
```

On the first run:

1. Type `/models` to open model settings.
2. Select a provider.
3. Enter that provider's API key.
4. Choose a model.
5. Return to the home page and describe what you want to do.

Orey stores local configuration in:

```text
~/.orey/config.json
```

Local sessions are stored in:

```text
~/.orey/sessions/
```

## Modes

Orey includes three focused modes:

| Mode | Use it for |
|------|------------|
| **Agent** | Inspect and edit files, run shell commands, and use MCP tools with approval |
| **Plan** | Inspect the workspace and create an implementation plan; no file edits, shell, or MCP tools |
| **Ask** | Answer questions with read-only workspace access; no file edits, shell, or MCP tools |

Use `/modes` or press **Tab** to switch modes.

## Commands

Type `/` in the prompt to open the command menu.

```text
/new       Start a new session
/modes     Switch between Agent, Plan, and Ask modes
/models    Configure the provider, API key, and model
/mcp       Manage configured MCP servers
/themes     Preview and choose the terminal color theme
/web       Configure Firecrawl web access
/sessions  Browse previous local sessions
/exit      Quit Orey
```

## Mention

Use `@` in the prompt to find and mention workspace files or folders:

```text
@<name>      Browse files and folders
```

Search matches the full path, so `@example` can find folders and files in any
location. Select a folder or file to mention it directly. Use braces for paths with spaces, such as
`@{sample project/example folder/example file.ts}`. Workspace suggestions and
Orey's file tools exclude protected paths and root `.gitignore` entries. Shell
commands and MCP tools remain separate capabilities that require user approval.

## Themes

Use `/themes` from the home screen or inside a session to open the theme selector.

Use the arrow keys or mouse to preview a theme. The interface updates immediately.
Press **Enter** to save the selected theme. Closing the selector without confirming
restores the previously saved theme. The selection is stored in
`~/.orey/config.json` and is restored the next time Orey starts.

## Model Providers

Orey supports [OpenRouter](https://openrouter.ai/), [OpenAI](https://openai.com/), [Anthropic](https://www.anthropic.com/), [Google AI](https://ai.google.dev/), and [xAI](https://x.ai/).

Use `/models` to select a provider, enter its API key, and choose a model. Orey retrieves the available models directly from the selected provider. You can also enter a model ID manually if it is not shown in the list. Your active provider and model are saved and restored when Orey restarts.

Create and manage API keys from the provider you choose:

- [OpenRouter API keys](https://openrouter.ai/keys)
- [OpenAI API keys](https://platform.openai.com/api-keys)
- [Anthropic API keys](https://console.anthropic.com/settings/keys)
- [Google AI Studio API keys](https://aistudio.google.com/app/apikey)
- [xAI API keys](https://console.x.ai/)

## Reviewing Agent Changes

File and folder mutations are applied immediately. Orey shows each mutation as a tool call in chat, with its diff or result available by expanding the entry. Use **Revert** beside an individual file or folder change to undo that action. Revert history stays in memory while Orey is open; after restarting the app, previous changes remain visible in chat but can no longer be reverted.

Before running a shell command or making a direct URL request, Orey displays an approval card with the command and working directory, or the HTTP method and URL. MCP calls also show the server, tool, and arguments before execution. You can allow each request once or reject it.

## Web Access

Web search and crawling are optional and use [Firecrawl](https://www.firecrawl.dev/). Configure a Firecrawl API key using the steps below.

1. Create a Firecrawl API key.
2. Open `/web` in Orey.
3. Enter the key.
4. Press `Alt+W` to enable or disable web search and crawling.

The `fetch_url` tool is separate from Firecrawl: it makes a direct HTTP request and asks for your approval before each request. Redirects are followed after approval. It does not require Firecrawl to be configured.

## Agent Skills

Orey discovers Agent Skills from these shared
locations:

```text
<workspace>/.agents/skills/<skill-name>/SKILL.md
<workspace>/.agent/skills/<skill-name>/SKILL.md
~/.agents/skills/<skill-name>/SKILL.md
~/.agent/skills/<skill-name>/SKILL.md
```

For a nested working directory, Orey also checks both `.agents/skills/` and
`.agent/skills/` in each parent directory up to the nearest Git repository
root. More-specific workspace locations take precedence over parent and global
locations. When duplicate names exist at the same directory level,
`.agents/skills/` takes precedence over `.agent/skills/`.

Each skill folder needs a `SKILL.md` with YAML frontmatter containing a
lowercase, hyphenated `name` matching the folder name and a `description`:

```markdown
---
name: test-changes
description: Finds and runs relevant tests after a code change.
---

# Test changes

Follow the repository's documented test workflow.
```

Type `/` in the prompt to browse available skills, or invoke one directly with
`/test-changes` followed by an optional request. Orey supplies skill names and
descriptions to the model for relevance matching; it reads the full instructions
when a skill is explicitly invoked or the model selects it. An explicitly
invoked skill remains active for related follow-up prompts in the same session;
invoking another skill switches the active skill. Skill instructions do not grant
permission to run scripts or other irreversible actions without manual user approval.

## MCP Servers

Orey can connect to Model Context Protocol (MCP) servers using the AI SDK MCP
client. MCP server settings are kept separately from general settings in:

```text
~/.orey/mcp-config.json
```

Use `/mcp` to add, edit, enable, disable, test, or remove servers from the
terminal interface. The first server you add creates the config file for you.
Press **O** in `/mcp` to open the raw JSON file in your operating system's
default editor. You can also edit it manually; local servers use the `local`
type and start as child processes, while remote servers use the `http` type:

Example only; replace the names and placeholder values with details for your
MCP servers:

```json
{
  "mcpServers": {
    "example-local-server": {
      "type": "local",
      "command": "<your-local-server-command>",
      "args": ["<server-argument>"],
      "env": {
        "SERVICE_API_KEY": "${API_KEY}"
      },
      "enabled": true,
      "tools": ["*"]
    },
    "example-remote-server": {
      "type": "http",
      "url": "https://example.com/mcp",
      "headers": {
        "X-Api-Key": "${API_KEY}"
      },
      "enabled": true,
      "tools": ["*"]
    }
  }
}
```

MCP settings are stored locally, so you can put
API keys directly in the file if you prefer. To supply a key through an
environment variable instead, use a `${VARIABLE_NAME}` reference in a local
server's `env` value or a remote server's `headers` value. For example,
`${API_KEY}` is resolved from the `API_KEY` environment variable when Orey
connects to the server; set that variable in the environment before launching
Orey. Variable references are supported in these `env` and `headers` values.

Each server can optionally set `"enabled": false` to disable it, and `tools`
can be `"*"` or a list of allowed tool names. When omitted, all server tools are
allowed.

MCP tools are available in **Agent** mode only. Orey asks
for approval before every MCP call. Each tool gets one provider-compatible name
that Orey uses for model calls, chat history, and approval cards. For example,
the `read_file` tool from a server named `filesystem` is shown as
`mcp_filesystem_read_file`. Names use lowercase letters, digits, and underscores
and are limited to 64 characters. Long names get a deterministic suffix, and
Orey reports a collision instead of silently replacing a tool. Orey keeps the
original server and tool names for routing calls to the MCP server. Approved
tool arguments and results may be saved with the session. MCP connections time
out after 30 seconds; tool calls time out after 60 seconds and their output is
capped.

> [!WARNING]
> Only configure MCP servers you trust. Local entries execute the configured
command, and remote entries send requests and configured headers to the
configured server. Orey rejects redirects and requires HTTPS for non-local HTTP
servers. The HTTP transport does not provide DNS-rebinding or private-network
address protection, so do not use untrusted remote server URLs.

## CLI Options

```bash
orey --help
orey --version
```

Run `orey` without an option to open the interactive terminal interface.

## Configuration & Privacy

Orey is free to use. There is no Orey subscription, usage fee, or hosted account. You bring your own provider credentials and pay the provider directly for whatever usage your provider account incurs.

Privacy is a core part of Orey:

- **Your keys, your accounts:** You provide and manage your own AI provider and Firecrawl API keys.
- **Local storage:** Configuration and session data are stored locally under `~/.orey`.
- **No Orey backend:** Orey does not send your data to an Orey-owned server, private database, or hosted storage service.
- **No tracking:** Orey does not include analytics, telemetry, or usage tracking.
- **Explicit model requests:** Repository content and prompts leave your machine only when they are needed for a request to the AI model you selected. Model providers then handle that data under their own policies.
- **Firecrawl requests:** Web search and crawling use your Firecrawl account and are subject to Firecrawl's policies.
- **MCP servers:** Configured servers run locally or receive requests from Orey. Review the server configuration and requested tool arguments before approving a call.
- **Direct URL requests:** `fetch_url` contacts the requested site directly after you approve each request. Redirects are followed, and the destination site may receive the request.

Orey does not silently collect or retain your project data. Keep `~/.orey/config.json` and `~/.orey/mcp-config.json` private because they may contain credentials.

## Releases

Orey releases publish two distribution forms:

- `orey-ai` on npm, with platform-specific optional binary packages.
- Standalone platform archives on GitHub Releases.

The npm package installs the correct native binary automatically. Release archives are standalone binaries that users can place on their `PATH`.

## Contributing

Issues and pull requests are welcome. Please include a clear description of the change and how you verified it.

## License

Orey is released under the [MIT License](LICENSE).
