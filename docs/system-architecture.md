# CodePilot-X 系统架构设计

## 架构概览

CodePilot-X 采用**分层架构**设计，从上到下分为 5 层：

```
┌─────────────────────────────────────────────────────────────┐
│                     CLI Interface Layer                      │
│  (命令解析、参数处理、输出渲染、交互式对话)                    │
├─────────────────────────────────────────────────────────────┤
│                    Orchestration Layer                       │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ Plan Engine  │  │ Agent Router │  │ Task Manager │      │
│  │ (规划引擎)    │  │ (Agent路由)   │  │ (任务管理)    │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
├─────────────────────────────────────────────────────────────┤
│                     Agent Layer                              │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐          │
│  │Coder    │ │Reviewer │ │Tester   │ │Architect│          │
│  │Agent    │ │Agent    │ │Agent    │ │Agent    │          │
│  └─────────┘ └─────────┘ └─────────┘ └─────────┘          │
├─────────────────────────────────────────────────────────────┤
│                    Tool Layer (MCP Protocol)                 │
│  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐   │
│  │File    │ │Search  │ │Terminal│ │Git     │ │Linter  │   │
│  │Tool    │ │Tool    │ │Tool    │ │Tool    │ │Tool    │   │
│  └────────┘ └────────┘ └────────┘ └────────┘ └────────┘   │
├─────────────────────────────────────────────────────────────┤
│                   Context & Memory Layer                     │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐        │
│  │Project Ctx  │  │Session Ctx  │  │Long-term    │        │
│  │(项目上下文)  │  │(会话上下文)  │  │Memory(记忆) │        │
│  └─────────────┘  └─────────────┘  └─────────────┘        │
├─────────────────────────────────────────────────────────────┤
│                    LLM Gateway Layer                         │
│  (多模型支持: Claude/GPT-4/Gemini/本地模型)                  │
└─────────────────────────────────────────────────────────────┘
```

## 核心模块详解

### 1. CLI Interface Layer (命令行接口层)

**职责**：用户交互入口，处理命令解析和输出渲染

#### 1.1 命令解析器 (Command Parser)

```typescript
interface CLICommand {
  name: string;           // 命令名称
  description: string;    // 命令描述
  options: Option[];      // 命令选项
  handler: Function;      // 处理函数
  examples: string[];     // 使用示例
}

// 示例命令定义
const planCommand: CLICommand = {
  name: 'plan',
  description: '生成任务计划',
  options: [
    { name: 'input', type: 'string', required: true, description: '需求描述' },
    { name: 'interactive', type: 'boolean', default: false, description: '交互式模式' },
    { name: 'output', type: 'string', default: 'task-tree.json', description: '输出文件' }
  ],
  handler: async (args) => {
    const planEngine = new PlanEngine();
    const taskTree = await planEngine.decompose(args.input);
    await saveTaskTree(taskTree, args.output);
    renderTaskTree(taskTree);
  }
};
```

#### 1.2 输出渲染器 (Output Renderer)

**支持的输出格式**：
- **文本模式**：传统 CLI 输出，适合脚本集成
- **TUI 模式**：终端用户界面，支持交互式选择
- **JSON 模式**：结构化输出，适合 API 集成
- **Markdown 模式**：适合文档生成

**实时更新机制**：
```typescript
class ProgressRenderer {
  private spinner: Spinner;
  private progressBar: ProgressBar;
  
  renderTaskProgress(task: TaskNode) {
    // 显示任务状态
    this.spinner.text = `[${task.status}] ${task.description}`;
    
    // 更新进度条
    const progress = this.calculateProgress(task);
    this.progressBar.update(progress);
    
    // 实时刷新终端
    this.spinner.render();
  }
}
```

### 2. Orchestration Layer (编排层)

**职责**：协调各模块工作，是系统的大脑

#### 2.1 Plan Engine (规划引擎)

**核心职责**：
1. 需求理解与任务分解
2. 依赖关系分析
3. 执行计划生成
4. 动态调整与优化

