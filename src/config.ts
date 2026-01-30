import { homedir } from "os";
import { join } from "path";

const CONFIG_PATH = join(homedir(), ".cookiecutter-picker.json");

interface Config {
  templatesDir: string;
}

export async function loadConfig(): Promise<Config> {
  const file = Bun.file(CONFIG_PATH);

  if (!(await file.exists())) {
    console.error(`Config file not found: ${CONFIG_PATH}`);
    console.error(`Create it with: { "templatesDir": "/path/to/templates" }`);
    process.exit(1);
  }

  const config = await file.json() as Config;

  if (!config.templatesDir) {
    console.error(`Config missing "templatesDir" field`);
    process.exit(1);
  }

  return config;
}
