# 工具层设计文档

## 概述

工具层（Tool Layer）是 CodePilot-X 与外部系统交互的基础设施层，基于 **MCP (Model Context Protocol)** 协议标准化工具接口，为 Agent 提供文件操作、代码搜索、终端执行等核心能力。

## MCP 协议规范

### 1. 协议概述

MCP 是 Anthropic 提出的标准协议，用于定义 LLM 应用与外部工具的交互方式。

**核心概念**：
- **Tool（工具）**：单个可执行操作
- **Resource（资源）**：可访问的数据源
- **Prompt（提示词模板）**：可复用的提示词

### 2. 工具定义规范

```typescript
/**
 * MCP 工具标准接口
 */
interface MCPTool {
  // 工具名称（唯一标识）
  name: string;
  
  // 工具描述（供 LLM 理解用途）
  description: string;
  
  // 输入参数的 JSON Schema
  inputSchema: {
    type: 'object';
    properties: Record<string, JSONSchemaProperty>;
    required?: string[];
  };
  
  // 执行处理器
  handler: (params: any, context: ToolContext) => Promise<MCPResponse>;
}

/**
 * JSON Schema 属性定义
 */
interface JSONSchemaProperty {
  type: string;
  description: string;
  enum?: string[];
  default?: any;
  minimum?: number;
  maximum?: number;
  pattern?: string;
}

/**
 * 工具执行上下文
 */
interface ToolContext {
  // 调用者信息
  agent: AgentRole;
  taskId: string;
  sessionId: string;
  
  // 权限信息
  permissions: Permission[];
  
  // 资源限制
  limits: ResourceLimits;
  
  // 执行环境
  workingDirectory: string;
  environmentVariables: Record<string, string>;
}

/**
 * MCP 响应结构
 */
interface MCPResponse {
  // 响应内容
  content: MCPContent[];
  
  // 是否为错误响应
  isError?: boolean;
  
  // 元数据
  metadata?: Record<string, any>;
}

type MCPContent = 
  | TextContent
  | ImageContent
  | ResourceContent;

interface TextContent {
  type: 'text';
  text: string;
}

interface ImageContent {
  type: 'image';
  data: string;          // Base64 编码
  mimeType: string;
}

interface ResourceContent {
  type: 'resource';
  resource: {
    uri: string;
    mimeType?: string;
    text?: string;
    blob?: string;       // Base64 编码
  };
}
```

## 工具分类与实现

### 1. 文件操作工具

#### file_read - 读取文件

```typescript
const fileReadTool: MCPTool = {
  name: 'file_read',
  description: '读取指定文件的内容。支持文本文件和二进制文件。',
  
  inputSchema: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: '文件路径（相对于工作目录或绝对路径）'
      },
      encoding: {
        type: 'string',
        description: '文件编码',
        enum: ['utf-8', 'utf-16', 'latin1', 'binary'],
        default: 'utf-8'
      },
      offset: {
        type: 'number',
        description: '读取起始行号（可选，用于分页读取大文件）',
        minimum: 1
      },
      limit: {
        type: 'number',
        description: '读取行数限制（可选）',
        minimum: 1,
        maximum: 10000
      }
    },
    required: ['path']
  },
  
  handler: async (params, context) => {
    const { path, encoding = 'utf-8', offset, limit } = params;
    
    try {
      // 安全检查
      const absolutePath = resolvePath(path, context.workingDirectory);
      if (!isWithinWorkspace(absolutePath, context.workingDirectory)) {
        throw new Error('路径超出工作目录范围');
      }
      
      // 读取文件
      if (offset && limit) {
        // 分页读取
        const lines = await readFileLines(absolutePath, offset, limit);
        return {
          content: [{ type: 'text', text: lines.join('\n') }],
          metadata: { totalLines: await countFileLines(absolutePath) }
        };
      } else {
        // 全量读取
        const content = await fs.readFile(absolutePath, encoding);
        return {
          content: [{ type: 'text', text: content.toString() }]
        };
      }
    } catch (error: any) {
      return {
        content: [{ type: 'text', text: `错误: ${error.message}` }],
        isError: true
      };
    }
  }
};
```

