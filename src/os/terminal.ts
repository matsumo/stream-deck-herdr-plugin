// src/os/terminal.ts
import { execFile } from "node:child_process";

export type RunFn = (cmd: string, args: string[]) => Promise<string>;

// Absolute path so the call survives Stream Deck's minimal launch PATH (osascript
// is a fixed macOS system binary).
const OSASCRIPT = "/usr/bin/osascript";

// AppleScript application name the host terminal answers to on macOS. iTerm2
// responds to "iTerm". On Linux the value is matched against window titles by
// wmctrl/xdotool instead. Override via HERDR_DECK_TERMINAL_APP.
export const DEFAULT_MAC_TERMINAL_APP = "iTerm";
export const DEFAULT_LINUX_TERMINAL_APP = "Ghostty";

export function defaultTerminalApp(platform: NodeJS.Platform = process.platform): string {
  return platform === "darwin" ? DEFAULT_MAC_TERMINAL_APP : DEFAULT_LINUX_TERMINAL_APP;
}

const defaultRun: RunFn = (cmd, args) =>
  new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: 4000, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        // Preserve errno (e.g. ENOENT) so callers can tell "tool missing" apart
        // from "tool ran but the window was not found".
        const wrapped = new Error(`${cmd} ${args.join(" ")} failed: ${stderr || err.message}`) as NodeJS.ErrnoException;
        wrapped.code = (err as NodeJS.ErrnoException).code;
        reject(wrapped);
      } else {
        resolve(stdout);
      }
    });
  });

export type TerminalActivator = { activate(): Promise<void> };

type Tool = "unknown" | "wmctrl" | "xdotool" | "none";

function isMissing(e: unknown): boolean {
  return typeof e === "object" && e !== null && (e as { code?: unknown }).code === "ENOENT";
}

// Bring the host terminal app to the foreground. `activate` is idempotent: if the
// app is already frontmost it is a no-op, so this can be called on every focus
// without a separate "is it focused?" check. Focusing a herdr pane only switches
// the pane *inside* herdr; raising the GUI app is what puts it on screen when the
// terminal was in the background.
//
// macOS: AppleScript via osascript (fixed system binary).
// Linux: wmctrl, falling back to xdotool, matched by window title. On Wayland
// these X11 tools may not be able to raise a window; a missing tool is treated
// as "feature unavailable" and never retried, so failures stay quiet.
//
// `command`, when set (HERDR_DECK_TERMINAL_CMD), overrides the platform default
// entirely. It is run through the system shell so users can wire a Wayland
// helper (e.g. the Activate Window By Title GNOME extension) with quoting.
export function createTerminalActivator(
  opts: { run?: RunFn; app?: string; platform?: NodeJS.Platform; command?: string } = {},
): TerminalActivator {
  const run = opts.run ?? defaultRun;
  const platform = opts.platform ?? process.platform;
  const configured = opts.app?.trim();
  const app = configured ? configured : defaultTerminalApp(platform);

  const custom = opts.command?.trim();
  if (custom) {
    const win = platform === "win32";
    const shell = win ? "cmd.exe" : "/bin/sh";
    return {
      async activate() {
        await run(shell, [win ? "/c" : "-c", custom]);
      },
    };
  }

  if (platform === "darwin") {
    return {
      async activate() {
        await run(OSASCRIPT, ["-e", `tell application "${app}" to activate`]);
      },
    };
  }

  if (platform !== "linux" || app === "") {
    return { async activate() {} };
  }

  let tool: Tool = "unknown";

  const wmctrl = (): Promise<string> => run("wmctrl", ["-a", app]);
  const xdotool = (): Promise<string> => run("xdotool", ["search", "--name", app, "windowactivate"]);

  return {
    async activate() {
      if (tool === "none") return;
      if (tool === "wmctrl") {
        await wmctrl();
        return;
      }
      if (tool === "xdotool") {
        await xdotool();
        return;
      }
      // First call: probe which tool exists. A non-ENOENT failure means the tool
      // ran (window not found, no display, ...) and is reported to the caller.
      try {
        await wmctrl();
        tool = "wmctrl";
        return;
      } catch (e) {
        if (!isMissing(e)) throw e;
      }
      try {
        await xdotool();
        tool = "xdotool";
        return;
      } catch (e) {
        if (!isMissing(e)) throw e;
      }
      tool = "none";
    },
  };
}