**关键数据结构**：
```typescript
interface TaskNode {
  id: string;                           // 任务唯一标识
  description: string;                  // 任务描述
  type: 'sequential' | 'parallel' | 'conditional';
  status: TaskStatus;                   // pending | running | completed | failed | skipped
  dependencies: string[];               // 依赖的任务ID列表
  priority: number;                     // 优先级 (1-10)
  estimatedTime: number;                // 预估时间(秒)
  assignedAgent: AgentRole;             // 分配的Agent
  subtasks: TaskNode[];                 // 子任务列表
  checkpoint?: Checkpoint;              // 检查点数据
  result?: TaskResult;                  // 执行结果
  metadata: Record<string, any>;        // 元数据
}

enum TaskStatus {
  Pending = 'pending',
  Running = 'running',
  Completed = 'completed',
  Failed = 'failed',
  Skipped = 'skipped',
  WaitingForApproval = 'waiting_for_approval'
}
```

**任务分解算法**：
```typescript
class PlanEngine {
  async decompose(requirement: string): Promise<TaskNode> {
    // 1. LLM 分析需求
    const analysis = await this.llm.analyze(requirement);
    
    // 2. 生成初始任务树
    const rootTask = await this.generateTaskTree(analysis);
    
    // 3. 依赖分析
    this.analyzeDependencies(rootTask);
    
    // 4. 优先级排序
    this.prioritizeTasks(rootTask);
    
    // 5. Agent 分配
    await this.assignAgents(rootTask);
    
    // 6. 时间估算
    this.estimateTime(rootTask);
    
    return rootTask;
  }
  
  private analyzeDependencies(root: TaskNode) {
    // 构建依赖图 (DAG)
    const dag = new DependencyGraph();
    
    // 深度遍历任务树
    traverse(root, (task) => {
      // 通过 LLM 识别依赖关系
      const deps = this.identifyDependencies(task, root);
      task.dependencies = deps;
      dag.addNode(task.id, deps);
    });
    
    // 检测循环依赖
    if (dag.hasCycle()) {
      throw new Error('检测到循环依赖，请调整任务分解策略');
    }
  }
}
```

#### 2.2 Agent Router (Agent 路由器)

**核心职责**：
1. 根据任务类型分配合适的 Agent
2. 管理 Agent 生命周期
3. 负载均衡与资源调度
4. 结果合并与冲突处理

**路由策略**：
```typescript
class AgentRouter {
  private agents: Map<AgentRole, AgentInstance>;
  private loadBalancer: LoadBalancer;
  
  async routeTask(task: TaskNode): Promise<AgentInstance> {
    // 1. 根据任务类型选择候选 Agent
    const candidates = this.selectCandidates(task);
    
    // 2. 检查 Agent 可用性
    const available = candidates.filter(a => a.isAvailable());
    
    // 3. 负载均衡选择
    const selected = this.loadBalancer.select(available);
    
    // 4. 绑定任务
    await selected.assign(task);
    
    return selected;
  }
  
  private selectCandidates(task: TaskNode): AgentInstance[] {
    const roleMap: Record<string, AgentRole[]> = {
      'code_generation': ['Coder'],
      'code_review': ['Reviewer'],
      'test_generation': ['Tester'],
      'architecture_design': ['Architect'],
      'deployment': ['DevOps']
    };
    
    const roles = roleMap[task.type] || ['Coder'];
    return roles.map(role => this.agents.get(role)).filter(Boolean);
  }
}
```

#### 2.3 Task Manager (任务管理器)

**核心职责**：
1. 任务状态持久化
2. 执行队列管理
3. 检查点创建与回滚
4. 失败重试机制

**状态持久化**：
```typescript
class TaskManager {
  private storage: StorageBackend;
  
  async saveTaskTree(root: TaskNode) {
    const snapshot = {
      version: '1.0',
      timestamp: Date.now(),
      rootTask: root,
      executionLog: this.getExecutionLog()
    };
    
    await this.storage.write('tasks/task-tree.json', JSON.stringify(snapshot, null, 2));
  }
  
  async loadTaskTree(): Promise<TaskNode> {
    const data = await this.storage.read('tasks/task-tree.json');
    const snapshot = JSON.parse(data);
    
    // 验证版本兼容性
    if (snapshot.version !== '1.0') {
      throw new Error('任务快照版本不兼容');
    }
    
    return snapshot.rootTask;
  }
  
  async createCheckpoint(task: TaskNode): Promise<Checkpoint> {
    const checkpoint = {
      id: generateId(),
      taskId: task.id,
      timestamp: Date.now(),
      state: cloneDeep(task),
      files: await this.captureFileStates()
    };
    
    await this.storage.write(
      `checkpoints/cp-${checkpoint.timestamp}.json`,
      JSON.stringify(checkpoint)
    );
    
    return checkpoint;
  }
}
```

