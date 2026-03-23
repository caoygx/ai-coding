# 多 Agent 协作系统设计文档

## 概述

多 Agent 协作系统是 CodePilot-X 的核心差异化特性，通过多个专业 Agent 的协同工作，实现复杂编程任务的高效完成。系统支持并行执行、结果合并、冲突处理等高级协作机制。

## Agent 角色定义

### 1. Architect Agent (架构师)

**职责**：
- 技术选型和架构设计
- 模块划分和接口定义
- 技术方案评估
- 架构决策文档编写

**核心能力**：
```typescript
class ArchitectAgent extends Agent {
  role = AgentRole.Architect;
  
  capabilities = [
    'system_design',           // 系统设计
    'tech_selection',          // 技术选型
    'interface_definition',    // 接口定义
    'architecture_review',     // 架构审查
    'documentation'            // 文档编写
  ];
  
  authorizedTools = [
    'file_read',               // 读取文件
    'file_write',              // 写入文档
    'grep_search',             // 搜索代码
    'ast_parse',               // 解析 AST
    'web_search'               // 技术调研
  ];
  
  async execute(task: TaskNode): Promise<TaskResult> {
    const context = await this.gatherContext(task);
    
    // 1. 分析需求
    const requirements = await this.analyzeRequirements(task.description);
    
    // 2. 设计架构
    const architecture = await this.designArchitecture(requirements, context);
    
    // 3. 编写设计文档
    const doc = await this.generateDesignDoc(architecture);
    
    // 4. 创建接口定义
    const interfaces = await this.defineInterfaces(architecture);
    
    return {
      status: 'success',
      output: {
        architecture,
        designDoc: doc,
        interfaces
      },
      artifacts: [
        { type: 'document', path: 'docs/architecture.md', content: doc },
        { type: 'interface', path: 'src/types/index.ts', content: interfaces }
      ]
    };
  }
  
  private async designArchitecture(
    requirements: Requirements,
    context: ProjectContext
  ): Promise<Architecture> {
    const prompt = this.buildArchitecturePrompt(requirements, context);
    
    const design = await this.llm.generateStructuredOutput(prompt, {
      components: [{
        name: 'string',
        responsibility: 'string',
        interfaces: ['string'],
        dependencies: ['string']
      }],
      dataFlow: ['string'],
      decisions: [{
        issue: 'string',
        options: ['string'],
        selected: 'string',
        rationale: 'string'
      }]
    });
    
    return design;
  }
}
```

**工作示例**：
```
任务：设计用户认证模块
输出：
- 架构图：认证流程、组件关系
- 接口定义：UserAuth、TokenManager、SessionStore
- 技术决策：选择 JWT + Redis 方案
- 设计文档：完整的 ADR (Architecture Decision Record)
```

### 2. Coder Agent (程序员)

**职责**：
- 代码实现
- 代码重构
- Bug 修复
- 代码优化

**核心能力**：
```typescript
class CoderAgent extends Agent {
  role = AgentRole.Coder;
  
  capabilities = [
    'code_generation',         // 代码生成
    'code_refactoring',        // 代码重构
    'bug_fixing',              // Bug 修复
    'code_optimization',       // 代码优化
    'debugging'                // 调试
  ];
  
  authorizedTools = [
    'file_read',
    'file_write',
    'file_delete',
    'grep_search',
    'ast_parse',
    'terminal_exec',           // 执行测试/构建
    'git_diff',
    'lint_check'
  ];
  
  async execute(task: TaskNode): Promise<TaskResult> {
    // 1. 理解需求
    const understanding = await this.understandTask(task);
    
    // 2. 分析现有代码
    const existingCode = await this.analyzeExistingCode(task.metadata.affectedFiles);
    
    // 3. 生成代码
    const code = await this.generateCode(understanding, existingCode);
    
    // 4. 写入文件
    const writtenFiles = await this.writeCode(code);
    
    // 5. 运行测试
    const testResult = await this.runTests(writtenFiles);
    
    // 6. 修复测试失败
    if (!testResult.passed) {
      await this.fixTestFailures(testResult.failures);
    }
    
    return {
      status: testResult.passed ? 'success' : 'partial',
      output: {
        code,
        testResult
      },
      artifacts: writtenFiles.map(f => ({
        type: 'code',
        path: f.path,
        content: f.content
      }))
    };
  }
  
  private async generateCode(
    understanding: TaskUnderstanding,
    existingCode: ExistingCodeAnalysis
  ): Promise<GeneratedCode> {
    const prompt = this.buildCodePrompt({
      task: understanding,
      context: existingCode,
      conventions: await this.memory.getCodeConventions(),
      similarPatterns: await this.findSimilarPatterns(understanding)
    });
    
    return await this.llm.generateCode(prompt);
  }
}
```

