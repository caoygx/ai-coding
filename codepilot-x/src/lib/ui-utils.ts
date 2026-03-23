// ============================================
// UI Utilities - Beautiful CLI Output
// ============================================

import chalk from 'chalk';
import ora, { Ora } from 'ora';
import { table } from 'table';

// ============================================
// Color Themes
// ============================================

export const Theme = {
  primary: chalk.cyan,
  success: chalk.green,
  warning: chalk.yellow,
  error: chalk.red,
  info: chalk.blue,
  muted: chalk.gray,
  highlight: chalk.magenta,
  code: chalk.white,
  cyan: chalk.cyan,

  // Agent colors
  architect: chalk.magenta,
  coder: chalk.blue,
  reviewer: chalk.green,
  tester: chalk.yellow,
  devops: chalk.cyan
};

// ============================================
// Banner
// ============================================

export function showBanner(): void {
  console.log(`
${chalk.cyan.bold('╔═══════════════════════════════════════════════════════════╗')}
${chalk.cyan.bold('║                                                           ║')}
${chalk.cyan.bold('║     ██████╗ ████████╗ ██████╗██████╗  ██████╗            ║')}
${chalk.cyan.bold('║     ██╔══██╗╚══██╔══╝██╔════╝██╔══██╗██╔═══██╗           ║')}
${chalk.cyan.bold('║     ██████╔╝   ██║   ██║     ██████╔╝██║   ██║           ║')}
${chalk.cyan.bold('║     ██╔══██╗   ██║   ██║     ██╔══██╗██║   ██║           ║')}
${chalk.cyan.bold('║     ██║  ██║   ██║   ╚██████╗██║  ██║╚██████╔╝           ║')}
${chalk.cyan.bold('║     ╚═╝  ╚═╝   ╚═╝    ╚═════╝╚═╝  ╚═╝ ╚═════╝            ║')}
${chalk.cyan.bold('║                                                           ║')}
${chalk.cyan.bold('║     CLI Programming Assistant with Multi-Agent System     ║')}
${chalk.cyan.bold('║                                                           ║')}
${chalk.cyan.bold('╚═══════════════════════════════════════════════════════════╝')}
`);
}

export function showWelcome(): void {
  console.log(chalk.cyan.bold('\n🤖 Welcome to CodePilot-X\n'));
  console.log(chalk.gray('='.repeat(60)));
  console.log(chalk.white('Your intelligent AI programming assistant'));
  console.log(chalk.gray('='.repeat(60) + '\n'));
}

// ============================================
// Status Badges
// ============================================

export function statusBadge(status: string): string {
  const badges: Record<string, string> = {
    pending: chalk.bgGray.white(' PENDING '),
    running: chalk.bgBlue.white(' RUNNING '),
    completed: chalk.bgGreen.white(' ✓ DONE '),
    failed: chalk.bgRed.white(' ✗ FAILED '),
    skipped: chalk.bgYellow.black(' SKIPPED '),
    success: chalk.bgGreen.white(' ✓ '),
    error: chalk.bgRed.white(' ✗ '),
    warning: chalk.bgYellow.black(' ! '),
    info: chalk.bgBlue.white(' i ')
  };

  return badges[status] || status;
}

export function agentBadge(agent: string): string {
  const badges: Record<string, string> = {
    Architect: Theme.architect.bgBlack.bold(' [ARCH] '),
    Coder: Theme.coder.bgBlack.bold(' [CODE] '),
    Reviewer: Theme.reviewer.bgBlack.bold(' [REVW] '),
    Tester: Theme.tester.bgBlack.bold(' [TEST] '),
    DevOps: Theme.devops.bgBlack.bold(' [DEVO] ')
  };

  return badges[agent] || Theme.muted.bgBlack.bold(` [${agent.toUpperCase()}] `);
}

// ============================================
// Progress Indicators
// ============================================

export function createSpinner(text: string): Ora {
  return ora({
    text: Theme.info(text),
    spinner: 'dots'
  });
}

export function spinnerSuccess(spinner: Ora, text: string): void {
  spinner.succeed(Theme.success(text));
}

export function spinnerError(spinner: Ora, text: string): void {
  spinner.fail(Theme.error(text));
}

