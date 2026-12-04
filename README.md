# herdr agents — Stream Deck plugin

Live [herdr](https://herdr.dev) agent status on your Stream Deck, via the Elgato
Stream Deck app (macOS) or [OpenDeck](https://github.com/nekename/OpenDeck) (Linux).

See which of your AI coding agents are running, busy, blocked, or finished — at a
glance, on physical keys. Press a key to jump straight to that agent's pane and
bring your terminal to the foreground. No more hunting through tabs to find the
agent that's waiting on you.

![herdr agents running on a Stream Deck Mini](docs/deck.png)

## What it does

- **One key per agent.** Each key mirrors a live herdr agent: project label +
  status color + a monochrome logo of the agent type (Claude, Codex, …).
- **Status at a glance** — color and glyph encode `working` / `blocked` / `done`
  / `idle` (see the table below).
- **Press = focus.** A short press runs `herdr agent focus` for that pane *and*
  raises the host terminal app, so the agent is actually on screen even if the
  terminal was in the background.
- **Long-press = pin.** Holding a key pins the agent — it jumps to the front,
  stays visible even when it goes idle, and gets a pushpin badge. Pins are
  in-memory (reset when the plugin restarts).
- **Morphing pager key.** When any agent needs attention it becomes a
  "jump to the next blocked/done agent" key (cycles on repeat presses);
  otherwise it pages through the agent grid. One key, both jobs — fits the 6-key
  Mini.
- **Active notifications.** When an agent flips to `blocked` or `done` you get a
  herdr notification with a sound (`request` / `done`) and the key flashes — even
  when you're not looking at the deck.
- **Active agents first.** Working/blocked/done agents get the earliest slots;
  idle agents are still shown after them, so placed keys don't sit black.
- **Instant updates.** Refreshes on herdr socket events (push), with a slow
  safety-net poll as a backstop — no busy 1-second polling.

## Status → key

| status   | color      | glyph | meaning           |
|----------|------------|-------|-------------------|
| working  | orange     | ●     | running now        |
| blocked  | red        | ▲     | wants you          |
| done      | green      | ✓     | finished, unseen   |
| idle     | grey       | ○     | waiting (shown after active) |
| unknown  | near-black | ·     | —                  |
| empty    | black      |       | no agent in slot   |

## Tested on

- **Stream Deck Mini** (6 keys) and **Stream Deck MK.2** (15 keys)
- macOS 26 (Apple Silicon)
- Elgato Stream Deck app **7.4.2**
- Linux with **OpenDeck** (system Node.js 20+)
- **herdr 0.8.0**

The plugin is keypad-only and works on any Stream Deck model with keys. It pages
by the number of Agent Slot keys you place, so no deck-size setting is needed.

## Requirements

- macOS 12+ with the [Elgato Stream Deck](https://www.elgato.com/stream-deck)
  app 7.1+, **or** Linux with [OpenDeck](https://github.com/nekename/OpenDeck)
- [Node.js](https://nodejs.org) 20 or newer on the `PATH` (OpenDeck runs Node
  plugins with the system `node`)
- [herdr](https://herdr.dev) 0.8.0+ installed and running (`herdr` on your `PATH`)
- To build from source: [Bun](https://bun.sh) and Node.js 24

## Install

### Linux (OpenDeck)

OpenDeck already supports Stream Deck Node.js plugins, so the build output can be
linked straight into its plugins directory. You need Node.js 20+ on the `PATH`
OpenDeck inherits (check with `node --version`).

```bash
git clone https://github.com/timvdhoorn/stream-deck-herdr-plugin.git
cd stream-deck-herdr-plugin
bun install
bun run build

# OpenDeck plugin directory (standard install)
mkdir -p ~/.config/opendeck/plugins
ln -s "$PWD/dev.timvdhoorn.herdr-agents.sdPlugin" ~/.config/opendeck/plugins/

# Restart OpenDeck to pick up the plugin
killall opendeck 2>/dev/null; opendeck &
```

The plugin folder ships a `manifest.linux.json` platform override, which OpenDeck
merges on Linux (the main `manifest.json` stays macOS-valid for the Elgato app).

For the Flatpak build, use
`~/.var/app/me.amankhanna.opendeck/config/opendeck/plugins/` instead. Plugin logs
are written to `~/.local/share/opendeck/logs/plugins/`.

### macOS (Elgato Stream Deck)

```bash
git clone https://github.com/timvdhoorn/stream-deck-herdr-plugin.git
cd stream-deck-herdr-plugin
bun install
bun run build

# enable Stream Deck developer mode (one-time), then link + start the plugin
bunx streamdeck dev
bunx streamdeck link dev.timvdhoorn.herdr-agents.sdPlugin
bunx streamdeck restart dev.timvdhoorn.herdr-agents
```

### As a packaged plugin (macOS)

Produce a double-clickable `.streamDeckPlugin` installer:

```bash
bun run build
bunx streamdeck pack dev.timvdhoorn.herdr-agents.sdPlugin
```

This writes `dev.timvdhoorn.herdr-agents.streamDeckPlugin` — double-click it to
install into the Stream Deck app.

## Layout & usage

In the Stream Deck app (or OpenDeck), drag the two actions from the **herdr**
category onto your keys. The page size follows the number of **Agent Slot** keys
you place, so both the 6-key Mini and the 15-key MK.2 work without configuration.

Stream Deck MK.2 (8 slots + pager):

```
[ Slot 0 ][ Slot 1 ][ Slot 2 ][ Slot 3 ][ Slot 4 ]
[ Slot 5 ][ Slot 6 ][ Slot 7 ][ Pager  ][        ]
```

Stream Deck Mini (5 slots + pager):

```
[ Slot 0 ][ Slot 1 ][ Slot 2 ]
[ Slot 3 ][ Slot 4 ][ Pager  ]
```

- **Agent Slot** — set its `slotIndex` (0–7) in the Property Inspector. Each slot
  shows one agent.
  - *Short press* → focus that agent's pane + raise the terminal.
  - *Long press* → pin/unpin the agent.
  - **Display** → `Project` labels the agent with the basename of its foreground
    process's working directory (`foreground_cwd`, falling back to the pane
    `cwd`). `Terminal title` uses the terminal title instead.
- **Pager** — jumps to the next agent needing attention, or pages the grid when
  none do. Pages hold as many agents as you have Agent Slot keys.

Prefer a flat, no-paging layout? Place eight **Agent Slot** keys (`slotIndex`
0–7) on an MK.2 (or five, `0–4`, on a Mini) and skip the pager.

### Opening the Property Inspector (PI)

The Property Inspector is the settings panel for an action — "PI" is the Stream
Deck SDK name for it. For this plugin it is `ui/slot.html`, where you set
**Slot**, **Display**, and the global **SSH remote** / **Remote socket** fields.

- **OpenDeck (Linux):** open the OpenDeck window, select the profile that holds
  the keys (e.g. **Herdr**), then **left-click** an Agent Slot key in the app.
  The PI opens on the side. Always click the key in the on-screen app to edit
  settings; clicking the physical key on the deck just presses it.
- **Elgato Stream Deck (macOS):** select the Agent Slot key in the app; the
  settings panel appears on the right.
- If nothing appears, check that the key is selected in the correct profile and
  that the plugin is enabled under Settings → Plugins.

## Remote herdr over SSH

By default the plugin talks to the herdr server on the machine the Stream Deck
is attached to. If your agents run on another box (and you attach to them with
`herdr --remote <host>`), point the plugin at that box instead. Setup is three
steps; step 1 is one-time SSH plumbing.

### 1. One-time: key-based SSH to the agent box

The plugin runs `ssh` in the background with `BatchMode=yes` — it can never
prompt for a password, so password-only SSH will not work. From the Stream
Deck machine:

```bash
# create a key if you don't have one (Enter twice = no passphrase)
ssh-keygen -t ed25519

# install it on the agent box (enter your password one last time)
ssh-copy-id me@agentbox

# verify — this is exactly what the plugin does, and it must print "ok"
# with no password or host-key prompt:
ssh -o BatchMode=yes me@agentbox 'echo ok'
```

If that last command prints `ok`, the plugin will connect. Optional but
recommended: give the box an alias in `~/.ssh/config` and use the alias
everywhere (the plugin setting, `herdr --remote`, plain `ssh`):

```
Host agentbox
    HostName 192.168.1.50
    User me
```

You also need herdr installed on the Stream Deck machine: the CLI runs
locally and talks to the remote server's socket, so keep the two herdr
versions compatible.

### 2. Point the plugin at the box

1. Open any **Agent Slot** key's Property Inspector (see *Opening the Property
   Inspector* above).
2. Set **SSH remote** to the target from step 1 (`me@agentbox`, or the
   `agentbox` alias). These settings are global — set once, applies to every
   key.
3. Leave **Remote socket** empty unless the remote herdr uses a non-default
   socket path (`~/.config/herdr/herdr.sock`).

### 3. Verify

Keys should populate with the remote agents within a few seconds, and status
changes should track live. Press a key: the pane switches inside your
`herdr --remote` attach and your local terminal comes to the front.

Clear **SSH remote** to go back to local mode; changes apply immediately, no
restart needed.

### Troubleshooting

| Symptom | Cause / fix |
|---------|-------------|
| Step 1's verify asks for a password | The key isn't installed — rerun `ssh-copy-id`. |
| Verify asks "authenticity of host …?" | Host key not yet trusted: answer `yes` once by hand; the plugin never gets this prompt. |
| Verify works only after a passphrase prompt | Passphrase-protected key. Either strip it (`ssh-keygen -p`, empty new passphrase) or load it into the agent (`ssh-add`; on macOS add `--apple-use-keychain` + `UseKeychain yes` in `~/.ssh/config`). |
| Verify prints extra text before `ok` | Harmless — the plugin tolerates shell-rc noise. |
| Keys stay blank in remote mode | Check the plugin log (`~/Library/Logs/ElgatoStreamDeck/` on macOS, `~/.local/share/opendeck/logs/plugins/` on Linux; plugin has debug enabled) for `herdr connection:` and `tunnel:` lines — they name the failing step. |
| Keys go blank when an agent finishes | Not expected: idle agents are shown after active ones. Long-press an idle agent to pin it to the front. |

### How it works

The plugin keeps a single `ssh -N -L local.sock:remote.sock` Unix-socket
forward alive (auto-reconnect with backoff) and points both the local `herdr`
CLI (via `HERDR_SOCKET_PATH`) and its event subscription at the forwarded
socket. Focusing an agent switches the pane on the server, which your
`herdr --remote` attach mirrors, and the terminal raise still happens locally —
so "press = focus" works exactly as in the local setup. ssh is spawned without
a shell and the target is passed after `--`, so the settings text can't inject
options.

## Configuration

| Env var | Default | Purpose |
|---------|---------|---------|
| `HERDR_DECK_TERMINAL_APP` | `iTerm` (macOS) / `Ghostty` (Linux) | On macOS: AppleScript name of the terminal app that hosts herdr (`Terminal`, `Ghostty`, `WezTerm`, …). On Linux: window name/title matched by `wmctrl -a` (falling back to `xdotool search --name … windowactivate`). |
| `HERDR_DECK_TERMINAL_CMD` | unset | Shell command run to raise the terminal, overriding the built-in behaviour. Useful on Wayland, where `wmctrl`/`xdotool` cannot raise native windows. |
| `HERDR_DECK_HERDR_BIN` | `herdr` | Absolute path or command name for the herdr CLI, for when it is not on the `PATH` inherited by the plugin. |

On Linux, the plugin prepends `~/.local/bin`, `/usr/local/bin`, `/usr/bin`,
`/bin`, and `/snap/bin` to `PATH` before calling `herdr`. Terminal raising uses
`wmctrl` or `xdotool` by default; if neither is installed (or on Wayland, where
X11 tools cannot raise native windows) set `HERDR_DECK_TERMINAL_CMD` instead.

### Wayland (GNOME): raising the terminal

Wayland blocks `wmctrl`/`xdotool` from raising native windows, so use the
[Activate Window By Title](https://extensions.gnome.org/extension/5021/activate-window-by-title/)
GNOME extension and point `HERDR_DECK_TERMINAL_CMD` at its D-Bus method.

1. Install and enable the extension (GNOME 45–51), then verify it can see the
   Ghostty window:

   ```bash
   gdbus call --session --dest org.gnome.Shell \
     --object-path /de/lucaswerkmeister/ActivateWindowByTitle \
     --method de.lucaswerkmeister.ActivateWindowByTitle.activateByWmClass \
     'com.mitchellh.ghostty'
   ```

   It should print `(true,)`. If `false`, find the correct WM_CLASS in Looking
   Glass (`Alt`+`F2`, `lg`):

   ```js
   global.get_window_actors().map(a => a.get_meta_window()).map(w => w.get_wm_class())
   ```

2. Set the command in the environment that launches OpenDeck. For a
   desktop-launched OpenDeck, add it to `~/.config/environment.d/` and log in
   again:

   ```sh
   # ~/.config/environment.d/herdr-deck.conf
   HERDR_DECK_TERMINAL_CMD=gdbus call --session --dest org.gnome.Shell --object-path /de/lucaswerkmeister/ActivateWindowByTitle --method de.lucaswerkmeister.ActivateWindowByTitle.activateByWmClass com.mitchellh.ghostty
   ```

   Or launch OpenDeck from a terminal for a one-off test:

   ```bash
   HERDR_DECK_TERMINAL_CMD='gdbus call --session --dest org.gnome.Shell \
     --object-path /de/lucaswerkmeister/ActivateWindowByTitle \
     --method de.lucaswerkmeister.ActivateWindowByTitle.activateByWmClass \
     com.mitchellh.ghostty' opendeck
   ```

3. Restart OpenDeck. Pressing an Agent Slot now focuses the herdr pane and
   raises Ghostty.

`activateByWmClass` targets the first Ghostty window, which is the wrong one when
you have several. Instead, give the herdr window a temporary unique title, then
activate by that exact title and restore it:

```sh
# ~/.config/environment.d/herdr-deck.conf
HERDR_DECK_TERMINAL_CMD="herdr terminal title set herdr-deck-activate >/dev/null && sleep 0.1 && gdbus call --session --dest org.gnome.Shell --object-path /de/lucaswerkmeister/ActivateWindowByTitle --method de.lucaswerkmeister.ActivateWindowByTitle.activateByTitle herdr-deck-activate && herdr terminal title clear >/dev/null"
```

`herdr terminal title set` marks the window that hosts herdr (the title is
restored by `clear`), so the deck always raises that window rather than another
Ghostty window. If you only ever have one Ghostty window, the simpler
`activateByWmClass com.mitchellh.ghostty` command above is fine.

As a fallback for multiple windows of the same class, you can make the extension
prefer the most recently used one:

```bash
gdbus call --session --dest org.gnome.Shell \
  --object-path /de/lucaswerkmeister/ActivateWindowByTitle \
  --method de.lucaswerkmeister.ActivateWindowByTitle.setSortOrder \
  'highest_user_time'
```

`HERDR_DECK_TERMINAL_CMD` is executed with `/bin/sh -c` (no shell on Windows),
so treat it as trusted configuration. It takes precedence over
`HERDR_DECK_TERMINAL_APP` and the built-in `wmctrl`/`xdotool` logic.

## How it works

A single store polls/streams `herdr agent list`, normalizes the agents, and
notifies both actions to re-render. All herdr I/O is isolated in
`src/herdr/*` (injected `run` for tests), the pure logic lives in `src/core/*`
(unit-tested with `bun test`), and the Stream Deck actions in `src/actions/*` are
thin glue. Key images are rendered as SVG data URIs for crisp text on the 80×80
keys.

## Development

```bash
bun test                    # run the unit tests
bunx tsc --noEmit           # type-check
bun run build               # bundle to …/bin/plugin.js
bun run watch               # macOS only: rebuild + restart via the Elgato CLI
```

`bun run watch` drives the Elgato Stream Deck app, so it does not work with
OpenDeck. On Linux, run `bun run build` and restart OpenDeck to reload the
plugin.

## License

[MIT](LICENSE) © Tim van der Hoorn