**工作示例**：
```
任务：实现用户登录接口
输出：
- src/api/auth/login.ts: 登录接口实现
- src/middleware/auth.ts: 认证中间件
- src/tests/auth.test.ts: 单元测试
- 所有测试通过
```

### 3. Reviewer Agent (审查员)

**职责**：
- 代码质量审查
- 安全漏洞检测
- 最佳实践建议
- 性能问题识别

**核心能力**：
```typescript
class ReviewerAgent extends Agent {
  role = AgentRole.Reviewer;
  
  capabilities = [
    'code_review',             // 代码审查
    'security_audit',          // 安全审计
    'performance_analysis',    // 性能分析
    'best_practices',          // 最佳实践
    'compliance_check'         // 合规检查
  ];
  
  authorizedTools = [
    'file_read',
    'grep_search',
    'ast_parse',
    'lint_check',
    'git_diff'
  ];
  
  // 注意：Reviewer 没有 file_write 权限，只读不写
  
  async execute(task: TaskNode): Promise<TaskResult> {
    const changes = task.metadata.changes;
    
    // 1. 静态分析
    const lintResult = await this.runLinter(changes);
    
    // 2. 代码质量检查
    const qualityCheck = await this.checkCodeQuality(changes);
    
    // 3. 安全审计
    const securityCheck = await this.securityAudit(changes);
    
    // 4. 性能分析
    const performanceCheck = await this.analyzePerformance(changes);
    
    // 5. 最佳实践检查
    const practicesCheck = await this.checkBestPractices(changes);
    
    // 6. 生成综合报告
    const report = this.generateReviewReport({
      lint: lintResult,
      quality: qualityCheck,
      security: securityCheck,
      performance: performanceCheck,
      practices: practicesCheck
    });
    
    return {
      status: report.hasBlockingIssues ? 'needs_revision' : 'approved',
      output: report,
      artifacts: [{
        type: 'review',
        path: '.codepilot/reviews/review-{id}.md',
        content: report
      }]
    };
  }
  
  private async checkCodeQuality(changes: FileChange[]): Promise<QualityCheck> {
    const issues: QualityIssue[] = [];
    
    for (const change of changes) {
      // 圈复杂度检查
      const complexity = await this.analyzeComplexity(change.content);
      if (complexity > 15) {
        issues.push({
          severity: 'warning',
          type: 'complexity',
          message: `函数圈复杂度过高 (${complexity})，建议拆分`,
          location: change.path
        });
      }
      
      // 重复代码检测
      const duplications = await this.detectDuplication(change.content);
      if (duplications.length > 0) {
        issues.push({
          severity: 'warning',
          type: 'duplication',
          message: `发现重复代码块`,
          location: duplications
        });
      }
      
      // 代码覆盖率检查
      const coverage = await this.checkCoverage(change.path);
      if (coverage < 80) {
        issues.push({
          severity: 'info',
          type: 'coverage',
          message: `测试覆盖率 ${coverage}%，建议提升至 80%+`,
          location: change.path
        });
      }
    }
    
    return { issues, score: this.calculateQualityScore(issues) };
  }
}
```

**工作示例**：
```
输入：审查 PR #123
输出：
- 严重问题：2 个安全漏洞
- 警告：5 个代码质量问题
- 建议：3 个性能优化点
- 总体评分：B+
- 是否通过：需要修改后重新提交
```

### 4. Tester Agent (测试员)

**职责**：
- 编写单元测试
- 编写集成测试
- 编写 E2E 测试
- 测试覆盖率分析

