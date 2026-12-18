// The phone tool's MCP proxy for one turn: its own capability, this server's address, and the adb and device it uses.
type PhoneTurn = { botId: string; threadId: string; generation: string };
type PhoneCapability = PhoneTurn & { depth: 0; kind: "phone"; skillAuthoring: false; createdBots: 0; openedThreads: 0 };

export function phoneIntegrationSpec(turn: PhoneTurn, deps: { mint(input: PhoneCapability): string; port: number; proxyPath: string; nodeFlags: Record<string, string>; env?: NodeJS.ProcessEnv }) {
  const token = deps.mint({
    ...turn,
    depth: 0,
    kind: "phone",
    skillAuthoring: false,
    createdBots: 0,
    openedThreads: 0,
  });
  const from = deps.env ?? process.env;
  const env: Record<string, string> = {
    ...deps.nodeFlags,
    VIETDUO_PHONE_TOKEN: token,
    VIETDUO_HARNESS_URL: `http://127.0.0.1:${deps.port}`,
  };
  if (from.VIETDUO_ADB_PATH) env.VIETDUO_ADB_PATH = from.VIETDUO_ADB_PATH;
  if (from.VIETDUO_RESOURCES_PATH) env.VIETDUO_RESOURCES_PATH = from.VIETDUO_RESOURCES_PATH;
  if (from.PH_ANDROID_SERIAL) env.PH_ANDROID_SERIAL = from.PH_ANDROID_SERIAL;
  return { command: process.execPath, args: [deps.proxyPath], env };
}
