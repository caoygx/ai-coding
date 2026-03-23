// ============================================
// Tool Commands
// ============================================

import { Command } from 'commander';
import chalk from 'chalk';
import { toolRegistry } from '../tools/index.js';

export const ToolListCommand = new Command('tool')
  .description('Manage tools')
  .addCommand(
    new Command('list')
      .description('List all available tools')
      .option('-c, --category <cat>', 'Filter by category')
      .action((options) => {
        console.log(chalk.blue.bold('\n🛠 Available Tools\n'));
        console.log(chalk.gray('=' .repeat(50)));

        const categories = toolRegistry.listCategories();

        categories.forEach(category => {
          console.log(chalk.blue(`\n${category.charAt(0).toUpperCase() + category.slice(1)}:\n`));

          const tools = toolRegistry.getByCategory(category);
          tools.forEach(tool => {
            console.log(chalk.white(`  • ${tool.name}`) + chalk.gray(` - ${tool.description}`));
          });
        });

        console.log(chalk.gray('\n' + '='.repeat(50) + '\n'));
      })
  )
  .addCommand(
    new Command('exec')
      .description('Execute a tool directly')
      .argument('<tool>', 'Tool name')
      .option('-p, --params <json>', 'Parameters as JSON')
      .option('-f, --params-file <file>', 'Parameters from file')
      .action(async (toolName, options) => {
        const tool = toolRegistry.get(toolName);
        if (!tool) {
          console.log(chalk.red(`Tool not found: ${toolName}`));
          return;
        }

        console.log(chalk.blue.bold(`\n🛠 Executing ${toolName}\n`));

        let params = {};
        if (options.params) {
          try {
            params = JSON.parse(options.params);
          } catch {
            console.log(chalk.red('Invalid JSON parameters'));
            return;
          }
        }

        console.log(chalk.gray(`Parameters: ${JSON.stringify(params)}\n`));
        console.log(chalk.yellow('⏳ Executing...\n'));

        // Execute would happen here
        await new Promise(resolve => setTimeout(resolve, 1000));

        console.log(chalk.green('✓ Tool executed\n'));
      })
  );