**核心能力**：
```typescript
class TesterAgent extends Agent {
  role = AgentRole.Tester;
  
  capabilities = [
    'unit_test_generation',     // 单元测试生成
    'integration_test',         // 集成测试
    'e2e_test',                 // E2E 测试
    'test_coverage',            // 覆盖率分析
    'mock_generation'           // Mock 生成
  ];
  
  authorizedTools = [
    'file_read',
    'file_write',
    'grep_search',
    'ast_parse',
    'terminal_exec'             // 运行测试
  ];
  
  async execute(task: TaskNode): Promise<TaskResult> {
    const targetFiles = task.metadata.targetFiles;
    
    // 1. 分析被测代码
    const codeAnalysis = await this.analyzeCodeUnderTest(targetFiles);
    
    // 2. 生成测试用例
    const testCases = await this.generateTestCases(codeAnalysis);
    
    // 3. 生成测试代码
    const testCode = await this.generateTestCode(testCases, codeAnalysis);
    
    // 4. 编写测试文件
    await this.writeTestFiles(testCode);
    
    // 5. 运行测试
    const testResult = await this.runTests();
    
    // 6. 生成覆盖率报告
    const coverage = await this.generateCoverageReport();
    
    return {
      status: testResult.passed ? 'success' : 'partial',
      output: {
        testCases,
        testResult,
        coverage
      },
      artifacts: testCode.map(t => ({
        type: 'test',
        path: t.path,
        content: t.content
      }))
    };
  }
  
  private async generateTestCases(
    analysis: CodeAnalysis
  ): Promise<TestCase[]> {
    const testCases: TestCase[] = [];
    
    for (const func of analysis.functions) {
      // 正常流程测试
      testCases.push({
        name: `${func.name}_normal`,
        type: 'unit',
        description: `测试 ${func.name} 正常流程`,
        input: this.generateValidInput(func.params),
        expectedOutput: this.inferExpectedOutput(func),
        edge: false
      });
      
      // 边界条件测试
      const edgeCases = await this.generateEdgeCases(func);
      testCases.push(...edgeCases);
      
      // 异常情况测试
      const errorCases = await this.generateErrorCases(func);
      testCases.push(...errorCases);
    }
    
    return testCases;
  }
}
```

**工作示例**：
```
任务：为用户服务编写测试
输出：
- src/tests/user.service.test.ts: 25 个测试用例
- 覆盖率：92%
- 测试结果：全部通过
```

### 5. DevOps Agent (运维工程师)

**职责**：
- CI/CD 配置
- 容器化部署
- 监控配置
- 环境管理

**核心能力**：
```typescript
class DevOpsAgent extends Agent {
  role = AgentRole.DevOps;
  
  capabilities = [
    'ci_cd_setup',              // CI/CD 配置
    'containerization',         // 容器化
    'deployment',               // 部署
    'monitoring',               // 监控
    'infrastructure'            // 基础设施
  ];
  
  authorizedTools = [
    'file_read',
    'file_write',
    'terminal_exec',
    'git_commit',
    'git_push',                 // 推送配置
    'api_call'                  // 调用云服务 API
  ];
  
  async execute(task: TaskNode): Promise<TaskResult> {
    switch (task.type) {
      case 'docker_setup':
        return await this.setupDocker(task);
      
      case 'ci_cd':
        return await this.setupCICD(task);
      
      case 'deployment':
        return await this.deploy(task);
      
      case 'monitoring':
        return await this.setupMonitoring(task);
    }
  }
  
  private async setupDocker(task: TaskNode): Promise<TaskResult> {
    // 1. 分析项目
    const project = await this.analyzeProject();
    
    // 2. 生成 Dockerfile
    const dockerfile = await this.generateDockerfile(project);
    
    // 3. 生成 docker-compose.yml
    const compose = await this.generateDockerCompose(project);
    
    // 4. 编写部署脚本
    const scripts = await this.generateDeployScripts(project);
    
    // 5. 写入文件
    await this.writeFiles([
      { path: 'Dockerfile', content: dockerfile },
      { path: 'docker-compose.yml', content: compose },
      { path: 'scripts/deploy.sh', content: scripts }
    ]);
    
    // 6. 测试构建
    const buildResult = await this.testDockerBuild();
    
    return {
      status: buildResult.success ? 'success' : 'failed',
      output: { dockerfile, compose, buildResult },
      artifacts: [
        { type: 'config', path: 'Dockerfile', content: dockerfile },
        { type: 'config', path: 'docker-compose.yml', content: compose }
      ]
    };
  }
}
```

