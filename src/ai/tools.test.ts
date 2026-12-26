import { describe, expect, it } from "bun:test";
import { ActionTracker } from "./action-tracker";
import { ToolExecutor } from "./tool-executor";
import { createAgentTools } from "./tools";
import { defaultAgentConfig } from "./types";
import type { ToolApprovalHandler } from "./tool-approval";

describe("Agent tool availability", () => {
  it("omits mutation and shell tools in read-only modes", () => {
    const executor = new ToolExecutor(
      new ActionTracker(),
      defaultAgentConfig(),
    );
    const requestApproval: ToolApprovalHandler = async () => {
      throw new Error("Approval handler should not be called");
    };

    const readOnlyTools = createAgentTools(executor, requestApproval, {
      readOnly: true,
    });
    const agentTools = createAgentTools(executor, requestApproval);

    const readOnlyToolNames = Object.keys(readOnlyTools);
    const agentToolNames = Object.keys(agentTools);
    for (const name of [
      "read_file",
      "list_files",
      "search_files",
      "get_path_info",
      "analyze_codebase",
      "list_skills",
      "read_skill",
    ]) {
      expect(readOnlyToolNames).toContain(name);
    }
    for (const name of [
      "create_file",
      "modify_file",
      "delete_file",
      "create_folder",
      "execute_shell",
    ]) {
      expect(readOnlyToolNames).not.toContain(name);
      expect(agentToolNames).toContain(name);
    }
  });
});
