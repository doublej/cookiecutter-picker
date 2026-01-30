#!/usr/bin/env bun

import { loadConfig } from "./config";
import { discoverTemplates } from "./templates";
import { pickTemplate, showTemplateInfo } from "./picker";
import { mkdtemp, readdir, rename, rm } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";

async function main() {
  const args = process.argv.slice(2);

  if (args.includes("--help") || args.includes("-h")) {
    printHelp();
    return;
  }

  if (args.includes("--version") || args.includes("-v")) {
    console.log("cookiecutter-picker v1.0.0");
    return;
  }

  const config = await loadConfig();
  const templates = await discoverTemplates(config.templatesDir);

  if (templates.length === 0) {
    console.error("No templates found in:", config.templatesDir);
    process.exit(1);
  }

  console.log(`Found ${templates.length} templates\n`);

  const selected = await pickTemplate(templates);
  if (!selected) return;

  const options = await showTemplateInfo(selected);
  if (!options.confirmed) {
    console.log("Cancelled.");
    return;
  }

  console.log("\nRunning cookiecutter...\n");

  if (options.expandHere) {
    await runExpandHere(selected.path);
  } else {
    await runCookiecutter(selected.path);
  }
}

async function runCookiecutter(templatePath: string) {
  const proc = Bun.spawn(["cookiecutter", templatePath], {
    stdio: ["inherit", "inherit", "inherit"],
  });
  const exitCode = await proc.exited;
  if (exitCode !== 0) {
    process.exit(exitCode);
  }
}

async function runExpandHere(templatePath: string) {
  const tempDir = await mkdtemp(join(tmpdir(), "cookiecutter-"));

  try {
    const proc = Bun.spawn(["cookiecutter", templatePath, "-o", tempDir], {
      stdio: ["inherit", "inherit", "inherit"],
    });
    const exitCode = await proc.exited;
    if (exitCode !== 0) {
      throw new Error("cookiecutter failed");
    }

    const generated = await readdir(tempDir);
    if (generated.length !== 1) {
      throw new Error("Expected exactly one generated directory");
    }

    const srcDir = join(tempDir, generated[0]);
    const files = await readdir(srcDir);
    const cwd = process.cwd();

    for (const file of files) {
      await rename(join(srcDir, file), join(cwd, file));
    }

    console.log(`\nExpanded ${files.length} items into current folder`);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}

function printHelp() {
  console.log(`
cookiecutter-picker - Interactive template selector

Usage: cookiecutter-picker [options]

Options:
  -h, --help     Show this help
  -v, --version  Show version

Config: ~/.cookiecutter-picker.json
  { "templatesDir": "/path/to/templates" }
`);
}

main().catch((err) => {
  if (err.name !== "ExitPromptError") {
    console.error(err);
    process.exit(1);
  }
});
