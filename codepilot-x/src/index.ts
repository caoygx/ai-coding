// ============================================
// Main Entry Point
// ============================================

import './commands/index.js';

// Also export core modules for programmatic use
export { PlanEngine } from './core/plan-engine.js';
export { Agent, ArchitectAgent, CoderAgent, ReviewerAgent, TesterAgent, DevOpsAgent } from './core/agent-system.js';
export { toolRegistry, permissionManager, toolExecutor, ToolRegistry } from './tools/index.js';
export * from './types/index.js';

console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║     ██████╗ ████████╗ ██████╗██████╗  ██████╗            ║
║     ██╔══██╗╚══██╔══╝██╔════╝██╔══██╗██╔═══██╗           ║
║     ██████╔╝   ██║   ██║     ██████╔╝██║   ██║           ║
║     ██╔══██╗   ██║   ██║     ██╔══██╗██║   ██║           ║
║     ██║  ██║   ██║   ╚██████╗██║  ██║╚██████╔╝           ║
║     ╚═╝  ╚═╝   ╚═╝    ╚═════╝╚═╝  ╚═╝ ╚═════╝            ║
║                                                           ║
║     CLI Programming Assistant with Multi-Agent System     ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝

Type 'codepilot --help' to get started.
`);