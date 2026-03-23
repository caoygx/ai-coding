// ============================================
// Tool Layer - MCP Protocol Implementation
// ============================================

import { readFile, writeFile, unlink, stat, readdir } from 'fs/promises';
import { join, resolve, extname } from 'path';
import { glob } from 'glob';
import { exec } from 'child_process';
import { promisify } from 'util';
import type {
  MCPTool,
  MCPResponse,
  ToolContext,
  ToolInputSchema,
  PermissionCheckResult
} from '../types/index.js';
import { PermissionLevel } from '../types/index.js';

const execAsync = promisify(exec);

// ============================================
// Tool Registry
// ============================================

export class ToolRegistry {
  private tools: Map<string, MCPTool> = new Map();
  private categories: Map<string, string[]> = new Map();

  constructor() {
    this.registerBuiltinTools();
  }

  private registerBuiltinTools(): void {
    // File operations
    this.register(fileReadTool, 'file');
    this.register(fileWriteTool, 'file');
    this.register(fileDeleteTool, 'file');
    this.register(fileSearchTool, 'file');

    // Code search
    this.register(grepSearchTool, 'search');
    this.register(astParseTool, 'search');

    // Terminal
    this.register(terminalExecTool, 'terminal');

    // Git
    this.register(gitStatusTool, 'git');
    this.register(gitCommitTool, 'git');

    // Analysis
    this.register(lintCheckTool, 'analysis');
  }

  register(tool: MCPTool, category: string): void {
    if (this.tools.has(tool.name)) {
      throw new Error(`Tool ${tool.name} is already registered`);
    }
    this.tools.set(tool.name, tool);

    if (!this.categories.has(category)) {
      this.categories.set(category, []);
    }
    this.categories.get(category)!.push(tool.name);
  }

  get(name: string): MCPTool | undefined {
    return this.tools.get(name);
  }

  getByCategory(category: string): MCPTool[] {
    const names = this.categories.get(category) || [];
    return names.map(name => this.tools.get(name)!).filter(Boolean);
  }

  list(): MCPTool[] {
    return Array.from(this.tools.values());
  }

  listCategories(): string[] {
    return Array.from(this.categories.keys());
  }
}

// ============================================
// Permission Manager
// ============================================

export class ToolPermissionManager {
  private permissionPolicies: Map<string, { allowed: string[]; denied: string[]; requireApproval: string[] }>;

  constructor() {
    this.permissionPolicies = new Map([
      ['architect', {
        allowed: ['file_read', 'file_write', 'grep_search', 'ast_parse', 'web_search'],
        denied: ['file_delete', 'terminal_exec'],
        requireApproval: []
      }],
      ['coder', {
        allowed: ['file_read', 'file_write', 'file_delete', 'grep_search', 'ast_parse', 'terminal_exec', 'git_status', 'lint_check'],
        denied: ['git_push'],
        requireApproval: ['file_delete', 'terminal_exec']
      }],
      ['reviewer', {
        allowed: ['file_read', 'grep_search', 'ast_parse', 'git_status', 'lint_check'],
        denied: ['file_write', 'file_delete', 'terminal_exec', 'git_commit'],
        requireApproval: []
      }],
      ['tester', {
        allowed: ['file_read', 'file_write', 'grep_search', 'terminal_exec', 'lint_check'],
        denied: ['file_delete', 'git_commit', 'git_push'],
        requireApproval: ['terminal_exec']
      }],
      ['devops', {
        allowed: ['file_read', 'file_write', 'terminal_exec', 'git_status', 'git_commit', 'api_call'],
        denied: [],
        requireApproval: ['git_push', 'terminal_exec']
      }]
    ]);
  }

  async checkPermission(
    agentRole: string,
    toolName: string,
    params: unknown
  ): Promise<PermissionCheckResult> {
    const policy = this.permissionPolicies.get(agentRole);

    if (!policy) {
      return { allowed: false, reason: 'No permission policy found for agent' };
    }

    if (policy.denied.includes(toolName)) {
      return { allowed: false, reason: 'Tool is on deny list' };
    }

    if (!policy.allowed.includes(toolName)) {
      return { allowed: false, reason: 'Tool is not on allow list' };
    }

    return { allowed: true };
  }