**工作示例**：
```
任务：配置 CI/CD 流水线
输出：
- .github/workflows/ci.yml: GitHub Actions 配置
- Dockerfile: 生产环境镜像
- scripts/deploy.sh: 部署脚本
- 首次流水线运行成功
```

## Agent 协作模式

### 1. 并行执行模式

**适用场景**：无依赖的独立任务

```typescript
class ParallelExecutionStrategy {
  async execute(tasks: TaskNode[]): Promise<Map<string, TaskResult>> {
    const results = new Map<string, TaskResult>();
    
    // 分组任务到不同 Agent
    const assignments = this.assignToAgents(tasks);
    
    // 并行执行
    const promises = Array.from(assignments.entries()).map(
      async ([agentRole, agentTasks]) => {
        const agent = this.agentPool.acquire(agentRole);
        
        for (const task of agentTasks) {
          const result = await agent.execute(task);
          results.set(task.id, result);
        }
      }
    );
    
    await Promise.all(promises);
    
    return results;
  }
  
  private assignToAgents(tasks: TaskNode[]): Map<AgentRole, TaskNode[]> {
    const assignments = new Map<AgentRole, TaskNode[]>();
    
    for (const task of tasks) {
      const role = task.assignedAgent || this.inferAgent(task);
      
      if (!assignments.has(role)) {
        assignments.set(role, []);
      }
      assignments.get(role)!.push(task);
    }
    
    return assignments;
  }
}
```

**协作流程**：
```
需求：重构用户模块并添加测试
   ↓
并行执行：
├─ Coder Agent: 重构用户服务 (并行)
├─ Architect Agent: 设计新接口 (并行)
└─ DevOps Agent: 更新部署配置 (并行)
   ↓
等待所有完成
   ↓
Tester Agent: 编写测试 (依赖前序任务)
   ↓
Reviewer Agent: 代码审查 (最后执行)
```

### 2. 流水线模式

**适用场景**：有明确依赖链的任务

```typescript
class PipelineExecutionStrategy {
  async execute(pipeline: TaskPipeline): Promise<PipelineResult> {
    const results: PipelineResult = {
      stages: [],
      success: true
    };
    
    for (const stage of pipeline.stages) {
      // 执行当前阶段
      const stageResult = await this.executeStage(stage);
      
      results.stages.push(stageResult);
      
      // 阶段失败时停止流水线
      if (!stageResult.success) {
        results.success = false;
        results.failedStage = stage.name;
        break;
      }
      
      // 传递结果到下一阶段
      this.passResultsToNextStage(stageResult, stage);
    }
    
    return results;
  }
  
  private async executeStage(stage: PipelineStage): Promise<StageResult> {
    const agent = this.agentPool.acquire(stage.agentRole);
    
    // 注入上一阶段的输出作为输入
    const task = this.enrichTaskWithContext(
      stage.task,
      stage.previousResults
    );
    
    return await agent.execute(task);
  }
}
```

**协作流程**：
```
需求：实现新功能
   ↓
阶段 1: Architect Agent
└─ 设计架构，输出设计文档
   ↓
阶段 2: Coder Agent
└─ 实现代码，依赖设计文档
   ↓
阶段 3: Tester Agent
└─ 编写测试，依赖代码实现
   ↓
阶段 4: Reviewer Agent
└─ 代码审查，依赖测试结果
   ↓
阶段 5: DevOps Agent
└─ 部署上线，依赖审查通过
```

### 3. 共识模式

**适用场景**：需要多方确认的关键决策

