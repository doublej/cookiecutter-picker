import { select, confirm } from "@inquirer/prompts";
import type { Template } from "./templates";

export async function pickTemplate(templates: Template[]): Promise<Template | null> {
  const grouped = groupByCategory(templates);

  const choices = Object.entries(grouped).flatMap(([category, items]) => [
    { value: null, name: `── ${category.toUpperCase()} ──`, disabled: true } as const,
    ...items.map((t) => ({ value: t, name: `  ${t.name}` })),
  ]);

  const selected = await select({
    message: "Select a template:",
    choices,
    loop: false,
  });

  return selected;
}

export interface TemplateOptions {
  confirmed: boolean;
  expandHere: boolean;
}

export async function showTemplateInfo(template: Template): Promise<TemplateOptions> {
  console.log("\n┌─ Template Info ─────────────────────────");
  console.log(`│ Name: ${template.name}`);
  console.log(`│ Path: ${template.path}`);
  console.log(`│ Description: ${template.description}`);
  console.log("├─ Variables ─────────────────────────────");

  for (const v of template.variables) {
    const defaultStr = v.isChoice
      ? `[${v.choices!.join(", ")}]`
      : String(v.default);
    console.log(`│   ${v.name}: ${defaultStr}`);
  }

  console.log("└──────────────────────────────────────────\n");

  const confirmed = await confirm({ message: "Run cookiecutter with this template?" });
  if (!confirmed) return { confirmed: false, expandHere: false };

  const expandHere = await confirm({
    message: "Expand into current folder? (No = create subdirectory)",
    default: false,
  });

  return { confirmed, expandHere };
}

function groupByCategory(templates: Template[]): Record<string, Template[]> {
  return templates.reduce(
    (acc, t) => {
      (acc[t.category] ||= []).push(t);
      return acc;
    },
    {} as Record<string, Template[]>
  );
}