#### file_write - 写入文件

```typescript
const fileWriteTool: MCPTool = {
  name: 'file_write',
  description: '将内容写入文件。如果文件不存在会自动创建，如果存在则覆盖。',
  
  inputSchema: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: '文件路径'
      },
      content: {
        type: 'string',
        description: '文件内容'
      },
      encoding: {
        type: 'string',
        description: '文件编码',
        default: 'utf-8'
      },
      mode: {
        type: 'string',
        description: '写入模式',
        enum: ['overwrite', 'append', 'prepend'],
        default: 'overwrite'
      },
      backup: {
        type: 'boolean',
        description: '是否创建备份',
        default: true
      }
    },
    required: ['path', 'content']
  },
  
  handler: async (params, context) => {
    const { path, content, encoding = 'utf-8', mode = 'overwrite', backup = true } = params;
    
    try {
      // 权限检查
      if (!hasPermission(context.permissions, 'file:write')) {
        throw new Error('没有文件写入权限');
      }
      
      // 备份现有文件
      if (backup && await fs.exists(path)) {
        await createBackup(path);
      }
      
      // 写入内容
      const absolutePath = resolvePath(path, context.workingDirectory);
      
      switch (mode) {
        case 'append':
          await fs.appendFile(absolutePath, content, encoding);
          break;
        case 'prepend':
          const existing = await fs.readFile(absolutePath, encoding);
          await fs.writeFile(absolutePath, content + existing, encoding);
          break;
        default:
          await fs.writeFile(absolutePath, content, encoding);
      }
      
      return {
        content: [{ type: 'text', text: `成功写入文件: ${path}` }],
        metadata: { bytesWritten: Buffer.byteLength(content, encoding) }
      };
    } catch (error: any) {
      return {
        content: [{ type: 'text', text: `错误: ${error.message}` }],
        isError: true
      };
    }
  }
};
```

#### file_delete - 删除文件

```typescript
const fileDeleteTool: MCPTool = {
  name: 'file_delete',
  description: '删除指定文件。此操作不可逆，需要用户确认。',
  
  inputSchema: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: '要删除的文件路径'
      },
      recursive: {
        type: 'boolean',
        description: '是否递归删除目录',
        default: false
      },
      force: {
        type: 'boolean',
        description: '强制删除（忽略不存在的文件）',
        default: false
      }
    },
    required: ['path']
  },
  
  handler: async (params, context) => {
    const { path, recursive = false, force = false } = params;
    
    try {
      // 高风险操作，需要用户确认
      const approved = await requestUserApproval({
        operation: 'file_delete',
        path,
        message: `确定要删除 ${path} 吗？此操作不可逆。`
      });
      
      if (!approved) {
        return {
          content: [{ type: 'text', text: '操作已取消' }],
          metadata: { cancelled: true }
        };
      }
      
      const absolutePath = resolvePath(path, context.workingDirectory);
      
      // 创建备份
      await createBackup(absolutePath);
      
      // 删除文件/目录
      if (recursive && (await fs.stat(absolutePath)).isDirectory()) {
        await fs.rm(absolutePath, { recursive: true, force });
      } else {
        await fs.unlink(absolutePath);
      }
      
      return {
        content: [{ type: 'text', text: `成功删除: ${path}` }]
      };
    } catch (error: any) {
      return {
        content: [{ type: 'text', text: `错误: ${error.message}` }],
        isError: true
      };
    }
  }
};
```

#### file_search - 搜索文件