export function spinnerWarning(spinner: Ora, text: string): void {
  spinner.warn(Theme.warning(text));
}

// ============================================
// Task Tree Visualization
// ============================================

interface TaskNode {
  id: string;
  description: string;
  status?: string;
  agent?: string;
  estimatedTime?: number;
  subtasks?: TaskNode[];
}

export function renderTaskTree(tasks: TaskNode[], options: { showStatus?: boolean; showAgent?: boolean } = {}): string {
  const lines: string[] = [];
  const { showStatus = true, showAgent = true } = options;

  function renderNode(task: TaskNode, prefix: string = '', isLast: boolean = true): void {
    const connector = isLast ? '└─' : '├─';
    const childPrefix = isLast ? '    ' : '│   ';

    // Build task line
    let taskLine = Theme.primary(`${prefix}${connector} [${task.id}] ${task.description}`);

    if (showStatus && task.status) {
      taskLine += ` ${statusBadge(task.status)}`;
    }

    lines.push(taskLine);

    // Add details
    if (showAgent && task.agent) {
      lines.push(`${prefix}${childPrefix}${Theme.muted(agentBadge(task.agent))} ${Theme.muted('• ' + (task.estimatedTime || '?') + ' min')}`);
    }

    // Render subtasks
    if (task.subtasks && task.subtasks.length > 0) {
      task.subtasks.forEach((subtask, index) => {
        renderNode(subtask, prefix + childPrefix, index === task.subtasks!.length - 1);
      });
    }
  }

  tasks.forEach((task, index) => {
    renderNode(task, '', index === tasks.length - 1);
  });

  return lines.join('\n');
}

// ============================================
// Tables
// ============================================

export function renderTable(headers: string[], rows: string[][]): void {
  const data: (string | number)[][] = [headers.map(h => Theme.primary.bold(h)), ...rows];
  const output = table(data, {
    border: {
      topBody: chalk.gray('─'),
      topJoin: chalk.gray('┬'),
      topLeft: chalk.gray('┌'),
      topRight: chalk.gray('┐'),

      bottomBody: chalk.gray('─'),
      bottomJoin: chalk.gray('┴'),
      bottomLeft: chalk.gray('└'),
      bottomRight: chalk.gray('┘'),

      bodyLeft: chalk.gray('│'),
      bodyRight: chalk.gray('│'),
      bodyJoin: chalk.gray('│'),

      joinBody: chalk.gray('─'),
      joinLeft: chalk.gray('├'),
      joinRight: chalk.gray('┤'),
      joinJoin: chalk.gray('┼')
    },
    drawHorizontalLine: (index: number, size: number) => index === 0 || index === size
  });

  console.log(output);
}

// ============================================
// Messages and Alerts
// ============================================

export function success(message: string): void {
  console.log(Theme.success(`✓ ${message}`));
}

export function error(message: string): void {
  console.log(Theme.error(`✗ ${message}`));
}

export function warning(message: string): void {
  console.log(Theme.warning(`⚠ ${message}`));
}

export function info(message: string): void {
  console.log(Theme.info(`ℹ ${message}`));
}

export function tip(message: string): void {
  console.log(Theme.highlight(`💡 ${message}`));
}

// ============================================
// Code Display
// ============================================

export function codeBlock(code: string, language: string = ''): void {
  const lines = code.split('\n');
  const maxWidth = Math.max(...lines.map(line => line.length));

  console.log();
  console.log(chalk.gray('┌' + '─'.repeat(maxWidth + 2) + '┐'));
  lines.forEach(line => {
    console.log(chalk.gray('│ ') + Theme.code(line.padEnd(maxWidth)) + chalk.gray(' │'));
  });
  console.log(chalk.gray('└' + '─'.repeat(maxWidth + 2) + '┘'));
  console.log();
}

// ============================================
// Section Headers
// ============================================

export function section(title: string): void {
  console.log();
  console.log(Theme.primary.bold(`\n${title}`));
  console.log(chalk.gray('='.repeat(title.length)));
  console.log();
}

export function subsection(title: string): void {
  console.log();
  console.log(Theme.info.bold(`\n${title}`));
  console.log(chalk.gray('-'.repeat(title.length)));
  console.log();
}

// ============================================
// Lists
// ============================================