  requiresApproval(toolName: string, agentRole: string): boolean {
    const policy = this.permissionPolicies.get(agentRole);
    return policy?.requireApproval.includes(toolName) ?? false;
  }
}

// ============================================
// Tool Executor
// ============================================

export class ToolExecutor {
  private registry: ToolRegistry;
  private permissionManager: ToolPermissionManager;

  constructor(registry: ToolRegistry, permissionManager: ToolPermissionManager) {
    this.registry = registry;
    this.permissionManager = permissionManager;
  }

  async execute(
    toolName: string,
    params: unknown,
    context: ToolContext
  ): Promise<MCPResponse> {
    const tool = this.registry.get(toolName);

    if (!tool) {
      return {
        content: [{ type: 'text', text: `Tool ${toolName} not found` }],
        isError: true
      };
    }

    // Check permission
    const permissionCheck = await this.permissionManager.checkPermission(
      context.agent,
      toolName,
      params
    );

    if (!permissionCheck.allowed) {
      return {
        content: [{ type: 'text', text: `Permission denied: ${permissionCheck.reason}` }],
        isError: true
      };
    }

    // Execute tool
    try {
      const result = await tool.handler(params, context);
      return result;
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Execution failed: ${(error as Error).message}` }],
        isError: true
      };
    }
  }
}

// ============================================
// Built-in Tools Implementation
// ============================================

// File Read Tool
const fileReadTool: MCPTool = {
  name: 'file_read',
  description: 'Read file content',
  inputSchema: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'File path (relative or absolute)' },
      encoding: { type: 'string', description: 'File encoding', default: 'utf-8' }
    },
    required: ['path']
  },
  handler: async (params, _context) => {
    try {
      const { path, encoding = 'utf-8' } = params as { path: string; encoding?: string };
      const content = await readFile(path, encoding as BufferEncoding);
      return {
        content: [{ type: 'text', text: content.toString() }]
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${(error as Error).message}` }],
        isError: true
      };
    }
  }
};

// File Write Tool
const fileWriteTool: MCPTool = {
  name: 'file_write',
  description: 'Write content to file',
  inputSchema: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'File path' },
      content: { type: 'string', description: 'Content to write' },
      encoding: { type: 'string', description: 'File encoding', default: 'utf-8' }
    },
    required: ['path', 'content']
  },
  handler: async (params, _context) => {
    try {
      const { path, content, encoding = 'utf-8' } = params as { path: string; content: string; encoding?: string };
      await writeFile(path, content, encoding as BufferEncoding);
      return {
        content: [{ type: 'text', text: `Successfully wrote to ${path}` }]
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${(error as Error).message}` }],
        isError: true
      };
    }
  }
};

// File Delete Tool
const fileDeleteTool: MCPTool = {
  name: 'file_delete',
  description: 'Delete a file',
  inputSchema: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'File path to delete' },
      recursive: { type: 'boolean', description: 'Recursive delete for directories', default: false }
    },
    required: ['path']
  },
  handler: async (params, _context) => {
    try {
      const { path, recursive = false } = params as { path: string; recursive?: boolean };
      const fileStat = await stat(path);

      if (fileStat.isDirectory() && recursive) {
        await deleteDirectory(path);
      } else {
        await unlink(path);
      }

      return {
        content: [{ type: 'text', text: `Successfully deleted ${path}` }]
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${(error as Error).message}` }],
        isError: true
      };
    }
  }
};