### 3. Agent Layer (Agent 层)

**职责**：执行具体任务的智能体

#### 3.1 Agent 基类设计

```typescript
abstract class Agent {
  protected role: AgentRole;
  protected tools: Tool[];
  protected llm: LLMClient;
  protected memory: AgentMemory;
  
  constructor(config: AgentConfig) {
    this.role = config.role;
    this.tools = this.initializeTools(config.allowedTools);
    this.llm = config.llmClient;
    this.memory = new AgentMemory(config.role);
  }
  
  abstract execute(task: TaskNode): Promise<TaskResult>;
  
  protected async think(context: AgentContext): Promise<Action> {
    const prompt = this.buildPrompt(context);
    const response = await this.llm.chat(prompt);
    return this.parseAction(response);
  }
  
  protected async act(action: Action): Promise<ActionResult> {
    const tool = this.tools.find(t => t.name === action.tool);
    if (!tool) {
      throw new Error(`工具 ${action.tool} 未授权或不存在`);
    }
    
    const result = await tool.execute(action.params);
    return result;
  }
}
```

#### 3.2 具体 Agent 实现

**Coder Agent**：
```typescript
class CoderAgent extends Agent {
  role = AgentRole.Coder;
  
  async execute(task: TaskNode): Promise<TaskResult> {
    // 1. 理解任务
    const understanding = await this.understandTask(task);
    
    // 2. 生成代码
    const code = await this.generateCode(understanding);
    
    // 3. 写入文件
    await this.writeFile(task.metadata.targetFile, code);
    
    // 4. 运行测试
    const testResult = await this.runTests();
    
    return {
      status: testResult.passed ? 'success' : 'failed',
      output: code,
      testResult: testResult
    };
  }
  
  private async generateCode(understanding: TaskUnderstanding): Promise<string> {
    const context = {
      taskDescription: understanding.description,
      existingCode: await this.readRelatedFiles(),
      conventions: await this.memory.getCodeConventions(),
      dependencies: await this.analyzeDependencies()
    };
    
    const prompt = this.buildCodeGenerationPrompt(context);
    return await this.llm.generateCode(prompt);
  }
}
```

**Reviewer Agent**：
```typescript
class ReviewerAgent extends Agent {
  role = AgentRole.Reviewer;
  
  async execute(task: TaskNode): Promise<TaskResult> {
    const changes = task.metadata.changes;
    
    // 1. 静态分析
    const lintResult = await this.runLinter(changes);
    
    // 2. 代码质量检查
    const qualityCheck = await this.checkCodeQuality(changes);
    
    // 3. 安全审计
    const securityCheck = await this.securityAudit(changes);
    
    // 4. 生成审查报告
    const report = this.generateReport({
      lint: lintResult,
      quality: qualityCheck,
      security: securityCheck
    });
    
    return {
      status: report.hasIssues ? 'needs_revision' : 'approved',
      output: report
    };
  }
}
```

### 4. Tool Layer (工具层)

**职责**：提供底层操作能力

#### 4.1 MCP 协议适配

**MCP (Model Context Protocol) 标准**：
```typescript
interface MCPTool {
  name: string;
  description: string;
  inputSchema: JSONSchema;  // 输入参数的 JSON Schema
  handler: (params: any) => Promise<MCPResponse>;
}

interface MCPResponse {
  content: MCPContent[];
  isError?: boolean;
}

type MCPContent = 
  | { type: 'text'; text: string }
  | { type: 'image'; data: string; mimeType: string }
  | { type: 'resource'; resource: MCPResource };
```

**工具注册示例**：
```typescript
class FileReadTool implements MCPTool {
  name = 'file_read';
  description = '读取文件内容';
  
  inputSchema = {
    type: 'object',
    properties: {
      path: { type: 'string', description: '文件路径' },
      encoding: { type: 'string', default: 'utf-8' }
    },
    required: ['path']
  };
  
  async handler(params: { path: string; encoding?: string }): Promise<MCPResponse> {
    try {
      const content = await fs.readFile(params.path, params.encoding || 'utf-8');
      return {
        content: [{ type: 'text', text: content }]
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `错误: ${error.message}` }],
        isError: true
      };
    }
  }
}
```

#### 4.2 工具分类

