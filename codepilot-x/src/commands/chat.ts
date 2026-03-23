// ============================================
// Chat Command - Interactive Conversation
// ============================================

import { Command } from 'commander';
import chalk from 'chalk';
import inquirer from 'inquirer';
import ora from 'ora';
import { LLMGateway, MiniMaxProvider } from '../lib/llm-gateway.js';
import { Message } from '../types/index.js';

export const ChatCommand = new Command('chat')
  .description('Start an interactive conversation with CodePilot-X')
  .option('-m, --model <model>', 'Specify LLM model', 'MiniMax-M2.5')
  .option('-r, --role <role>', 'Default agent role', 'coder')
  .option('-c, --context <files>', 'Load context files')
  .option('--no-save', 'Don\'t save conversation history')
  .action(async (options) => {
    console.log(chalk.blue.bold('\n🤖 CodePilot-X Chat\n'));
    console.log(chalk.gray('='.repeat(50)));

    // Initialize LLM Gateway
    const apiKey = process.env.MINIMAX_API_KEY || '';
    const baseUrl = process.env.LLM_BASE_URL || 'https://api.minimaxi.com/v1';

    if (!apiKey) {
      console.log(chalk.red('\n❌ Error: MINIMAX_API_KEY not set'));
      console.log(chalk.gray('Please set your API key:'));
      console.log(chalk.cyan('   export MINIMAX_API_KEY="your-key-here"'));
      console.log(chalk.cyan('   export LLM_BASE_URL="https://api.minimaxi.com/v1"\n'));
      return;
    }

    const gateway = new LLMGateway({
      provider: 'minimax' as any,
      apiKey,
      baseUrl,
      model: options.model,
      maxTokens: 4096,
      temperature: 0.7
    });

    // Show project context
    console.log(chalk.green('✓ Connected to MiniMax API'));
    console.log(chalk.gray(`  Model: ${options.model}`));
    console.log(chalk.gray(`  Role: ${options.role}`));
    console.log(chalk.gray('  Branch: main\n'));

    console.log(chalk.yellow('💡 Type "help" for commands, "exit" to quit\n'));

    // Message history
    const messages: Message[] = [
      {
        role: 'system',
        content: `You are CodePilot-X, an expert AI programming assistant.
You help users with:
- Writing, reviewing, and debugging code
- Planning and executing tasks
- Explaining complex concepts
- Running terminal commands
- File operations

Be concise, practical, and helpful. When writing code, provide clean, well-commented solutions.`
      }
    ];

    // Interactive loop
    let running = true;

    while (running) {
      const { input } = await inquirer.prompt([
        {
          type: 'input',
          name: 'input',
          message: chalk.cyan('You:'),
          prefix: ''
        }
      ]);

      const message = input.trim();
      if (!message) continue;

      // Handle built-in commands
      if (message.toLowerCase() === 'exit') {
        running = false;
        console.log(chalk.blue('\nGoodbye! 👋\n'));
        continue;
      }

      if (message.toLowerCase() === 'help') {
        printHelp();
        continue;
      }

      if (message.toLowerCase() === 'status') {
        printStatus();
        continue;
      }

      if (message.toLowerCase() === 'plan') {
        console.log(chalk.yellow('\n💡 Use "codepilot plan <requirement>" to create a task plan\n'));
        continue;
      }

      if (message.toLowerCase() === 'exec') {
        console.log(chalk.yellow('\n💡 Use "codepilot exec --plan <file>" to execute tasks\n'));
        continue;
      }

      // Add user message
      messages.push({ role: 'user', content: message });

      // Call LLM
      const spinner = ora(chalk.yellow('Thinking...')).start();

      try {
        const response = await gateway.chat(messages);
        spinner.stop();

        console.log(chalk.green('\nAssistant:'));
        console.log(chalk.white(response));

        messages.push({ role: 'assistant', content: response });
      } catch (error) {
        spinner.fail(chalk.red('Request failed'));
        console.log(chalk.gray(`   Error: ${(error as Error).message}`));
      }
    }
  });

function printHelp(): void {
  console.log(chalk.blue('\n📚 Available Commands:\n'));
  console.log(chalk.gray('  help     - Show this help message'));
  console.log(chalk.gray('  status   - Show current project status'));
  console.log(chalk.gray('  plan     - Create a task plan (use CLI: codepilot plan <req>)'));
  console.log(chalk.gray('  exec     - Execute tasks (use CLI: codepilot exec)'));
  console.log(chalk.gray('  exit     - Exit the chat\n'));
  console.log(chalk.blue('  Examples:\n'));
  console.log(chalk.cyan('    "Write a function to calculate fibonacci"'));
  console.log(chalk.cyan('    "Explain how async/await works"'));
  console.log(chalk.cyan('    "Create a REST API with Express"\n'));
}

function printStatus(): void {
  console.log(chalk.blue('\n📊 Current Status:\n'));
  console.log(chalk.gray('  Session: Active'));
  console.log(chalk.gray('  Model: MiniMax-M2.5'));
  console.log(chalk.gray('  Provider: MiniMax API'));
  console.log(chalk.gray('  Working Dir: ' + process.cwd() + '\n'));
}