// File Search Tool
const fileSearchTool: MCPTool = {
  name: 'file_search',
  description: 'Search files by pattern',
  inputSchema: {
    type: 'object',
    properties: {
      pattern: { type: 'string', description: 'Search pattern (e.g., *.ts)' },
      path: { type: 'string', description: 'Starting directory', default: '.' },
      ignore: { type: 'array', items: { type: 'string' }, description: 'Patterns to ignore', default: [] }
    },
    required: ['pattern']
  },
  handler: async (params, _context) => {
    try {
      const { pattern, path = '.', ignore = [] } = params as { pattern: string; path?: string; ignore?: string[] };
      const files = await glob(pattern, {
        cwd: path,
        ignore: [...ignore, 'node_modules', '.git', 'dist', 'build']
      });

      return {
        content: [{ type: 'text', text: `Found ${files.length} files:\n${files.join('\n')}` }],
        metadata: { count: files.length, files }
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${(error as Error).message}` }],
        isError: true
      };
    }
  }
};

// Grep Search Tool
const grepSearchTool: MCPTool = {
  name: 'grep_search',
  description: 'Search file contents with regex',
  inputSchema: {
    type: 'object',
    properties: {
      pattern: { type: 'string', description: 'Regex pattern' },
      path: { type: 'string', description: 'Directory to search', default: '.' },
      filePattern: { type: 'string', description: 'File pattern filter', default: '*' },
      caseSensitive: { type: 'boolean', description: 'Case sensitive', default: false },
      context: { type: 'number', description: 'Context lines', default: 0 },
      maxResults: { type: 'number', description: 'Max results', default: 100 }
    },
    required: ['pattern']
  },
  handler: async (params, _context) => {
    try {
      const { pattern, path = '.', caseSensitive = false, context = 0 } = params as {
        pattern: string;
        path?: string;
        caseSensitive?: boolean;
        context?: number;
      };

      const flags = caseSensitive ? '' : 'i';
      const cmd = `grep -r${flags}${context > 0 ? `${context}C` : ''} "${pattern}" "${path}" 2>/dev/null | head -100`;

      const { stdout } = await execAsync(cmd, { maxBuffer: 10 * 1024 * 1024 });

      return {
        content: [{ type: 'text', text: stdout || 'No matches found' }],
        metadata: { matched: stdout.split('\n').length }
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: 'No matches found' }],
        metadata: { matched: 0 }
      };
    }
  }
};

// AST Parse Tool (simplified)
const astParseTool: MCPTool = {
  name: 'ast_parse',
  description: 'Parse source code AST',
  inputSchema: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'Source file path' },
      language: { type: 'string', description: 'Programming language', enum: ['typescript', 'javascript', 'python', 'go', 'rust', 'java'] }
    },
    required: ['path']
  },
  handler: async (params, _context) => {
    try {
      const { path } = params as { path: string };
      const content = await readFile(path, 'utf-8');
      const ext = extname(path).toLowerCase();

      // Simplified symbol extraction
      const symbols: { name: string; type: string; line: number }[] = [];
      const lines = content.split('\n');

      lines.forEach((line, index) => {
        const funcMatch = line.match(/^(?:function|def|fn|func|public|private|protected)\s+(\w+)/);
        if (funcMatch) {
          symbols.push({ name: funcMatch[1], type: 'function', line: index + 1 });
        }

        const classMatch = line.match(/^(?:class|struct|interface|type)\s+(\w+)/);
        if (classMatch) {
          symbols.push({ name: classMatch[1], type: 'class', line: index + 1 });
        }
      });

      return {
        content: [{
          type: 'text',
          text: `File: ${path}\nLanguage: ${ext}\n\nSymbols (${symbols.length}):\n${symbols.map(s => `  ${s.type}: ${s.name} (line ${s.line})`).join('\n')}`
        }],
        metadata: { symbols, language: ext }
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${(error as Error).message}` }],
        isError: true
      };
    }
  }
};