```typescript
class ConsensusStrategy {
  async execute(
    task: TaskNode,
    voters: AgentRole[]
  ): Promise<ConsensusResult> {
    // 1. 收集各方意见
    const votes = await this.collectVotes(task, voters);
    
    // 2. 分析意见
    const analysis = this.analyzeVotes(votes);
    
    // 3. 达成共识或冲突解决
    if (analysis.agreement) {
      return {
        status: 'consensus',
        decision: analysis.majority,
        votes
      };
    }
    
    // 4. 冲突时启动协商
    return await this.resolveConflict(votes, task);
  }
  
  private async collectVotes(
    task: TaskNode,
    voters: AgentRole[]
  ): Promise<Vote[]> {
    const votes: Vote[] = [];
    
    for (const role of voters) {
      const agent = this.agentPool.acquire(role);
      
      const opinion = await agent.review(task);
      
      votes.push({
        agent: role,
        approved: opinion.approved,
        confidence: opinion.confidence,
        reasoning: opinion.reasoning,
        conditions: opinion.conditions
      });
    }
    
    return votes;
  }
  
  private async resolveConflict(
    votes: Vote[],
    task: TaskNode
  ): Promise<ConsensusResult> {
    // 启动协商流程
    const negotiation = new AgentNegotiation(votes, task);
    
    // Agent 之间互相说服
    const resolution = await negotiation.resolve();
    
    if (resolution.agreed) {
      return {
        status: 'negotiated',
        decision: resolution.decision,
        votes,
        negotiationLog: resolution.log
      };
    }
    
    // 无法达成共识，请求用户决策
    return {
      status: 'user_decision_required',
      votes,
      conflictDescription: this.describeConflict(votes)
    };
  }
}
```

**协作流程**：
```
需求：选择数据库方案
   ↓
投票阶段：
├─ Architect Agent: 投票 PostgreSQL (理由: 数据一致性)
├─ DevOps Agent: 投票 MySQL (理由: 运维成本)
└─ Coder Agent: 投票 MongoDB (理由: 开发效率)
   ↓
结果：无共识 (1:1:1)
   ↓
协商阶段：
├─ Architect: MongoDB 不满足事务需求
├─ DevOps: PostgreSQL 运维成本可接受
└─ Coder: 同意改用 PostgreSQL
   ↓
达成共识：PostgreSQL
```

### 4. 分层模式

**适用场景**：复杂任务的层次化处理

```typescript
class HierarchicalStrategy {
  async execute(rootTask: TaskNode): Promise<TaskResult> {
    return await this.executeRecursive(rootTask);
  }
  
  private async executeRecursive(task: TaskNode): Promise<TaskResult> {
    // 叶子节点：直接执行
    if (task.subtasks.length === 0) {
      const agent = this.agentPool.acquire(task.assignedAgent);
      return await agent.execute(task);
    }
    
    // 中间节点：递归执行子任务
    const subtaskResults = new Map<string, TaskResult>();
    
    // 按依赖顺序执行子任务
    const sortedSubtasks = this.topologicalSort(task.subtasks);
    
    for (const subtask of sortedSubtasks) {
      // 注入父任务上下文和兄弟任务结果
      this.injectContext(subtask, subtaskResults);
      
      // 执行子任务
      const result = await this.executeRecursive(subtask);
      subtaskResults.set(subtask.id, result);
      
      // 子任务失败处理
      if (result.status === 'failed') {
        return this.handleSubtaskFailure(task, subtask, result);
      }
    }
    
    // 合并子任务结果
    return this.mergeResults(task, subtaskResults);
  }
}
```

**协作流程**：
```
需求：重构用户模块
   ↓
根任务 (Architect Agent)
└─ 设计重构方案
   ↓
子任务组 1 (并行):
├─ Coder Agent: 重构认证模块
└─ Coder Agent: 重构权限模块
   ↓
子任务组 2 (并行):
├─ Tester Agent: 测试认证模块
└─ Tester Agent: 测试权限模块
   ↓
子任务组 3:
└─ Reviewer Agent: 整体审查
   ↓
最终合并
```

## Agent 通信协议

### 1. 消息类型定义

