import { TOOL_BRIDGE_ENV } from "./agents-bridge.ts";
import { TOOL_LIMIT_ENV } from "../tool-count-limit.ts";
import { TOOL_SCHEMA_PROFILE_ENV } from "../tool-schema-profile.ts";
import { DEFER_TOOLS_ENV } from "./agents-claude-defer.ts";

/** The settings the harness gives the agents MCP server, and the only ones a request may carry over HTTP. */
export const AGENTS_MCP_ENV = ["VIETDUO_BOT_ID", "VIETDUO_THREAD_ID", "VIETDUO_EXTERNAL_RUNTIME", "VIETDUO_CHIEF_OF_STAFF",
  "VIETDUO_SKILL_AUTHORING_ENABLED", "VIETDUO_SKILL_BURGER", "VIETDUO_MEMORY_ENABLED", "VIETDUO_SHARED_COMPUTERS_ENABLED", "VIETDUO_CLOUD_HOME", "VIETDUO_VOICE_NOTES", "VIETDUO_SPEECH",
  "VIETDUO_X_RESEARCH", "VIETDUO_RESEARCH", "VIETDUO_TEAM_PEOPLE", "VIETDUO_TEAM_BOARD", "VIETDUO_VIETDUO", "VIETDUO_COMPUTER_SELECTION", "VIETDUO_ROOM", "VIETDUO_IMAGE_GENERATION", "VIETDUO_VIDEO_GENERATION", "VIETDUO_MEETINGS", "VIETDUO_APP_HOSTING", "VIETDUO_TOOLS_OFF", "VIETDUO_LOCAL_VM", "VIETDUO_TEAMMATE_SKILLS", TOOL_BRIDGE_ENV, TOOL_LIMIT_ENV,
  // The engine's schema profile: the URL form carries it as the stdio proxy's environment does.
  TOOL_SCHEMA_PROFILE_ENV,
  // Claude's deferred catalog: the URL form carries it as the stdio proxy's environment does.
  DEFER_TOOLS_ENV] as const;