export function list(items: string[], numbered: boolean = false): void {
  items.forEach((item, index) => {
    if (numbered) {
      console.log(`${Theme.primary.bold((index + 1).toString())}. ${item}`);
    } else {
      console.log(`${Theme.primary('•')} ${item}`);
    }
  });
}

// ============================================
// Help and Tips
// ============================================

export function showCommandHelp(): void {
  console.log(Theme.info.bold('\n📚 Available Commands:\n'));
  console.log(Theme.muted('  help     - Show this help message'));
  console.log(Theme.muted('  status   - Show current project status'));
  console.log(Theme.muted('  plan     - Create a task plan'));
  console.log(Theme.muted('  exec     - Execute tasks'));
  console.log(Theme.muted('  chat     - Start interactive conversation'));
  console.log(Theme.muted('  exit     - Exit the session\n'));
}

export function showExamples(): void {
  console.log(Theme.info.bold('\n📝 Examples:\n'));
  console.log(Theme.cyan('    "Write a function to calculate fibonacci"'));
  console.log(Theme.cyan('    "Explain how async/await works"'));
  console.log(Theme.cyan('    "Create a REST API with Express"'));
  console.log(Theme.cyan('    "Plan the architecture for a todo app"\n'));
}

// ============================================
// Statistics and Metrics
// ============================================

export function showStats(metrics: Record<string, string | number>): void {
  const entries = Object.entries(metrics);
  const maxKeyLength = Math.max(...entries.map(([k]) => k.length));

  console.log();
  entries.forEach(([key, value]) => {
    const paddedKey = key.padEnd(maxKeyLength);
    console.log(`${Theme.muted('  ' + paddedKey + ': ')} ${Theme.primary(value.toString())}`);
  });
  console.log();
}

// ============================================
// Summary Box
// ============================================

export function summaryBox(title: string, items: Record<string, string>): void {
  const maxKeyLength = Math.max(...Object.keys(items).map(k => k.length));
  const maxBoxWidth = Math.max(maxKeyLength + 20, title.length + 4);

  console.log();
  console.log(chalk.gray('╔' + '═'.repeat(maxBoxWidth - 2) + '╗'));
  console.log(chalk.gray('║') + Theme.primary.bold(title.padEnd(maxBoxWidth - 2)) + chalk.gray('║'));
  console.log(chalk.gray('╠' + '═'.repeat(maxBoxWidth - 2) + '╣'));

  Object.entries(items).forEach(([key, value]) => {
    const line = `  ${key.padEnd(maxKeyLength)}: ${value}`;
    console.log(chalk.gray('║') + line.padEnd(maxBoxWidth - 2) + chalk.gray('║'));
  });

  console.log(chalk.gray('╚' + '═'.repeat(maxBoxWidth - 2) + '╝'));
  console.log();
}

// ============================================
// Error Display
// ============================================

export function showError(error: Error | string, showStack: boolean = false): void {
  console.log();
  console.log(Theme.error.bold('✗ Error\n'));
  console.log(Theme.muted('─'.repeat(50)));

  if (typeof error === 'string') {
    console.log(Theme.error(error));
  } else {
    console.log(Theme.error(error.message));

    if (showStack && error.stack) {
      console.log();
      console.log(Theme.muted.bold('Stack trace:'));
      console.log(Theme.muted(error.stack));
    }
  }

  console.log(Theme.muted('─'.repeat(50)));
  console.log();
}

// ============================================
// Interactive Prompts (wrapper around inquirer)
// ============================================

export async function confirm(message: string): Promise<boolean> {
  const inquirer = (await import('inquirer')).default;
  const { confirmed } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'confirmed',
      message: Theme.warning(message),
      default: false
    }
  ]);
  return confirmed;
}

export async function select(message: string, choices: string[]): Promise<string> {
  const inquirer = (await import('inquirer')).default;
  const { selected } = await inquirer.prompt([
    {
      type: 'list',
      name: 'selected',
      message: Theme.info(message),
      choices
    }
  ]);
  return selected;
}

export async function input(message: string, defaultValue?: string): Promise<string> {
  const inquirer = (await import('inquirer')).default;
  const { value } = await inquirer.prompt([
    {
      type: 'input',
      name: 'value',
      message: Theme.cyan(message),
      default: defaultValue
    }
  ]);
  return value;
}
