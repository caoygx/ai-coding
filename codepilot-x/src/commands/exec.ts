// ============================================
// Exec Command - Execute Tasks
// ============================================

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { readFile, writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { LLMGateway, MiniMaxProvider } from '../lib/llm-gateway.js';
import { toolExecutor, toolRegistry } from '../tools/index.js';
import { AgentRole, Message } from '../types/index.js';

interface TaskNode {
  id: string;
  description: string;
  type: 'sequential' | 'parallel' | 'conditional' | 'iterative';
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  dependencies: string[];
  subtasks: TaskNode[];
  agent?: string;
  estimatedTime?: number;
  result?: string;
}

interface TaskPlan {
  version: string;
  requirement: string;
  createdAt: number;
  tasks: TaskNode[];
}

export const ExecCommand = new Command('exec')
  .description('Execute a task plan')
  .option('-p, --plan <file>', 'Task plan file', 'task-tree.json')
  .option('-t, --task <id>', 'Execute specific task only')
  .option('-a, --agent <role>', 'Force agent role', 'coder')
  .option('--parallel', 'Execute independent tasks in parallel')
  .option('--auto-approve', 'Skip approval prompts')
  .option('-o, --output <dir>', 'Output directory for generated files', './output')
  .action(async (options) => {
    console.log(chalk.blue.bold('\n🚀 Task Execution Engine\n'));
    console.log(chalk.gray('='.repeat(50)));

    // Load task plan
    const planFile = options.plan;
    let plan: TaskPlan;

    try {
      const content = await readFile(planFile, 'utf-8');
      plan = JSON.parse(content);
    } catch {
      // If no plan file, create a simple one based on requirement
      console.log(chalk.yellow('No plan file found. Creating inline execution...'));
      plan = {
        version: '1.0',
        requirement: 'Generated task',
        createdAt: Date.now(),
        tasks: [
          {
            id: '1',
            description: 'Implement the requested feature',
            type: 'sequential',
            status: 'pending',
            dependencies: [],
            subtasks: []
          }
        ]
      };
    }

    // Initialize LLM Gateway
    const apiKey = process.env.MINIMAX_API_KEY || '';
    const baseUrl = process.env.LLM_BASE_URL || 'https://api.minimaxi.com/v1';

    if (!apiKey) {
      console.log(chalk.red('\n❌ Error: MINIMAX_API_KEY not set'));
      console.log(chalk.gray('Please set your API key:'));
      console.log(chalk.cyan('   export MINIMAX_API_KEY="your-key-here"'));
      return;
    }

    const llm = new MiniMaxProvider(apiKey, baseUrl, 'MiniMax-M2.5');
    const gateway = new LLMGateway({
      provider: 'minimax' as any,
      apiKey,
      baseUrl,
      model: 'MiniMax-M2.5',
      maxTokens: 4096,
      temperature: 0.7
    });

    // Create output directory
    try {
      await mkdir(options.output, { recursive: true });
    } catch {}

    console.log(chalk.green(`\n✓ Plan loaded: ${plan.requirement}`));
    console.log(chalk.gray(`  Tasks: ${plan.tasks.length}`));
    console.log(chalk.gray(`  Output: ${options.output}\n`));

    // Execute tasks
    let completed = 0;
    let failed = 0;

    for (const task of plan.tasks) {
      if (options.task && task.id !== options.task) continue;

      const spinner = ora(chalk.yellow(`Executing Task #${task.id}...`)).start();

      try {
        // Determine which agent to use
        const agentRole = (task.agent as AgentRole) || AgentRole.Coder;

        // Build context for LLM
        const context = `
Task: ${task.description}
Agent Role: ${agentRole}
Working Directory: ${process.cwd()}
Output Directory: ${options.output}
`;

        // Call LLM to execute the task
        spinner.text = chalk.cyan('Calling LLM...');

        const response = await gateway.chat([
          {
            role: 'system',
            content: `You are a ${agentRole} agent. Execute the given task by generating code or performing actions.
When given a task:
1. Analyze what needs to be done
2. Generate the appropriate code or action
3. Output the result in a structured format

Be concise and practical. Generate real working code when possible.`
          },
          {
            role: 'user',
            content: `Execute this task: ${task.description}\n\nContext:\n${context}`
          }
        ]);

        // Save output to file
        const outputFile = join(options.output, `task-${task.id}.txt`);
        await writeFile(outputFile, response, 'utf-8');

        // Try to execute if it's code
        if (response.includes('```')) {
          const codeBlocks = response.match(/```[\s\S]*?```/g) || [];
          for (const block of codeBlocks) {
            const code = block.replace(/```\w*\n?/, '').trim();
            if (code && !code.startsWith('//') && !code.startsWith('#')) {
              // Try to save as a code file
              const extMatch = response.match(/```(typescript|javascript|python|ts|js|py)/);
              if (extMatch) {
                const ext = extMatch[1] === 'typescript' || extMatch[1] === 'ts' ? 'ts' : 'js';
                const codeFile = join(options.output, `generated-${task.id}.${ext}`);
                await writeFile(codeFile, code, 'utf-8');
                spinner.succeed(chalk.green(`Task #${task.id} completed`) + chalk.gray(` → ${codeFile}`));
              }
            }
          }
        } else {
          spinner.succeed(chalk.green(`Task #${task.id} completed`) + chalk.gray(` → ${outputFile}`));
        }

        completed++;
      } catch (error) {
        spinner.fail(chalk.red(`Task #${task.id} failed`));
        console.log(chalk.gray(`   Error: ${(error as Error).message}`));
        failed++;
      }
    }

    // Summary
    console.log(chalk.blue('\n📊 Execution Summary\n'));
    console.log(chalk.green(`✓ ${completed} tasks completed`));
    if (failed > 0) {
      console.log(chalk.red(`✗ ${failed} tasks failed`));
    }
    console.log(chalk.gray(`  Output directory: ${options.output}`));

    console.log(chalk.blue('\n🚀 Next Steps\n'));
    console.log(chalk.white(`  • View output: ls ${options.output}`));
    console.log(chalk.white('  • Review changes: codepilot status\n'));
  });