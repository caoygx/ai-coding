// ============================================
// Plan Command - Generate Task Plans
// ============================================

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { writeFile } from 'fs/promises';
import { LLMGateway, MiniMaxProvider } from '../lib/llm-gateway.js';
import { Message } from '../types/index.js';

interface TaskNode {
  id: string;
  description: string;
  type: 'sequential' | 'parallel' | 'conditional' | 'iterative';
  status: 'pending';
  dependencies: string[];
  subtasks: TaskNode[];
  agent?: string;
  estimatedTime?: number;
}

interface TaskPlan {
  version: string;
  requirement: string;
  createdAt: number;
  tasks: TaskNode[];
}

export const PlanCommand = new Command('plan')
  .description('Generate a task plan from a requirement')
  .argument('<requirement>', 'The requirement to plan for')
  .option('-o, --output <file>', 'Output file', 'task-tree.json')
  .option('-i, --interactive', 'Interactive mode')
  .option('-d, --max-depth <n>', 'Max decomposition depth', '5')
  .option('--visual', 'Visualize task tree')
  .option('--dry-run', 'Generate plan without saving')
  .action(async (requirement, options) => {
    console.log(chalk.blue.bold('\n📋 Task Planning Engine\n'));
    console.log(chalk.gray('='.repeat(50)));

    // Initialize LLM Gateway
    const apiKey = process.env.MINIMAX_API_KEY || '';
    const baseUrl = process.env.LLM_BASE_URL || 'https://api.minimaxi.com/v1';

    if (!apiKey) {
      console.log(chalk.red('\n❌ Error: MINIMAX_API_KEY not set'));
      console.log(chalk.gray('Please set your API key:'));
      console.log(chalk.cyan('   export MINIMAX_API_KEY="your-key-here"'));
      return;
    }

    const gateway = new LLMGateway({
      provider: 'minimax' as any,
      apiKey,
      baseUrl,
      model: 'MiniMax-M2.5',
      maxTokens: 4096,
      temperature: 0.7
    });

    const spinner = ora(chalk.yellow('Analyzing requirement...')).start();

    try {
      // Call LLM to generate task plan
      const response = await gateway.chat([
        {
          role: 'system',
          content: `You are an expert project planner. Given a requirement, break it down into a task tree.
Output ONLY a valid JSON object with this exact structure:
{
  "version": "1.0",
  "requirement": "the original requirement",
  "createdAt": timestamp,
  "tasks": [
    {
      "id": "1",
      "description": "task description",
      "type": "sequential|parallel|conditional|iterative",
      "status": "pending",
      "dependencies": [],
      "subtasks": [],
      "agent": "Architect|Coder|Reviewer|Tester|DevOps",
      "estimatedTime": minutes
    }
  ]
}
Rules:
- Use short IDs like "1", "1.1", "1.2", "2", etc.
- Subtasks should have parent IDs as dependencies
- estimatedTime is in minutes
- Be specific and practical`
        },
        {
          role: 'user',
          content: `Create a task plan for: ${requirement}`
        }
      ]);

      spinner.succeed(chalk.green('Task plan generated!'));

      // Parse response to extract JSON
      let plan: TaskPlan;
      try {
        // Try to extract JSON from response
        const jsonMatch = response.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          plan = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('No JSON found in response');
        }
      } catch {
        // If parsing fails, create a simple plan
        plan = {
          version: '1.0',
          requirement,
          createdAt: Date.now(),
          tasks: [
            {
              id: '1',
              description: `Analyze and implement: ${requirement}`,
              type: 'sequential',
              status: 'pending',
              dependencies: [],
              subtasks: [],
              agent: 'Coder',
              estimatedTime: 60
            }
          ]
        };
      }

      // Display task tree
      console.log(chalk.blue('\n📋 Task Tree\n'));

      plan.tasks.forEach((task, index) => {
        const prefix = index === plan.tasks.length - 1 ? '└─' : '├─';
        const agentBadge = getAgentBadge(task.agent || 'Coder');
        console.log(chalk.white(`${prefix} [${task.id}] ${task.description}`));
        console.log(chalk.gray(`    ${agentBadge} • ${task.estimatedTime || 30} min`));

        if (task.subtasks && task.subtasks.length > 0) {
          task.subtasks.forEach((subtask, subIndex) => {
            const subPrefix = '│   ' + (subIndex === task.subtasks.length - 1 ? '└─' : '├─');
            console.log(chalk.gray(`${subPrefix} [${subtask.id}] ${subtask.description}`));
            console.log(chalk.gray(`    ${getAgentBadge(subtask.agent || 'Coder')} • ${subtask.estimatedTime || 15} min`));
          });
        }
      });

      // Summary
      const totalTime = plan.tasks.reduce((sum, t) => sum + (t.estimatedTime || 30), 0);
      console.log(chalk.blue('\n📊 Summary\n'));
      console.log(chalk.gray(`  Total tasks: ${plan.tasks.length}`));
      console.log(chalk.gray(`  Estimated time: ${totalTime} minutes`));
      console.log(chalk.gray(`  Output: ${options.output}`));

      // Save to file unless dry-run
      if (!options.dryRun) {
        await writeFile(options.output, JSON.stringify(plan, null, 2), 'utf-8');
        console.log(chalk.green(`\n✓ Plan saved to ${options.output}`));
      }

      // Next steps
      console.log(chalk.blue('\n🚀 Next Steps\n'));
      console.log(chalk.white(`  • Run: codepilot exec --plan ${options.output}`));
      console.log(chalk.white(`  • Execute specific task: codepilot exec --plan ${options.output} --task 1\n`));

    } catch (error) {
      spinner.fail(chalk.red('Failed to generate plan'));
      console.log(chalk.gray(`   Error: ${(error as Error).message}`));
    }
  });

function getAgentBadge(agent: string): string {
  const colors: Record<string, string> = {
    'Architect': chalk.magenta('[ARCH]'),
    'Coder': chalk.blue('[CODE]'),
    'Reviewer': chalk.green('[REVW]'),
    'Tester': chalk.yellow('[TEST]'),
    'DevOps': chalk.cyan('[DEVO]')
  };
  return colors[agent] || chalk.gray('[----]');
}