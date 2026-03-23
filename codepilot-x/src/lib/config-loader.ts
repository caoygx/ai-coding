// ============================================
// Configuration Loader
// ============================================

import { readFile } from 'fs/promises';
import { join } from 'path';
import { parse } from '@iarna/toml';
import { z } from 'zod';
import type { LLMConfig } from '../types/index.js';
import { LLMProvider } from '../types/index.js';

// Configuration schema
const ConfigSchema = z.object({
  llm: z.object({
    provider: z.string().default('minimax'),
    model: z.string().default('MiniMax-M2.5'),
    api_key_env: z.string().default('MINIMAX_API_KEY'),
    base_url: z.string().optional(),
    max_tokens: z.number().default(4096),
    temperature: z.number().default(0.7)
  }).default({}),
  agents: z.object({
    max_concurrent: z.number().default(3),
    default_timeout: z.number().default(300)
  }).default({}),
  planning: z.object({
    auto_decompose: z.boolean().default(true),
    max_depth: z.number().default(5),
    checkpoint_interval: z.number().default(300)
  }).default({}),
  security: z.object({
    approval_required: z.array(z.string()).default(['file_delete', 'terminal_exec', 'git_push']),
    sandbox_enabled: z.boolean().default(true),
    allowed_commands: z.array(z.string()).default(['npm', 'yarn', 'git', 'python', 'node', 'go'])
  }).default({}),
  tools: z.object({
    cache_enabled: z.boolean().default(true),
    cache_ttl: z.number().default(300),
    max_batch_size: z.number().default(10)
  }).default({})
});

export type Config = z.infer<typeof ConfigSchema>;

let cachedConfig: Config | null = null;

export async function loadConfig(configPath?: string): Promise<Config> {
  if (cachedConfig) {
    return cachedConfig;
  }

  const defaultPaths = [
    join(process.cwd(), 'codepilot.toml'),
    join(process.cwd(), '.codepilot', 'config.toml'),
    join(process.env.HOME || '', '.codepilot', 'config.toml')
  ];

  const pathsToTry = configPath ? [configPath] : defaultPaths;

  for (const path of pathsToTry) {
    try {
      const content = await readFile(path, 'utf-8');
      const rawConfig = parse(content);
      cachedConfig = ConfigSchema.parse(rawConfig);
      return cachedConfig;
    } catch {
      // Try next path
    }
  }

  // Return default config if no file found
  cachedConfig = ConfigSchema.parse({});
  return cachedConfig;
}

export function getLLMConfigFromConfig(config: Config): LLMConfig {
  return {
    provider: config.llm.provider as LLMProvider,
    apiKey: process.env[config.llm.api_key_env] || '',
    model: config.llm.model,
    baseUrl: config.llm.base_url,
    maxTokens: config.llm.max_tokens,
    temperature: config.llm.temperature
  };
}

export function clearConfigCache(): void {
  cachedConfig = null;
}