| 工具类别 | 工具名称 | 功能描述 | 权限级别 |
|---------|---------|---------|---------|
| **文件操作** | `file_read` | 读取文件内容 | 低 |
| | `file_write` | 写入文件内容 | 中 |
| | `file_delete` | 删除文件 | 高 |
| | `file_search` | 搜索文件 | 低 |
| **代码搜索** | `grep_search` | 正则搜索内容 | 低 |
| | `ast_parse` | 解析 AST | 低 |
| | `symbol_search` | 搜索符号定义 | 低 |
| **终端执行** | `terminal_exec` | 执行命令 | 高 |
| | `terminal_cancel` | 取消命令 | 中 |
| **Git 操作** | `git_status` | 查看状态 | 低 |
| | `git_commit` | 提交代码 | 高 |
| | `git_diff` | 查看差异 | 低 |
| **代码分析** | `lint_check` | 代码检查 | 低 |
| | `format_code` | 格式化代码 | 中 |
| **外部集成** | `web_search` | 网络搜索 | 中 |
| | `api_call` | 调用外部 API | 中 |

### 5. Context & Memory Layer (上下文与记忆层)

**职责**：管理上下文和记忆

#### 5.1 项目上下文

```typescript
class ProjectContextManager {
  private cache: ContextCache;
  
  async collectContext(projectRoot: string): Promise<ProjectContext> {
    const context: ProjectContext = {
      structure: await this.analyzeStructure(projectRoot),
      techStack: await this.detectTechStack(projectRoot),
      dependencies: await this.analyzeDependencies(projectRoot),
      gitHistory: await this.getGitHistory(projectRoot),
      codeSymbols: await this.indexSymbols(projectRoot),
      errors: await this.collectErrors(projectRoot),
      conventions: await this.inferConventions(projectRoot)
    };
    
    this.cache.set(projectRoot, context);
    return context;
  }
  
  private async detectTechStack(root: string): Promise<TechInfo[]> {
    const detectors = [
      new PackageJsonDetector(),   // Node.js
      new PyProjectDetector(),     // Python
      new GoModDetector(),         // Go
      new CargoDetector(),         // Rust
      new PomXmlDetector()         // Java
    ];
    
    const results: TechInfo[] = [];
    for (const detector of detectors) {
      const info = await detector.detect(root);
      if (info) results.push(info);
    }
    
    return results;
  }
}
```

#### 5.2 会话上下文

```typescript
interface SessionContext {
  sessionId: string;
  startTime: number;
  currentTask: TaskNode | null;
  conversationHistory: Message[];
  activeAgents: AgentInstance[];
  resourceUsage: ResourceMetrics;
}

class SessionManager {
  async createSession(): Promise<SessionContext> {
    return {
      sessionId: generateId(),
      startTime: Date.now(),
      currentTask: null,
      conversationHistory: [],
      activeAgents: [],
      resourceUsage: this.initMetrics()
    };
  }
  
  async saveSession(session: SessionContext) {
    const snapshot = {
      ...session,
      endTime: Date.now()
    };
    
    await fs.writeJSON(
      `.codepilot/sessions/session-${session.sessionId}.json`,
      snapshot
    );
  }
}
```

#### 5.3 长期记忆

```typescript
interface Memory {
  id: string;
  type: 'fact' | 'preference' | 'pattern' | 'mistake';
  content: string;
  context: string;
  timestamp: number;
  relevance: number;
}

class LongTermMemory {
  private storage: MemoryStorage;
  private embeddingService: EmbeddingService;
  
  async remember(content: string, context: string): Promise<void> {
    const embedding = await this.embeddingService.embed(content);
    
    const memory: Memory = {
      id: generateId(),
      type: this.classifyMemory(content),
      content,
      context,
      timestamp: Date.now(),
      relevance: 1.0
    };
    
    await this.storage.save(memory, embedding);
  }
  
  async recall(query: string, limit: number = 5): Promise<Memory[]> {
    const queryEmbedding = await this.embeddingService.embed(query);
    const results = await this.storage.search(queryEmbedding, limit);
    
    return results.map(r => r.memory);
  }
}
```

### 6. LLM Gateway Layer (LLM 网关层)

**职责**：统一管理 LLM 调用

#### 6.1 多模型适配

