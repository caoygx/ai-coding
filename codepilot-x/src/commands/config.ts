// ============================================
// Config Commands
// ============================================

import { Command } from 'commander';
import chalk from 'chalk';
import Conf from 'conf';

interface ConfigSchema {
  llm?: {
    provider?: string;
    model?: string;
    api_key_env?: string;
    max_tokens?: number;
    temperature?: number;
  };
  agents?: {
    maxConcurrent?: number;
    defaultTimeout?: number;
    roles?: Record<string, unknown>;
  };
  planning?: {
    autoDecompose?: boolean;
    maxDepth?: number;
    checkpointInterval?: number;
  };
  security?: {
    approval_required?: string[];
    sandbox_enabled?: boolean;
    allowed_commands?: string[];
  };
  tools?: {
    cache_enabled?: boolean;
    cache_ttl?: number;
    max_batch_size?: number;
  };
}

const config = new Conf<ConfigSchema>({ projectName: 'codepilot-x' });

export const ConfigCommand = new Command('config')
  .description('Manage configuration')
  .addCommand(
    new Command('set')
      .description('Set a configuration value')
      .argument('<key>', 'Configuration key')
      .argument('<value>', 'Configuration value')
      .option('-g, --global', 'Set global config')
      .action((key, value, _options) => {
        config.set(key, value);
        console.log(chalk.green(`✓ Set ${key} = ${value}`));
      })
  )
  .addCommand(
    new Command('get')
      .description('Get a configuration value')
      .argument('<key>', 'Configuration key')
      .action((key) => {
        const value = config.get(key);
        if (value !== undefined) {
          console.log(chalk.white(`${key}:`), chalk.gray(String(value)));
        } else {
          console.log(chalk.yellow(`${key} is not set`));
        }
      })
  )
  .addCommand(
    new Command('list')
      .description('List all configuration')
      .option('-g, --global', 'Show global config')
      .action(() => {
        console.log(chalk.blue.bold('\n⚙ Configuration\n'));
        console.log(chalk.gray('=' .repeat(50)));

        const configData = config.store;

        console.log(chalk.blue('\n[llm]'));
        console.log(chalk.gray(`  model: ${configData.llm?.model || 'claude-3-opus'}`));
        console.log(chalk.gray(`  provider: ${configData.llm?.provider || 'anthropic'}`));

        console.log(chalk.blue('\n[agents]'));
        console.log(chalk.gray(`  max_concurrent: ${configData.agents?.maxConcurrent || 3}`));
        console.log(chalk.gray(`  default_timeout: ${configData.agents?.defaultTimeout || 300}`));

        console.log(chalk.blue('\n[planning]'));
        console.log(chalk.gray(`  auto_decompose: ${configData.planning?.autoDecompose || true}`));
        console.log(chalk.gray(`  max_depth: ${configData.planning?.maxDepth || 5}`));

        console.log(chalk.blue('\n[security]'));
        console.log(chalk.gray(`  approval_required: file_delete,terminal_exec,git_push`));
        console.log(chalk.gray(`  sandbox_enabled: true`));

        console.log(chalk.gray('\n' + '='.repeat(50) + '\n'));
      })
  );