```typescript
const fileSearchTool: MCPTool = {
  name: 'file_search',
  description: '根据模式搜索文件。支持通配符和正则表达式。',
  
  inputSchema: {
    type: 'object',
    properties: {
      pattern: {
        type: 'string',
        description: '搜索模式（如 *.ts, test-*.js）'
      },
      path: {
        type: 'string',
        description: '搜索起始目录',
        default: '.'
      },
      type: {
        type: 'string',
        description: '文件类型过滤',
        enum: ['file', 'directory', 'all'],
        default: 'file'
      },
      maxDepth: {
        type: 'number',
        description: '最大搜索深度',
        default: 10
      },
      ignore: {
        type: 'array',
        items: { type: 'string' },
        description: '忽略的模式（如 node_modules, .git）',
        default: ['node_modules', '.git', 'dist', 'build']
      }
    },
    required: ['pattern']
  },
  
  handler: async (params, context) => {
    const { pattern, path = '.', type = 'file', maxDepth = 10, ignore = [] } = params;
    
    try {
      const searchPath = resolvePath(path, context.workingDirectory);
      
      const files = await searchFiles(searchPath, pattern, {
        type,
        maxDepth,
        ignore: [...ignore, ...getDefaultIgnores()]
      });
      
      return {
        content: [{
          type: 'text',
          text: `找到 ${files.length} 个文件:\n${files.map(f => `  - ${f}`).join('\n')}`
        }],
        metadata: { count: files.length, files }
      };
    } catch (error: any) {
      return {
        content: [{ type: 'text', text: `错误: ${error.message}` }],
        isError: true
      };
    }
  }
};
```

### 2. 代码搜索工具

#### grep_search - 内容搜索

```typescript
const grepSearchTool: MCPTool = {
  name: 'grep_search',
  description: '在文件中搜索匹配的文本模式。支持正则表达式。',
  
  inputSchema: {
    type: 'object',
    properties: {
      pattern: {
        type: 'string',
        description: '搜索模式（正则表达式）'
      },
      path: {
        type: 'string',
        description: '搜索路径',
        default: '.'
      },
      filePattern: {
        type: 'string',
        description: '文件模式过滤（如 *.ts, *.{js,ts}）',
        default: '*'
      },
      caseSensitive: {
        type: 'boolean',
        description: '是否区分大小写',
        default: false
      },
      context: {
        type: 'number',
        description: '显示匹配行的前后行数',
        default: 0
      },
      maxResults: {
        type: 'number',
        description: '最大结果数',
        default: 100
      }
    },
    required: ['pattern']
  },
  
  handler: async (params, context) => {
    const {
      pattern,
      path = '.',
      filePattern = '*',
      caseSensitive = false,
      context = 0,
      maxResults = 100
    } = params;
    
    try {
      const searchPath = resolvePath(path, context.workingDirectory);
      
      const results = await grepSearch(searchPath, pattern, {
        filePattern,
        caseSensitive,
        context,
        maxResults
      });
      
      // 格式化输出
      const output = results.map(r => 
        `${r.file}:${r.line}:${r.match}\n${r.context || ''}`
      ).join('\n');
      
      return {
        content: [{
          type: 'text',
          text: `找到 ${results.length} 个匹配:\n\n${output}`
        }],
        metadata: { count: results.length, results }
      };
    } catch (error: any) {
      return {
        content: [{ type: 'text', text: `错误: ${error.message}` }],
        isError: true
      };
    }
  }
};
```

#### ast_parse - AST 解析

```typescript
const astParseTool: MCPTool = {
  name: 'ast_parse',
  description: '解析源代码的抽象语法树（AST），提取函数、类、变量等符号信息。',
  
  inputSchema: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: '源代码文件路径'
      },
      language: {
        type: 'string',
        description: '编程语言',
        enum: ['typescript', 'javascript', 'python', 'go', 'rust', 'java']
      },
      extract: {
        type: 'array',
        items: {
          type: 'string',
          enum: ['functions', 'classes', 'variables', 'imports', 'exports', 'all']
        },
        description: '要提取的符号类型',
        default: ['all']
      }
    },
    required: ['path']
  },
  
  handler: async (params, context) => {
    const { path, language, extract = ['all'] } = params;
    
    try {
      const absolutePath = resolvePath(path, context.workingDirectory);
      const code = await fs.readFile(absolutePath, 'utf-8');
      
      // 检测语言
      const detectedLang = language || detectLanguage(absolutePath);
      
      // 解析 AST
      const ast = await parseAST(code, detectedLang);
      
      // 提取符号
      const symbols = extractSymbols(ast, extract);
      
      return {
        content: [{
          type: 'text',
          text: `文件: ${path}\n语言: ${detectedLang}\n\n${formatSymbols(symbols)}`
        }],
        metadata: { symbols, language: detectedLang }
      };
    } catch (error: any) {
      return {
        content: [{ type: 'text', text: `错误: ${error.message}` }],
        isError: true
      };
    }
  }
};
```