```typescript
interface LLMProvider {
  name: string;
  chat(messages: Message[]): Promise<string>;
  generateCode(prompt: string): Promise<string>;
  analyze(content: string): Promise<AnalysisResult>;
}

class AnthropicProvider implements LLMProvider {
  name = 'anthropic';
  
  async chat(messages: Message[]): Promise<string> {
    const response = await anthropic.messages.create({
      model: 'claude-3-opus-20240229',
      messages: messages,
      max_tokens: 4096
    });
    
    return response.content[0].text;
  }
}

class OpenAIProvider implements LLMProvider {
  name = 'openai';
  
  async chat(messages: Message[]): Promise<string> {
    const response = await openai.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: messages
    });
    
    return response.choices[0].message.content;
  }
}
```

#### 6.2 统一网关

```typescript
class LLMGateway {
  private providers: Map<string, LLMProvider>;
  private currentProvider: string;
  
  constructor(config: LLMConfig) {
    this.providers = new Map([
      ['anthropic', new AnthropicProvider(config.anthropic)],
      ['openai', new OpenAIProvider(config.openai)],
      ['gemini', new GeminiProvider(config.gemini)]
    ]);
    
    this.currentProvider = config.defaultProvider;
  }
  
  async chat(messages: Message[]): Promise<string> {
    const provider = this.providers.get(this.currentProvider);
    return await provider.chat(messages);
  }
  
  switchProvider(name: string) {
    if (!this.providers.has(name)) {
      throw new Error(`不支持的 Provider: ${name}`);
    }
    this.currentProvider = name;
  }
}
```

## 数据流与交互

### 典型执行流程

```mermaid
sequenceDiagram
    participant User
    participant CLI
    participant PlanEngine
    participant AgentRouter
    participant Agent
    participant Tool
    participant LLM
    
    User->>CLI: 提交需求
    CLI->>PlanEngine: 生成任务计划
    PlanEngine->>LLM: 分析需求
    LLM-->>PlanEngine: 任务分解结果
    PlanEngine-->>CLI: 任务树
    
    CLI->>AgentRouter: 路由任务
    AgentRouter->>Agent: 分配任务
    
    loop 执行任务
        Agent->>LLM: 思考下一步动作
        LLM-->>Agent: 决策结果
        Agent->>Tool: 执行工具
        Tool-->>Agent: 执行结果
    end
    
    Agent-->>AgentRouter: 任务完成
    AgentRouter-->>CLI: 汇总结果
    CLI-->>User: 显示输出
```

## 性能优化策略

### 1. 并行化

- **工具并行调用**：无依赖的工具同时执行
- **Agent 并行工作**：不同 Agent 同时处理独立任务
- **上下文预加载**：后台线程预先加载可能需要的上下文

### 2. 缓存机制

```typescript
class ContextCache {
  private cache: LRUCache<string, CachedContext>;
  
  async get(key: string, loader: () => Promise<Context>): Promise<Context> {
    const cached = this.cache.get(key);
    
    if (cached && !this.isStale(cached)) {
      return cached.context;
    }
    
    const context = await loader();
    this.cache.set(key, { context, timestamp: Date.now() });
    
    return context;
  }
  
  private isStale(cached: CachedContext): boolean {
    const maxAge = 5 * 60 * 1000; // 5 分钟
    return Date.now() - cached.timestamp > maxAge;
  }
}
```

### 3. Token 优化

- **相关性过滤**：只保留相关上下文
- **摘要压缩**：大文件生成摘要
- **分层索引**：先加载索引，按需加载详细内容

## 容错与恢复

### 1. 检查点机制

```typescript
class CheckpointManager {
  async createCheckpoint(state: ExecutionState): Promise<Checkpoint> {
    return {
      id: generateId(),
      timestamp: Date.now(),
      taskState: cloneDeep(state.currentTask),
      fileSnapshots: await this.captureFiles(state.changedFiles),
      agentStates: state.agentStates
    };
  }
  
  async restore(checkpointId: string): Promise<ExecutionState> {
    const checkpoint = await this.load(checkpointId);
    
    // 恢复任务状态
    const taskState = checkpoint.taskState;
    
    // 恢复文件
    await this.restoreFiles(checkpoint.fileSnapshots);
    
    // 恢复 Agent 状态
    const agentStates = checkpoint.agentStates;
    
    return { currentTask: taskState, agentStates };
  }
}
```

### 2. 失败重试