// Terminal Exec Tool
const terminalExecTool: MCPTool = {
  name: 'terminal_exec',
  description: 'Execute terminal command',
  inputSchema: {
    type: 'object',
    properties: {
      command: { type: 'string', description: 'Command to execute' },
      cwd: { type: 'string', description: 'Working directory', default: '.' },
      timeout: { type: 'number', description: 'Timeout in seconds', default: 300 }
    },
    required: ['command']
  },
  handler: async (params, _context) => {
    try {
      const { command, cwd = '.', timeout = 300 } = params as { command: string; cwd?: string; timeout?: number };

      const { stdout, stderr } = await execAsync(command, {
        cwd,
        timeout: timeout * 1000,
        maxBuffer: 10 * 1024 * 1024
      });

      return {
        content: [{
          type: 'text',
          text: `Command: ${command}\n\nOutput:\n${stdout}\n${stderr ? `Errors:\n${stderr}` : ''}`
        }],
        metadata: { exitCode: 0 }
      };
    } catch (error) {
      const execError = error as { stdout?: string; stderr?: string; code?: number };
      return {
        content: [{
          type: 'text',
          text: `Command failed:\n${execError.stdout || ''}\n${execError.stderr || (error as Error).message}`
        }],
        isError: true,
        metadata: { exitCode: execError.code || 1 }
      };
    }
  }
};

// Git Status Tool
const gitStatusTool: MCPTool = {
  name: 'git_status',
  description: 'Get git repository status',
  inputSchema: {
    type: 'object',
    properties: {
      short: { type: 'boolean', description: 'Short format', default: false }
    }
  },
  handler: async (params, context) => {
    try {
      const { short = false } = params as { short?: boolean };
      const flag = short ? '--short' : '';

      const { stdout } = await execAsync(`git status ${flag}`, {
        cwd: context.workingDirectory
      });

      return {
        content: [{ type: 'text', text: stdout }]
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: 'Not a git repository or git not available' }],
        isError: true
      };
    }
  }
};

// Git Commit Tool
const gitCommitTool: MCPTool = {
  name: 'git_commit',
  description: 'Commit changes to git',
  inputSchema: {
    type: 'object',
    properties: {
      message: { type: 'string', description: 'Commit message' },
      add: { type: 'boolean', description: 'Stage all changes', default: true }
    },
    required: ['message']
  },
  handler: async (params, context) => {
    try {
      const { message, add = true } = params as { message: string; add?: boolean };

      if (add) {
        await execAsync('git add .', { cwd: context.workingDirectory });
      }

      const { stdout } = await execAsync(`git commit -m "${message.replace(/"/g, '\\"')}"`, {
        cwd: context.workingDirectory
      });

      return {
        content: [{ type: 'text', text: stdout || 'Commit successful' }]
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Git commit failed: ${(error as Error).message}` }],
        isError: true
      };
    }
  }
};

// Lint Check Tool
const lintCheckTool: MCPTool = {
  name: 'lint_check',
  description: 'Run linter on code',
  inputSchema: {
    type: 'object',
    properties: {
      files: { type: 'array', items: { type: 'string' }, description: 'Files to check' },
      fix: { type: 'boolean', description: 'Auto fix issues', default: false }
    },
    required: ['files']
  },
  handler: async (params, context) => {
    try {
      const { files, fix = false } = params as { files: string[]; fix?: boolean };

      // Auto-detect linter
      const packageJsonPath = join(context.workingDirectory, 'package.json');
      let linter = 'eslint';

      try {
        await stat(packageJsonPath);
        const pkg = JSON.parse(await readFile(packageJsonPath, 'utf-8'));
        if (pkg.devDependencies?.eslint) linter = 'eslint';
        else if (pkg.devDependencies?.pylint) linter = 'pylint';
      } catch {
        // Use default
      }

      const fixFlag = fix ? '--fix' : '';
      const { stdout, stderr } = await execAsync(
        `${linter} ${fixFlag} ${files.join(' ')}`,
        { cwd: context.workingDirectory, maxBuffer: 10 * 1024 * 1024 }
      );

      return {
        content: [{ type: 'text', text: stdout || stderr || 'Lint check complete' }]
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Lint check failed: ${(error as Error).message}` }],
        isError: true
      };
    }
  }
};

// ============================================
// Helper Functions
// ============================================

async function deleteDirectory(dirPath: string): Promise<void> {
  const entries = await readdir(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      await deleteDirectory(fullPath);
    } else {
      await unlink(fullPath);
    }
  }

  await unlink(dirPath);
}

// Export singleton instances
export const toolRegistry = new ToolRegistry();
export const permissionManager = new ToolPermissionManager();
export const toolExecutor = new ToolExecutor(toolRegistry, permissionManager);