### 3. 终端执行工具

#### terminal_exec - 执行命令

```typescript
const terminalExecTool: MCPTool = {
  name: 'terminal_exec',
  description: '在终端中执行命令。支持交互式命令和后台执行。',
  
  inputSchema: {
    type: 'object',
    properties: {
      command: {
        type: 'string',
        description: '要执行的命令'
      },
      args: {
        type: 'array',
        items: { type: 'string' },
        description: '命令参数'
      },
      cwd: {
        type: 'string',
        description: '执行目录',
        default: '.'
      },
      timeout: {
        type: 'number',
        description: '超时时间（秒）',
        default: 300
      },
      background: {
        type: 'boolean',
        description: '是否后台执行',
        default: false
      },
      env: {
        type: 'object',
        description: '环境变量'
      }
    },
    required: ['command']
  },
  
  handler: async (params, context) => {
    const {
      command,
      args = [],
      cwd = '.',
      timeout = 300,
      background = false,
      env = {}
    } = params;
    
    try {
      // 权限检查
      if (!isCommandAllowed(command, context.permissions)) {
        throw new Error(`命令 "${command}" 不在允许列表中`);
      }
      
      // 高风险命令需要确认
      if (isHighRiskCommand(command)) {
        const approved = await requestUserApproval({
          operation: 'terminal_exec',
          command: `${command} ${args.join(' ')}`,
          message: `确定要执行命令吗？`
        });
        
        if (!approved) {
          return {
            content: [{ type: 'text', text: '命令执行已取消' }],
            metadata: { cancelled: true }
          };
        }
      }
      
      const workDir = resolvePath(cwd, context.workingDirectory);
      
      // 执行命令
      const result = await executeCommand(command, args, {
        cwd: workDir,
        timeout: timeout * 1000,
        background,
        env: { ...process.env, ...context.environmentVariables, ...env }
      });
      
      return {
        content: [{
          type: 'text',
          text: `命令: ${command} ${args.join(' ')}\n退出码: ${result.exitCode}\n\n输出:\n${result.stdout}\n${result.stderr}`
        }],
        metadata: {
          exitCode: result.exitCode,
          duration: result.duration,
          pid: result.pid
        }
      };
    } catch (error: any) {
      return {
        content: [{ type: 'text', text: `错误: ${error.message}` }],
        isError: true
      };
    }
  }
};

// 命令白名单
const ALLOWED_COMMANDS = [
  'npm', 'yarn', 'pnpm',
  'git',
  'node', 'python', 'python3',
  'go', 'cargo', 'rustc',
  'javac', 'java',
  'docker', 'kubectl',
  'ls', 'cat', 'grep', 'find', 'mkdir', 'rm', 'cp', 'mv'
];

function isCommandAllowed(command: string, permissions: Permission[]): boolean {
  const baseCommand = command.split(' ')[0];
  return ALLOWED_COMMANDS.includes(baseCommand) || 
         permissions.some(p => p === 'terminal:unrestricted');
}

function isHighRiskCommand(command: string): boolean {
  const riskyPatterns = [
    /rm\s+-rf/,
    /git\s+push/,
    /git\s+reset\s+--hard/,
    /npm\s+publish/,
    /docker\s+rm/,
    /kubectl\s+delete/
  ];
  
  return riskyPatterns.some(p => p.test(command));
}
```

### 4. Git 操作工具

#### git_status - 查看状态

```typescript
const gitStatusTool: MCPTool = {
  name: 'git_status',
  description: '查看 Git 仓库状态，包括修改、暂存、未跟踪的文件。',
  
  inputSchema: {
    type: 'object',
    properties: {
      short: {
        type: 'boolean',
        description: '简洁输出',
        default: false
      }
    }
  },
  
  handler: async (params, context) => {
    try {
      const status = await git.status({ cwd: context.workingDirectory });
      
      const output = params.short
        ? formatShortStatus(status)
        : formatDetailedStatus(status);
      
      return {
        content: [{ type: 'text', text: output }],
        metadata: status
      };
    } catch (error: any) {
      return {
        content: [{ type: 'text', text: `错误: ${error.message}` }],
        isError: true
      };
    }
  }
};
```

