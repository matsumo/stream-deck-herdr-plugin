import { test, expect } from "bun:test";
import {
  createTerminalActivator,
  DEFAULT_LINUX_TERMINAL_APP,
  DEFAULT_MAC_TERMINAL_APP,
  defaultTerminalApp,
  type RunFn,
} from "./terminal";

function missing(): Error {
  return Object.assign(new Error("not found"), { code: "ENOENT" });
}

test("default app is iTerm on macOS and Ghostty on Linux", () => {
  expect(defaultTerminalApp("darwin")).toBe(DEFAULT_MAC_TERMINAL_APP);
  expect(defaultTerminalApp("linux")).toBe(DEFAULT_LINUX_TERMINAL_APP);
  expect(DEFAULT_MAC_TERMINAL_APP).toBe("iTerm");
  expect(DEFAULT_LINUX_TERMINAL_APP).toBe("Ghostty");
});

test("macOS runs osascript to activate the configured app", async () => {
  const calls: string[][] = [];
  const run: RunFn = async (cmd, args) => {
    calls.push([cmd, ...args]);
    return "";
  };
  await createTerminalActivator({ run, platform: "darwin", app: "Ghostty" }).activate();
  expect(calls[0]).toEqual(["/usr/bin/osascript", "-e", 'tell application "Ghostty" to activate']);
});

test("macOS defaults to iTerm", async () => {
  const calls: string[][] = [];
  const run: RunFn = async (cmd, args) => {
    calls.push([cmd, ...args]);
    return "";
  };
  await createTerminalActivator({ run, platform: "darwin" }).activate();
  expect(calls[0][2]).toBe(`tell application "${DEFAULT_MAC_TERMINAL_APP}" to activate`);
});

test("Linux defaults to Ghostty via wmctrl", async () => {
  const calls: string[][] = [];
  const run: RunFn = async (cmd, args) => {
    calls.push([cmd, ...args]);
    return "";
  };
  await createTerminalActivator({ run, platform: "linux" }).activate();
  expect(calls[0]).toEqual(["wmctrl", "-a", "Ghostty"]);
});

test("Linux honors the configured window name", async () => {
  const calls: string[][] = [];
  const run: RunFn = async (cmd, args) => {
    calls.push([cmd, ...args]);
    return "";
  };
  await createTerminalActivator({ run, platform: "linux", app: "WezTerm" }).activate();
  expect(calls[0]).toEqual(["wmctrl", "-a", "WezTerm"]);
});

test("Linux falls back to xdotool when wmctrl is missing", async () => {
  const calls: string[][] = [];
  const run: RunFn = async (cmd, args) => {
    calls.push([cmd, ...args]);
    if (cmd === "wmctrl") throw missing();
    return "";
  };
  await createTerminalActivator({ run, platform: "linux" }).activate();
  expect(calls).toEqual([
    ["wmctrl", "-a", "Ghostty"],
    ["xdotool", "search", "--name", "Ghostty", "windowactivate"],
  ]);
});

test("Linux is a quiet no-op when neither tool exists", async () => {
  const calls: string[][] = [];
  const run: RunFn = async (cmd, args) => {
    calls.push([cmd, ...args]);
    throw missing();
  };
  const activator = createTerminalActivator({ run, platform: "linux" });
  await activator.activate();
  await activator.activate();
  expect(calls).toHaveLength(2);
});

test("other platforms are a no-op", async () => {
  const calls: string[][] = [];
  const run: RunFn = async (cmd, args) => {
    calls.push([cmd, ...args]);
    return "";
  };
  await createTerminalActivator({ run, platform: "win32" }).activate();
  expect(calls).toHaveLength(0);
});

test("HERDR_DECK_TERMINAL_CMD overrides the platform default via the shell", async () => {
  const calls: string[][] = [];
  const run: RunFn = async (cmd, args) => {
    calls.push([cmd, ...args]);
    return "";
  };
  const cmd = "  gdbus call --session --dest org.gnome.Shell --method x.y 'hello world'  ";
  await createTerminalActivator({ run, platform: "linux", command: cmd }).activate();
  expect(calls).toEqual([["/bin/sh", "-c", cmd.trim()]]);
});

test("blank HERDR_DECK_TERMINAL_CMD falls back to the platform default", async () => {
  const calls: string[][] = [];
  const run: RunFn = async (cmd, args) => {
    calls.push([cmd, ...args]);
    return "";
  };
  await createTerminalActivator({ run, platform: "linux", command: "   " }).activate();
  expect(calls[0]).toEqual(["wmctrl", "-a", "Ghostty"]);
});
