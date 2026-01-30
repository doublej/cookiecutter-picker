import { Glob } from "bun";
import { dirname, relative } from "path";

export interface TemplateVariable {
  name: string;
  default: string | boolean;
  isChoice: boolean;
  choices?: string[];
}

export interface Template {
  path: string;
  category: string;
  name: string;
  description: string;
  variables: TemplateVariable[];
}

export async function discoverTemplates(templatesDir: string): Promise<Template[]> {
  const glob = new Glob("**/cookiecutter.json");
  const templates: Template[] = [];

  for await (const file of glob.scan({ cwd: templatesDir, absolute: true })) {
    const template = await parseTemplate(file, templatesDir);
    if (template) templates.push(template);
  }

  return templates.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}

async function parseTemplate(cookiecutterPath: string, templatesDir: string): Promise<Template | null> {
  try {
    const content = await Bun.file(cookiecutterPath).json() as Record<string, unknown>;
    const templateDir = dirname(cookiecutterPath);
    const relativePath = relative(templatesDir, templateDir);
    const parts = relativePath.split("/");

    const category = parts.length > 1 ? parts[0] : "root";
    const name = parts[parts.length - 1];

    const description = extractDescription(content);
    const variables = extractVariables(content);

    return { path: templateDir, category, name, description, variables };
  } catch {
    return null;
  }
}

function extractDescription(content: Record<string, unknown>): string {
  return (
    (content.description as string) ||
    (content.project_description as string) ||
    "No description"
  );
}

function extractVariables(content: Record<string, unknown>): TemplateVariable[] {
  return Object.entries(content)
    .filter(([key]) => !key.startsWith("_"))
    .map(([name, value]) => {
      const isChoice = Array.isArray(value);
      const choices = isChoice ? (value as string[]) : undefined;
      const defaultVal = isChoice ? choices![0] : value;

      return {
        name,
        default: defaultVal as string | boolean,
        isChoice,
        choices,
      };
    });
}
