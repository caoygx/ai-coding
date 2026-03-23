// ============================================
// CLI Commands - Main Entry Point
// ============================================

import { Command } from 'commander';
import { ChatCommand } from './chat.js';
import { PlanCommand } from './plan.js';
import { ExecCommand } from './exec.js';
import { StatusCommand } from './status.js';
import { AgentListCommand } from './agent.js';
import { ToolListCommand } from './tool.js';
import { ConfigCommand } from './config.js';

// Create main command
const program = new Command();

program
  .name('codepilot')
  .description('AI-powered CLI programming assistant with multi-agent collaboration')
  .version('0.1.0');

// Register commands
program.addCommand(ChatCommand);
program.addCommand(PlanCommand);
program.addCommand(ExecCommand);
program.addCommand(StatusCommand);
program.addCommand(AgentListCommand);
program.addCommand(ToolListCommand);
program.addCommand(ConfigCommand);

// Global options
program.option('-v, --verbose', 'Enable verbose output');
program.option('--no-color', 'Disable colored output');

// Parse
program.parse();