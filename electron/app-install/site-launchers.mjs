// The text of a published app's launcher: a macOS bundle's Info.plist and executable, a Linux desktop entry, and the
// options of a Windows shortcut. Every one names the site's key (site-link.mjs), which is how the installer
// recognises a launcher as its own. Mirrors launchers.mjs for the local-app kind, kept separate so the two kinds'
// id markers, bundle ids and manifest never collide.
import { HOST_BUNDLE_ID, validBundleId } from "./names.mjs";
import { siteLauncherLink, validSiteKey } from "../site-link.mjs";

export const MAC_ID_KEY = "VietDuoSiteApp";
export const LINUX_ID_KEY = "X-VietDuo-SiteApp";
export const MAC_EXECUTABLE = "launcher";
export const MAC_ICON = "AppIcon";

const xml = (value) => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);

export const siteBundleId = (key, host = HOST_BUNDLE_ID) => `${validBundleId(host) ? host : HOST_BUNDLE_ID}.siteapp.${key}`;
export const siteWindowsAppUserModelId = (key) => `${HOST_BUNDLE_ID}.siteapp.${key}`;

/** LSUIElement is true for the same reason as a local app's launcher (launchers.mjs): a thin shell script, no Dock
 * tile or menu bar of its own, VietDuo's own window is what the person sees. */
export function siteMacInfoPlist({ key, name, hostBundleId = HOST_BUNDLE_ID, icon = true }) {
  if (!validSiteKey(key)) throw new Error("invalid site key");
  const entries = [
    ["CFBundleDevelopmentRegion", "en"],
    ["CFBundleDisplayName", name],
    ["CFBundleExecutable", MAC_EXECUTABLE],
    ...(icon ? [["CFBundleIconFile", MAC_ICON]] : []),
    ["CFBundleIdentifier", siteBundleId(key, hostBundleId)],
    ["CFBundleInfoDictionaryVersion", "6.0"],
    ["CFBundleName", name],
    ["CFBundlePackageType", "APPL"],
    ["CFBundleShortVersionString", "1.0"],
    ["CFBundleVersion", "1"],
    [MAC_ID_KEY, key],
  ];
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
    '<plist version="1.0">',
    "<dict>",
    ...entries.map(([key2, value]) => `  <key>${key2}</key>\n  <string>${xml(value)}</string>`),
    "  <key>LSUIElement</key>\n  <true/>",
    "  <key>NSHighResolutionCapable</key>\n  <true/>",
    "</dict>",
    "</plist>",
    "",
  ].join("\n");
}

export function siteMacPlistKey(text) {
  const match = new RegExp(`<key>${MAC_ID_KEY}</key>\\s*<string>([a-f0-9]+)</string>`).exec(String(text));
  return match ? match[1] : null;
}

const shellQuote = (value) => `'${String(value).replaceAll("'", "'\\''")}'`;

export function siteMacLauncherScript({ key, hostBundleId = HOST_BUNDLE_ID }) {
  const link = shellQuote(siteLauncherLink(key));
  const host = shellQuote(validBundleId(hostBundleId) ? hostBundleId : HOST_BUNDLE_ID);
  return `#!/bin/sh\n/usr/bin/open -b ${host} ${link} 2>/dev/null || exec /usr/bin/open ${link}\n`;
}

const desktopString = (value) => String(value).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/\t/g, "\\t").replace(/\r/g, "\\r");
const execArgument = (value) => `"${String(value).replace(/["`$\\]/g, (c) => `\\${c}`)}"`.replace(/%/g, "%%");

export function siteDesktopEntry({ key, name, executable, iconPath }) {
  if (typeof executable !== "string" || !executable) throw new Error("no executable");
  return [
    "[Desktop Entry]",
    "Type=Application",
    "Version=1.0",
    `Name=${desktopString(name)}`,
    `Exec=${desktopString(`${execArgument(executable)} ${execArgument(siteLauncherLink(key))}`)}`,
    ...(iconPath ? [`Icon=${desktopString(iconPath)}`] : []),
    "Terminal=false",
    "Categories=Network;",
    `${LINUX_ID_KEY}=${key}`,
    "",
  ].join("\n");
}

export function siteDesktopEntryKey(text) {
  const match = new RegExp(`^${LINUX_ID_KEY}=([a-f0-9]+)$`, "m").exec(String(text));
  return match ? match[1] : null;
}

export function siteWindowsShortcut({ key, name, executable, iconPath }) {
  if (typeof executable !== "string" || !executable) throw new Error("no executable");
  return {
    target: executable,
    args: siteLauncherLink(key),
    description: name,
    ...(iconPath ? { icon: iconPath, iconIndex: 0 } : {}),
    appUserModelId: siteWindowsAppUserModelId(key),
  };
}

export function siteWindowsWindowDetails({ key, name, executable, iconPath }) {
  return {
    appId: siteWindowsAppUserModelId(key),
    ...(iconPath ? { appIconPath: iconPath, appIconIndex: 0 } : {}),
    relaunchCommand: `"${executable}" ${siteLauncherLink(key)}`,
    relaunchDisplayName: name,
  };
}