#### git_commit - 提交代码

```typescript
const gitCommitTool: MCPTool = {
  name: 'git_commit',
  description: '提交代码到 Git 仓库。会自动生成提交信息或使用提供的信息。',
  
  inputSchema: {
    type: 'object',
    properties: {
      message: {
        type: 'string',
        description: '提交信息'
      },
      files: {
        type: 'array',
        items: { type: 'string' },
        description: '要提交的文件（默认所有已暂存的文件）'
      },
      add: {
        type: 'boolean',
        description: '是否自动添加文件到暂存区',
        default: true
      },
      amend: {
        type: 'boolean',
        description: '是否修改上一次提交',
        default: false
      }
    },
    required: ['message']
  },
  
  handler: async (params, context) => {
    const { message, files, add = true, amend = false } = params;
    
    try {
      // 查看当前状态
      const status = await git.status({ cwd: context.workingDirectory });
      
      if (status.files.length === 0) {
        return {
          content: [{ type: 'text', text: '没有要提交的更改' }],
          metadata: { noChanges: true }
        };
      }
      
      // 添加文件
      if (add && files) {
        await git.add(files, { cwd: context.workingDirectory });
      } else if (add) {
        await git.add('.', { cwd: context.workingDirectory });
      }
      
      // 提交
      const commitHash = await git.commit(message, {
        cwd: context.workingDirectory,
        amend
      });
      
      return {
        content: [{
          type: 'text',
          text: `成功提交: ${commitHash}\n${message}`
        }],
        metadata: { commitHash, message }
      };
    } catch (error: any) {
      return {
        content: [{ type: 'text', text: `错误: ${error.message}` }],
        isError: true
      };
    }
  }
};
```

### 5. 代码分析工具

#### lint_check - 代码检查

```typescript
const lintCheckTool: MCPTool = {
  name: 'lint_check',
  description: '运行 Linter 检查代码质量。支持 ESLint、Pylint 等多种 Linter。',
  
  inputSchema: {
    type: 'object',
    properties: {
      files: {
        type: 'array',
        items: { type: 'string' },
        description: '要检查的文件或目录'
      },
      fix: {
        type: 'boolean',
        description: '是否自动修复问题',
        default: false
      },
      linter: {
        type: 'string',
        description: '使用的 Linter（自动检测）',
        enum: ['eslint', 'pylint', 'golint', 'rubocop', 'auto']
      }
    },
    required: ['files']
  },
  
  handler: async (params, context) => {
    const { files, fix = false, linter = 'auto' } = params;
    
    try {
      // 检测 Linter
      const detectedLinter = linter === 'auto' 
        ? await detectLinter(context.workingDirectory)
        : linter;
      
      // 运行检查
      const results = await runLinter(detectedLinter, files, {
        cwd: context.workingDirectory,
        fix
      });
      
      // 格式化输出
      const output = formatLintResults(results);
      
      return {
        content: [{ type: 'text', text: output }],
        metadata: {
          linter: detectedLinter,
          errorCount: results.errors.length,
          warningCount: results.warnings.length,
          fixableCount: results.fixable.length
        }
      };
    } catch (error: any) {
      return {
        content: [{ type: 'text', text: `错误: ${error.message}` }],
        isError: true
      };
    }
  }
};
```

### 6. 外部集成工具

#### web_search - 网络搜索

```typescript
const webSearchTool: MCPTool = {
  name: 'web_search',
  description: '搜索互联网获取信息。支持技术文档、API 文档等。',
  
  inputSchema: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        description: '搜索查询'
      },
      maxResults: {
        type: 'number',
        description: '最大结果数',
        default: 5
      },
      type: {
        type: 'string',
        description: '搜索类型',
        enum: ['general', 'documentation', 'api', 'code'],
        default: 'general'
      }
    },
    required: ['query']
  },
  
  handler: async (params, context) => {
    const { query, maxResults = 5, type = 'general' } = params;
    
    try {
      const results = await searchWeb(query, { maxResults, type });
      
      const output = results.map((r, i) =>
        `${i + 1}. ${r.title}\n   ${r.url}\n   ${r.snippet}\n`
      ).join('\n');
      
      return {
        content: [{
          type: 'text',
          text: `搜索 "${query}" 的结果:\n\n${output}`
        }],
        metadata: { results }
      };
    } catch (error: any) {
      return {
        content: [{ type: 'text', text: `错误: ${error.message}` }],
        isError: true
      };
    }
  }
};
```

