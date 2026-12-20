import { COMMANDS } from "./commands";
import type { Command } from "@/types/command";
import type { Skill } from "@/lib/skills";

export function filterCommands(query: string, skills: Skill[] = []): Command[] {
  const cleanQuery = query.startsWith("/") ? query.slice(1) : query;
  const builtInNames = new Set(COMMANDS.map((command) => command.name));
  const skillCommands: Command[] = skills
    .filter((skill) => !builtInNames.has(skill.name))
    .map((skill) => ({
      name: skill.name,
      description: skill.description,
      value: `/${skill.name}`,
      kind: "skill" as const,
    }));
  const commands = [...COMMANDS, ...skillCommands];
  if (!cleanQuery) return commands;

  const lower = cleanQuery.toLowerCase();
  const result = commands.filter(
    (cmd) =>
      cmd.name.toLowerCase().startsWith(lower) ||
      cmd.description.toLowerCase().includes(lower),
  );
  result.sort((a, b) => {
    const aStarts = a.name.toLowerCase().startsWith(lower);
    const bStarts = b.name.toLowerCase().startsWith(lower);
    if (aStarts && !bStarts) return -1;
    if (!aStarts && bStarts) return 1;
    return 0;
  });
  return result;
}