```typescript
interface AgentMessage {
  id: string;
  timestamp: number;
  from: AgentRole;
  to: AgentRole | 'broadcast';
  type: MessageType;
  payload: any;
  correlationId?: string;  // 关联的消息 ID
}

enum MessageType {
  // 任务相关
  TaskAssignment = 'task_assignment',
  TaskResult = 'task_result',
  TaskQuery = 'task_query',
  
  // 协作相关
  HelpRequest = 'help_request',
  KnowledgeShare = 'knowledge_share',
  ConflictNotification = 'conflict_notification',
  
  // 状态相关
  StatusUpdate = 'status_update',
  ProgressReport = 'progress_report',
  
  // 决策相关
  VoteRequest = 'vote_request',
  VoteResponse = 'vote_response',
  NegotiationMessage = 'negotiation_message'
}

// 示例：任务分配消息
interface TaskAssignmentMessage extends AgentMessage {
  type: MessageType.TaskAssignment;
  payload: {
    task: TaskNode;
    context: ExecutionContext;
    deadline?: number;
  };
}

// 示例：知识共享消息
interface KnowledgeShareMessage extends AgentMessage {
  type: MessageType.KnowledgeShare;
  payload: {
    knowledge: Knowledge;
    relevance: string[];
    confidence: number;
  };
}
```

### 2. 消息总线

```typescript
class AgentMessageBus {
  private subscribers: Map<string, Set<MessageHandler>>;
  private messageQueue: PriorityQueue<AgentMessage>;
  
  // 订阅消息
  subscribe(
    agentRole: AgentRole,
    messageTypes: MessageType[],
    handler: MessageHandler
  ): void {
    for (const type of messageTypes) {
      const key = `${agentRole}:${type}`;
      
      if (!this.subscribers.has(key)) {
        this.subscribers.set(key, new Set());
      }
      
      this.subscribers.get(key)!.add(handler);
    }
  }
  
  // 发布消息
  async publish(message: AgentMessage): Promise<void> {
    if (message.to === 'broadcast') {
      // 广播给所有 Agent
      await this.broadcast(message);
    } else {
      // 点对点发送
      await this.sendToAgent(message);
    }
  }
  
  private async sendToAgent(message: AgentMessage): Promise<void> {
    const key = `${message.to}:${message.type}`;
    const handlers = this.subscribers.get(key);
    
    if (handlers) {
      for (const handler of handlers) {
        await handler(message);
      }
    }
  }
  
  private async broadcast(message: AgentMessage): Promise<void> {
    const promises: Promise<void>[] = [];
    
    for (const [key, handlers] of this.subscribers) {
      if (key.endsWith(`:${message.type}`)) {
        for (const handler of handlers) {
          promises.push(handler(message));
        }
      }
    }
    
    await Promise.all(promises);
  }
}
```

### 3. 知识共享机制

```typescript
class KnowledgeSharingSystem {
  private knowledgeBase: KnowledgeBase;
  private messageBus: AgentMessageBus;
  
  // Agent 分享知识
  async shareKnowledge(
    agentRole: AgentRole,
    knowledge: Knowledge
  ): Promise<void> {
    // 存储到知识库
    await this.knowledgeBase.store(knowledge);
    
    // 通知相关 Agent
    const relevantAgents = await this.findRelevantAgents(knowledge);
    
    await this.messageBus.publish({
      id: generateId(),
      timestamp: Date.now(),
      from: agentRole,
      to: 'broadcast',
      type: MessageType.KnowledgeShare,
      payload: {
        knowledge,
        relevance: relevantAgents
      }
    });
  }
  
  // Agent 查询知识
  async queryKnowledge(
    query: KnowledgeQuery
  ): Promise<Knowledge[]> {
    return await this.knowledgeBase.search(query);
  }
  
  private async findRelevantAgents(
    knowledge: Knowledge
  ): Promise<AgentRole[]> {
    const relevance: Map<AgentRole, number> = new Map();
    
    // 基于知识类型和标签匹配
    for (const role of Object.values(AgentRole)) {
      const score = this.calculateRelevance(knowledge, role);
      if (score > 0.5) {
        relevance.set(role, score);
      }
    }
    
    return Array.from(relevance.keys());
  }
}

interface Knowledge {
  id: string;
  type: 'pattern' | 'antipattern' | 'decision' | 'lesson' | 'dependency';
  content: string;
  context: KnowledgeContext;
  tags: string[];
  source: AgentRole;
  timestamp: number;
  embeddings?: number[];
}
```

## Agent 池管理

### 1. Agent 生命周期