#### api_call - 调用外部 API

```typescript
const apiCallTool: MCPTool = {
  name: 'api_call',
  description: '调用外部 REST API。',
  
  inputSchema: {
    type: 'object',
    properties: {
      url: {
        type: 'string',
        description: 'API URL'
      },
      method: {
        type: 'string',
        description: 'HTTP 方法',
        enum: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
        default: 'GET'
      },
      headers: {
        type: 'object',
        description: '请求头'
      },
      body: {
        type: 'object',
        description: '请求体'
      },
      timeout: {
        type: 'number',
        description: '超时时间（秒）',
        default: 30
      }
    },
    required: ['url']
  },
  
  handler: async (params, context) => {
    const { url, method = 'GET', headers = {}, body, timeout = 30 } = params;
    
    try {
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...headers
        },
        body: body ? JSON.stringify(body) : undefined,
        timeout: timeout * 1000
      });
      
      const data = await response.json();
      
      return {
        content: [{
          type: 'text',
          text: `状态码: ${response.status}\n\n响应:\n${JSON.stringify(data, null, 2)}`
        }],
        metadata: {
          status: response.status,
          headers: Object.fromEntries(response.headers)
        }
      };
    } catch (error: any) {
      return {
        content: [{ type: 'text', text: `错误: ${error.message}` }],
        isError: true
      };
    }
  }
};
```

## 工具注册与管理

### 1. 工具注册表

```typescript
class ToolRegistry {
  private tools: Map<string, MCPTool>;
  private categories: Map<string, string[]>;
  
  constructor() {
    this.tools = new Map();
    this.categories = new Map();
    
    this.registerBuiltinTools();
  }
  
  private registerBuiltinTools(): void {
    // 文件操作
    this.register(fileReadTool, 'file');
    this.register(fileWriteTool, 'file');
    this.register(fileDeleteTool, 'file');
    this.register(fileSearchTool, 'file');
    
    // 代码搜索
    this.register(grepSearchTool, 'search');
    this.register(astParseTool, 'search');
    
    // 终端执行
    this.register(terminalExecTool, 'terminal');
    
    // Git 操作
    this.register(gitStatusTool, 'git');
    this.register(gitCommitTool, 'git');
    
    // 代码分析
    this.register(lintCheckTool, 'analysis');
    
    // 外部集成
    this.register(webSearchTool, 'external');
    this.register(apiCallTool, 'external');
  }
  
  register(tool: MCPTool, category: string): void {
    if (this.tools.has(tool.name)) {
      throw new Error(`工具 ${tool.name} 已注册`);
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
    return names.map(name => this.tools.get(name)!);
  }
  
  list(): MCPTool[] {
    return Array.from(this.tools.values());
  }
}
```

### 2. 权限控制