```typescript
class RetryPolicy {
  maxAttempts = 3;
  backoffStrategy = 'exponential';
  baseDelay = 1000; // 毫秒
  
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    let lastError: Error;
    
    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;
        
        if (attempt < this.maxAttempts) {
          const delay = this.calculateDelay(attempt);
          await sleep(delay);
        }
      }
    }
    
    throw lastError;
  }
  
  private calculateDelay(attempt: number): number {
    return this.baseDelay * Math.pow(2, attempt - 1);
  }
}
```

## 扩展性设计

### 1. 插件系统

```typescript
interface Plugin {
  name: string;
  version: string;
  hooks: {
    'task:before'?: (task: TaskNode) => void;
    'task:after'?: (task: TaskNode, result: TaskResult) => void;
    'agent:init'?: (agent: Agent) => void;
  };
  tools?: MCPTool[];
  agents?: AgentDefinition[];
}

class PluginManager {
  private plugins: Map<string, Plugin>;
  
  async load(pluginPath: string): Promise<void> {
    const plugin = await import(pluginPath);
    this.validate(plugin);
    
    // 注册工具
    if (plugin.tools) {
      plugin.tools.forEach(tool => this.toolRegistry.register(tool));
    }
    
    // 注册 Agent
    if (plugin.agents) {
      plugin.agents.forEach(agent => this.agentFactory.register(agent));
    }
    
    this.plugins.set(plugin.name, plugin);
  }
}
```

### 2. 自定义 Agent

```typescript
// 用户可定义自己的 Agent
const customAgent: AgentDefinition = {
  role: 'DataScientist',
  capabilities: ['data_analysis', 'visualization', 'ml'],
  tools: ['python_exec', 'jupyter', 'matplotlib'],
  systemPrompt: `你是一个数据科学专家，擅长数据分析、可视化和机器学习。`,
  
  async execute(task: TaskNode, context: AgentContext): Promise<TaskResult> {
    // 自定义实现逻辑
  }
};
```

## 安全架构

### 1. 权限分级

```typescript
enum PermissionLevel {
  Low = 'low',       // 只读操作
  Medium = 'medium', // 写入操作
  High = 'high'      // 删除、执行等高风险操作
}

class PermissionManager {
  async checkPermission(
    agent: AgentRole,
    tool: string,
    level: PermissionLevel
  ): Promise<boolean> {
    const policy = this.getPolicy(agent);
    
    if (!policy.allowedTools.includes(tool)) {
      return false;
    }
    
    if (policy.maxPermissionLevel < level) {
      return false;
    }
    
    // 高风险操作需要用户确认
    if (level === PermissionLevel.High && policy.requireApproval) {
      return await this.requestUserApproval(tool);
    }
    
    return true;
  }
}
```

### 2. 沙箱隔离

```typescript
class SandboxExecutor {
  async execute(command: string): Promise<ExecutionResult> {
    // 使用 Docker 容器隔离执行
    const container = await docker.createContainer({
      Image: 'codepilot-sandbox:latest',
      Cmd: ['bash', '-c', command],
      HostConfig: {
        Memory: 512 * 1024 * 1024,  // 限制内存
        CpuQuota: 50000,             // 限制 CPU
        NetworkMode: 'none'          // 禁用网络
      }
    });
    
    await container.start();
    const result = await container.wait();
    
    return {
      exitCode: result.StatusCode,
      output: await container.logs()
    };
  }
}
```

## 部署架构

### 单机部署

```
┌─────────────────────────────────────┐
│        CodePilot-X CLI              │
│  ┌──────────┐  ┌──────────┐        │
│  │ Core     │  │ Storage  │        │
│  │ Engine   │  │ (SQLite) │        │
│  └──────────┘  └──────────┘        │
└─────────────────────────────────────┘
         ↓ API Calls
┌─────────────────────────────────────┐
│       LLM Provider (Cloud)          │
│  Claude / GPT-4 / Gemini            │
└─────────────────────────────────────┘
```

### 团队部署（未来）

```
┌──────────────┐  ┌──────────────┐
│  Client CLI  │  │  Client CLI  │
└──────┬───────┘  └──────┬───────┘
       │                 │
       └────────┬────────┘
                ↓
      ┌─────────────────┐
      │  API Gateway    │
      └────────┬────────┘
               ↓
      ┌─────────────────┐
      │  Orchestration  │
      │  Service        │
      └────────┬────────┘
               ↓
      ┌─────────────────┐
      │  Agent Pool     │
      │  (分布式Agent)   │
      └─────────────────┘
```