```typescript
class AgentPool {
  private agents: Map<AgentRole, AgentInstance[]>;
  private availableAgents: Map<AgentRole, AgentInstance[]>;
  private maxAgentsPerRole: Map<AgentRole, number>;
  
  async initialize(config: AgentPoolConfig): Promise<void> {
    // 初始化每种 Agent 的实例池
    for (const role of Object.values(AgentRole)) {
      const count = config.initialPoolSize[role] || 1;
      const instances: AgentInstance[] = [];
      
      for (let i = 0; i < count; i++) {
        instances.push(await this.createAgent(role));
      }
      
      this.agents.set(role, instances);
      this.availableAgents.set(role, [...instances]);
      this.maxAgentsPerRole.set(role, config.maxPoolSize[role] || 5);
    }
  }
  
  acquire(role: AgentRole): AgentInstance {
    const available = this.availableAgents.get(role);
    
    if (available && available.length > 0) {
      const agent = available.pop()!;
      agent.status = AgentStatus.Busy;
      return agent;
    }
    
    // 池中没有可用 Agent，创建新实例
    if (this.canCreateNew(role)) {
      const newAgent = await this.createAgent(role);
      this.agents.get(role)!.push(newAgent);
      newAgent.status = AgentStatus.Busy;
      return newAgent;
    }
    
    // 达到上限，等待
    return this.waitForAvailable(role);
  }
  
  release(agent: AgentInstance): void {
    agent.status = AgentStatus.Idle;
    const available = this.availableAgents.get(agent.role);
    available!.push(agent);
  }
  
  private async createAgent(role: AgentRole): Promise<AgentInstance> {
    const AgentClass = this.getAgentClass(role);
    const agent = new AgentClass(this.config);
    
    await agent.initialize();
    
    return {
      id: generateId(),
      role,
      agent,
      status: AgentStatus.Idle,
      createdAt: Date.now(),
      taskCount: 0
    };
  }
}
```

### 2. 负载均衡

```typescript
class AgentLoadBalancer {
  // 选择负载最低的 Agent
  selectLeastLoaded(role: AgentRole): AgentInstance {
    const instances = this.pool.getInstances(role);
    
    // 按任务数排序
    instances.sort((a, b) => a.taskCount - b.taskCount);
    
    return instances[0];
  }
  
  // 基于能力匹配
  selectByCapability(
    role: AgentRole,
    requiredCapabilities: string[]
  ): AgentInstance {
    const instances = this.pool.getInstances(role);
    
    // 计算每个 Agent 的能力匹配度
    const scores = instances.map(instance => ({
      instance,
      score: this.calculateCapabilityScore(instance, requiredCapabilities)
    }));
    
    // 选择匹配度最高的
    scores.sort((a, b) => b.score - a.score);
    
    return scores[0].instance;
  }
  
  // 基于历史表现
  selectByPerformance(role: AgentRole): AgentInstance {
    const instances = this.pool.getInstances(role);
    
    const scores = instances.map(instance => ({
      instance,
      score: this.calculatePerformanceScore(instance)
    }));
    
    scores.sort((a, b) => b.score - a.score);
    
    return scores[0].instance;
  }
}
```

## 冲突处理

### 1. 冲突检测

```typescript
class ConflictDetector {
  detectConflicts(
    taskResults: Map<string, TaskResult>
  ): Conflict[] {
    const conflicts: Conflict[] = [];
    
    // 文件写入冲突
    const fileWrites = this.extractFileWrites(taskResults);
    const fileConflicts = this.detectFileConflicts(fileWrites);
    conflicts.push(...fileConflicts);
    
    // 接口冲突
    const interfaceChanges = this.extractInterfaceChanges(taskResults);
    const interfaceConflicts = this.detectInterfaceConflicts(interfaceChanges);
    conflicts.push(...interfaceConflicts);
    
    // 依赖冲突
    const dependencyChanges = this.extractDependencyChanges(taskResults);
    const dependencyConflicts = this.detectDependencyConflicts(dependencyChanges);
    conflicts.push(...dependencyConflicts);
    
    return conflicts;
  }
  
  private detectFileConflicts(
    writes: FileWrite[]
  ): Conflict[] {
    const conflicts: Conflict[] = [];
    const fileMap = new Map<string, FileWrite[]>();
    
    // 按文件分组
    for (const write of writes) {
      if (!fileMap.has(write.path)) {
        fileMap.set(write.path, []);
      }
      fileMap.get(write.path)!.push(write);
    }
    
    // 检测冲突
    for (const [path, writes] of fileMap) {
      if (writes.length > 1) {
        conflicts.push({
          type: 'file_conflict',
          severity: 'high',
          path,
          sources: writes.map(w => ({ agent: w.agent, taskId: w.taskId })),
          description: `多个 Agent 修改了同一文件 ${path}`
        });
      }
    }
    
    return conflicts;
  }
}
```