```typescript
class ToolPermissionManager {
  private permissionPolicies: Map<AgentRole, ToolPermissionPolicy>;
  
  constructor() {
    this.permissionPolicies = new Map([
      [AgentRole.Architect, {
        allowed: ['file_read', 'file_write', 'grep_search', 'ast_parse', 'web_search'],
        denied: ['file_delete', 'terminal_exec'],
        requireApproval: []
      }],
      [AgentRole.Coder, {
        allowed: ['file_read', 'file_write', 'file_delete', 'grep_search', 'ast_parse', 'terminal_exec', 'git_status', 'lint_check'],
        denied: ['git_push'],
        requireApproval: ['file_delete', 'terminal_exec']
      }],
      [AgentRole.Reviewer, {
        allowed: ['file_read', 'grep_search', 'ast_parse', 'git_status', 'lint_check'],
        denied: ['file_write', 'file_delete', 'terminal_exec', 'git_commit'],
        requireApproval: []
      }],
      [AgentRole.Tester, {
        allowed: ['file_read', 'file_write', 'grep_search', 'terminal_exec', 'lint_check'],
        denied: ['file_delete', 'git_commit', 'git_push'],
        requireApproval: ['terminal_exec']
      }],
      [AgentRole.DevOps, {
        allowed: ['file_read', 'file_write', 'terminal_exec', 'git_status', 'git_commit', 'api_call'],
        denied: [],
        requireApproval: ['git_push', 'terminal_exec']
      }]
    ]);
  }
  
  async checkPermission(
    agentRole: AgentRole,
    toolName: string,
    params: any
  ): Promise<PermissionCheckResult> {
    const policy = this.permissionPolicies.get(agentRole);
    
    if (!policy) {
      return { allowed: false, reason: '未找到权限策略' };
    }
    
    // 检查黑名单
    if (policy.denied.includes(toolName)) {
      return { allowed: false, reason: '工具在黑名单中' };
    }
    
    // 检查白名单
    if (!policy.allowed.includes(toolName)) {
      return { allowed: false, reason: '工具不在白名单中' };
    }
    
    // 检查是否需要审批
    if (policy.requireApproval.includes(toolName)) {
      const approved = await this.requestApproval(agentRole, toolName, params);
      
      if (!approved) {
        return { allowed: false, reason: '用户拒绝操作' };
      }
    }
    
    return { allowed: true };
  }
  
  private async requestApproval(
    agentRole: AgentRole,
    toolName: string,
    params: any
  ): Promise<boolean> {
    return await requestUserApproval({
      operation: 'tool_execution',
      agent: agentRole,
      tool: toolName,
      params,
      message: `${agentRole} 请求执行工具 ${toolName}`
    });
  }
}
```

### 3. 工具执行器

```typescript
class ToolExecutor {
  private registry: ToolRegistry;
  private permissionManager: ToolPermissionManager;
  private sanitizer: ToolInputSanitizer;
  
  async execute(
    toolName: string,
    params: any,
    context: ToolContext
  ): Promise<MCPResponse> {
    // 1. 获取工具定义
    const tool = this.registry.get(toolName);
    if (!tool) {
      return {
        content: [{ type: 'text', text: `工具 ${toolName} 不存在` }],
        isError: true
      };
    }
    
    // 2. 验证参数
    const validation = this.validateParams(tool, params);
    if (!validation.valid) {
      return {
        content: [{ type: 'text', text: `参数验证失败: ${validation.errors.join(', ')}` }],
        isError: true
      };
    }
    
    // 3. 清理输入
    const sanitizedParams = this.sanitizer.sanitize(toolName, params);
    
    // 4. 检查权限
    const permissionCheck = await this.permissionManager.checkPermission(
      context.agent,
      toolName,
      sanitizedParams
    );
    
    if (!permissionCheck.allowed) {
      return {
        content: [{ type: 'text', text: `权限拒绝: ${permissionCheck.reason}` }],
        isError: true
      };
    }
    
    // 5. 执行工具
    try {
      const startTime = Date.now();
      const result = await tool.handler(sanitizedParams, context);
      const duration = Date.now() - startTime;
      
      // 6. 记录审计日志
      await this.auditLog({
        tool: toolName,
        agent: context.agent,
        params: sanitizedParams,
        result,
        duration,
        timestamp: Date.now()
      });
      
      return result;
    } catch (error: any) {
      return {
        content: [{ type: 'text', text: `执行失败: ${error.message}` }],
        isError: true
      };
    }
  }
  
  private validateParams(tool: MCPTool, params: any): ValidationResult {
    const ajv = new Ajv();
    const validate = ajv.compile(tool.inputSchema);
    const valid = validate(params);
    
    return {
      valid: !!valid,
      errors: validate.errors?.map(e => e.message) || []
    };
  }
}
```

## 工具扩展机制

### 1. 自定义工具插件

```typescript
interface ToolPlugin {
  name: string;
  version: string;
  tools: MCPTool[];
  dependencies?: string[];
  
  initialize(context: PluginContext): Promise<void>;
  shutdown(): Promise<void>;
}

// 示例：数据库工具插件
const databaseToolsPlugin: ToolPlugin = {
  name: 'database-tools',
  version: '1.0.0',
  
  tools: [
    {
      name: 'db_query',
      description: '执行数据库查询',
      inputSchema: {
        type: 'object',
        properties: {
          connection: { type: 'string', description: '数据库连接名称' },
          query: { type: 'string', description: 'SQL 查询' }
        },
        required: ['connection', 'query']
      },
      handler: async (params, context) => {
        // 实现查询逻辑
      }
    }
  ],
  
  async initialize(context) {
    // 初始化数据库连接
  },
  
  async shutdown() {
    // 关闭连接
  }
};
```

### 2. 插件加载器

```typescript
class ToolPluginLoader {
  private plugins: Map<string, ToolPlugin>;
  private registry: ToolRegistry;
  
  async loadPlugin(pluginPath: string): Promise<void> {
    // 动态加载插件
    const plugin = await import(pluginPath);
    
    // 验证插件结构
    this.validatePlugin(plugin);
    
    // 初始化插件
    await plugin.initialize(this.createPluginContext());
    
    // 注册工具
    for (const tool of plugin.tools) {
      this.registry.register(tool, plugin.name);
    }
    
    this.plugins.set(plugin.name, plugin);
  }
  
  async unloadPlugin(name: string): Promise<void> {
    const plugin = this.plugins.get(name);
    if (!plugin) return;
    
    // 关闭插件
    await plugin.shutdown();
    
    // 移除工具
    for (const tool of plugin.tools) {
      this.registry.unregister(tool.name);
    }
    
    this.plugins.delete(name);
  }
}
```

## 性能优化

### 1. 工具调用缓存

```typescript
class ToolCallCache {
  private cache: LRUCache<string, CachedResult>;
  
  async executeOrCache(
    toolName: string,
    params: any,
    executor: () => Promise<MCPResponse>
  ): Promise<MCPResponse> {
    // 只读操作才缓存
    if (!this.isCacheable(toolName)) {
      return await executor();
    }
    
    const cacheKey = this.generateCacheKey(toolName, params);
    
    // 检查缓存
    const cached = this.cache.get(cacheKey);
    if (cached && !this.isStale(cached)) {
      return cached.result;
    }
    
    // 执行并缓存
    const result = await executor();
    this.cache.set(cacheKey, {
      result,
      timestamp: Date.now()
    });
    
    return result;
  }
  
  private isCacheable(toolName: string): boolean {
    const cacheableTools = [
      'file_read',
      'grep_search',
      'ast_parse',
      'git_status'
    ];
    
    return cacheableTools.includes(toolName);
  }
}
```

### 2. 批量操作优化

```typescript
class BatchOperationOptimizer {
  async optimizeBatch(
    operations: ToolOperation[]
  ): Promise<OptimizedBatch> {
    // 合并相同工具的调用
    const grouped = this.groupByTool(operations);
    
    const optimized: OptimizedOperation[] = [];
    
    for (const [toolName, ops] of grouped) {
      // 检查是否支持批量
      if (this.supportsBatch(toolName)) {
        optimized.push(this.mergeOperations(toolName, ops));
      } else {
        optimized.push(...ops);
      }
    }
    
    return {
      operations: optimized,
      savings: operations.length - optimized.length
    };
  }
  
  private mergeOperations(
    toolName: string,
    operations: ToolOperation[]
  ): OptimizedOperation {
    // 合并参数
    const mergedParams = this.mergeParams(
      operations.map(op => op.params)
    );
    
    return {
      tool: toolName,
      params: mergedParams,
      originalCount: operations.length
    };
  }
}
```

## 总结

工具层设计的关键点：

1. **标准化接口**：基于 MCP 协议定义统一工具接口
2. **分类清晰**：文件、搜索、终端、Git、分析、外部集成
3. **安全可控**：权限分级、白名单、用户确认
4. **易于扩展**：插件机制支持自定义工具
5. **性能优化**：缓存、批量处理、并行执行

这为 Agent 提供了强大而安全的操作能力，是系统功能的基础。