### 2. 冲突解决

```typescript
class ConflictResolver {
  async resolve(conflict: Conflict): Promise<Resolution> {
    switch (conflict.type) {
      case 'file_conflict':
        return await this.resolveFileConflict(conflict);
      
      case 'interface_conflict':
        return await this.resolveInterfaceConflict(conflict);
      
      case 'dependency_conflict':
        return await this.resolveDependencyConflict(conflict);
      
      default:
        return await this.requestUserIntervention(conflict);
    }
  }
  
  private async resolveFileConflict(
    conflict: FileConflict
  ): Promise<Resolution> {
    // 尝试自动合并
    const mergeResult = await this.attemptMerge(conflict);
    
    if (mergeResult.success) {
      return {
        strategy: 'auto_merge',
        result: mergeResult.mergedContent,
        confidence: mergeResult.confidence
      };
    }
    
    // 合并失败，启动 Agent 协商
    const negotiation = await this.initiateNegotiation(conflict);
    
    if (negotiation.agreed) {
      return {
        strategy: 'negotiated',
        result: negotiation.resolution,
        confidence: negotiation.confidence
      };
    }
    
    // 需要用户决策
    return {
      strategy: 'user_decision',
      conflict,
      options: conflict.sources.map(s => ({
        agent: s.agent,
        content: s.content
      }))
    };
  }
  
  private async attemptMerge(
    conflict: FileConflict
  ): Promise<MergeResult> {
    const sources = conflict.sources;
    
    // 基于 Git 风格的三方合并
    const baseContent = await this.getBaseContent(conflict.path);
    
    const merged = await this.mergeAlgorithm.merge(
      baseContent,
      sources[0].content,
      sources[1].content
    );
    
    return {
      success: !merged.hasConflicts,
      mergedContent: merged.content,
      confidence: this.calculateMergeConfidence(merged)
    };
  }
}
```

## 监控与调试

### Agent 性能监控

```typescript
class AgentMonitor {
  private metrics: MetricsCollector;
  
  trackAgent(agent: AgentInstance): void {
    // 任务执行时间
    this.metrics.histogram('agent.task_duration', agent.avgTaskDuration, {
      role: agent.role
    });
    
    // 成功率
    this.metrics.gauge('agent.success_rate', agent.successRate, {
      role: agent.role
    });
    
    // 资源使用
    this.metrics.gauge('agent.memory_usage', agent.memoryUsage, {
      role: agent.role,
      instanceId: agent.id
    });
  }
  
  generateReport(): AgentPerformanceReport {
    const agents = this.pool.getAllInstances();
    
    return {
      timestamp: Date.now(),
      agents: agents.map(a => ({
        role: a.role,
        id: a.id,
        status: a.status,
        taskCount: a.taskCount,
        avgTaskDuration: a.avgTaskDuration,
        successRate: a.successRate
      })),
      overallMetrics: {
        totalTasks: agents.reduce((sum, a) => sum + a.taskCount, 0),
        avgResponseTime: this.calculateAvgResponseTime(agents),
        utilizationRate: this.calculateUtilizationRate(agents)
      }
    };
  }
}
```

## 总结

多 Agent 协作系统的核心价值：

1. **专业分工**：每个 Agent 专注自己的领域，提升任务质量
2. **并行执行**：无依赖任务同时处理，大幅提升效率
3. **智能协作**：通过消息传递和知识共享实现协同工作
4. **冲突处理**：自动检测和解决 Agent 间的冲突
5. **弹性扩展**：动态调整 Agent 数量，应对不同负载

这套机制确保 CodePilot-X 能够高效处理复杂的编程任务，是产品核心竞争力的关键所在。
