# 规划引擎设计文档

## 概述

规划引擎（Plan Engine）是 CodePilot-X 的核心组件之一，负责将用户的自然语言需求转化为结构化的可执行任务树，并管理任务的整个生命周期。

## 核心职责

1. **需求理解**：分析用户输入，提取关键信息和意图
2. **任务分解**：将复杂需求拆解为可执行的子任务
3. **依赖分析**：识别任务间的依赖关系，构建 DAG
4. **优先级调度**：基于依赖关系和重要性排序任务
5. **动态调整**：执行过程中根据结果调整计划
6. **状态管理**：持久化任务状态，支持断点续传

## 核心数据结构

### 任务树 (Task Tree)

```typescript
interface TaskNode {
  // 基础信息
  id: string;                      // 任务唯一标识 (UUID)
  description: string;             // 任务描述
  type: TaskType;                  // 任务类型
  status: TaskStatus;              // 任务状态
  
  // 结构信息
  dependencies: string[];          // 依赖的任务 ID 列表
  subtasks: TaskNode[];            // 子任务列表
  
  // 执行信息
  priority: number;                // 优先级 (1-10, 10 最高)
  estimatedTime: number;           // 预估时间 (秒)
  actualTime?: number;             // 实际耗时 (秒)
  assignedAgent?: AgentRole;       // 分配的 Agent
  
  // 检查点与回滚
  checkpoint?: Checkpoint;         // 检查点数据
  
  // 结果与错误
  result?: TaskResult;             // 执行结果
  error?: TaskError;               // 错误信息
  
  // 元数据
  metadata: TaskMetadata;          // 扩展元数据
  createdAt: number;               // 创建时间戳
  updatedAt: number;               // 更新时间戳
}

enum TaskType {
  Sequential = 'sequential',       // 顺序执行
  Parallel = 'parallel',           // 并行执行
  Conditional = 'conditional',     // 条件执行
  Iterative = 'iterative'          // 迭代执行
}

enum TaskStatus {
  Pending = 'pending',
  Running = 'running',
  Completed = 'completed',
  Failed = 'failed',
  Skipped = 'skipped',
  WaitingForApproval = 'waiting_for_approval',
  Retrying = 'retrying'
}

interface TaskMetadata {
  // 需求来源
  source: 'user' | 'agent' | 'system';
  
  // 相关文件
  affectedFiles?: string[];
  
  // 技术细节
  language?: string;
  framework?: string;
  
  // 用户自定义
  tags?: string[];
  notes?: string;
  
  // 执行上下文
  context?: Record<string, any>;
}

interface TaskResult {
  status: 'success' | 'partial' | 'failed';
  output: any;                     // 执行输出
  artifacts: Artifact[];           // 生成的文件、代码等
  metrics: ExecutionMetrics;       // 执行指标
}

interface TaskError {
  code: string;                    // 错误码
  message: string;                 // 错误信息
  stack?: string;                  // 错误堆栈
  recoverable: boolean;            // 是否可恢复
  suggestedAction?: string;        // 建议的处理方式
}

interface Checkpoint {
  id: string;
  taskId: string;
  timestamp: number;
  
  // 状态快照
  taskState: TaskNode;
  fileSnapshots: FileSnapshot[];
  agentStates: AgentState[];
  
  // 回滚信息
  canRollback: boolean;
  rollbackStrategy: 'full' | 'partial';
}
```

### 依赖图 (Dependency Graph)

```typescript
class DependencyGraph {
  private nodes: Map<string, Set<string>>;  // taskId -> 依赖的 taskIds
  private reverseNodes: Map<string, Set<string>>;  // taskId -> 被谁依赖
  
  addNode(taskId: string, dependencies: string[]): void {
    this.nodes.set(taskId, new Set(dependencies));
    
    // 构建反向索引
    dependencies.forEach(dep => {
      if (!this.reverseNodes.has(dep)) {
        this.reverseNodes.set(dep, new Set());
      }
      this.reverseNodes.get(dep)!.add(taskId);
    });
  }
  
  // 拓扑排序
  topologicalSort(): string[] {
    const visited = new Set<string>();
    const result: string[] = [];
    
    const visit = (nodeId: string) => {
      if (visited.has(nodeId)) return;
      visited.add(nodeId);
      
      const deps = this.nodes.get(nodeId) || new Set();
      deps.forEach(dep => visit(dep));
      
      result.push(nodeId);
    };
    
    this.nodes.forEach((_, nodeId) => visit(nodeId));
    return result;
  }
  
  // 检测循环依赖
  hasCycle(): boolean {
    const visited = new Set<string>();
    const recursionStack = new Set<string>();
    
    const hasCycleDFS = (nodeId: string): boolean => {
      if (recursionStack.has(nodeId)) return true;
      if (visited.has(nodeId)) return false;
      
      visited.add(nodeId);
      recursionStack.add(nodeId);
      
      const deps = this.nodes.get(nodeId) || new Set();
      for (const dep of deps) {
        if (hasCycleDFS(dep)) return true;
      }
      
      recursionStack.delete(nodeId);
      return false;
    };
  
    for (const nodeId of this.nodes.keys()) {
      if (hasCycleDFS(nodeId)) return true;
    }
    
    return false;
  }
  
  // 获取可并行执行的任务
  getParallelizable(): string[][] {
    const levels = new Map<string, number>();
    
    const getLevel = (taskId: string): number => {
      if (levels.has(taskId)) return levels.get(taskId)!;
      
      const deps = this.nodes.get(taskId) || new Set();
      if (deps.size === 0) {
        levels.set(taskId, 0);
        return 0;
      }
      
      const maxDepLevel = Math.max(...Array.from(deps).map(getLevel));
      const level = maxDepLevel + 1;
      levels.set(taskId, level);
      return level;
    };
    
    // 计算所有任务的层级
    this.nodes.forEach((_, taskId) => getLevel(taskId));
    
    // 按层级分组
    const grouped = new Map<number, string[]>();
    levels.forEach((level, taskId) => {
      if (!grouped.has(level)) grouped.set(level, []);
      grouped.get(level)!.push(taskId);
    });
    
    // 返回每层可并行执行的任务
    return Array.from(grouped.values());
  }
}
```

## 核心算法

### 1. 任务分解算法

#### 分解策略

```typescript
class DecompositionStrategy {
  // 根据需求复杂度选择分解粒度
  selectGranularity(requirement: string): Granularity {
    const analysis = this.analyzeRequirement(requirement);
    
    // 简单需求：单文件修改
    if (analysis.complexity < 0.3) {
      return Granularity.File;
    }
    
    // 中等复杂度：功能模块级
    if (analysis.complexity < 0.7) {
      return Granularity.Module;
    }
    
    // 复杂需求：架构级重构
    return Granularity.Architecture;
  }
  
  private analyzeRequirement(requirement: string): RequirementAnalysis {
    const factors = {
      // 影响范围
      affectedFiles: this.estimateAffectedFiles(requirement),
      
      // 技术难度
      technicalComplexity: this.assessTechnicalComplexity(requirement),
      
      // 跨模块依赖
      crossModuleDependencies: this.detectCrossModuleDependencies(requirement),
      
      // 时间估算
      estimatedTime: this.estimateTime(requirement)
    };
    
    // 计算综合复杂度
    const complexity = this.calculateComplexity(factors);
    
    return {
      complexity,
      factors,
      suggestedGranularity: this.selectGranularity(complexity)
    };
  }
}
```

#### LLM 辅助分解

```typescript
class LLMDecomposer {
  async decompose(requirement: string): Promise<TaskNode> {
    // 1. 构建分解提示词
    const prompt = this.buildDecompositionPrompt(requirement);
    
    // 2. 调用 LLM 进行分解
    const response = await this.llm.chat([
      { role: 'system', content: this.getSystemPrompt() },
      { role: 'user', content: prompt }
    ]);
    
    // 3. 解析 LLM 输出
    const taskTree = this.parseTaskTree(response);
    
    // 4. 验证合理性
    await this.validateTaskTree(taskTree);
    
    // 5. 优化任务结构
    return this.optimizeTaskTree(taskTree);
  }
  
  private getSystemPrompt(): string {
    return `你是一个专业的任务分解专家，负责将软件开发需求拆解为可执行的子任务。

分解原则：
1. 每个任务应该是原子性的，有明确的输入和输出
2. 任务粒度适中：既不过于粗略也不过于细碎
3. 清晰标注任务间的依赖关系
4. 为每个任务分配合适的执行者（Agent）
5. 提供合理的时间估算

输出格式：
使用 JSON 格式输出任务树，包含以下字段：
- id: 任务唯一标识
- description: 任务描述
- type: 任务类型 (sequential/parallel/conditional)
- dependencies: 依赖的任务 ID 列表
- assignedAgent: 建议的执行 Agent
- estimatedTime: 预估时间（分钟）
- subtasks: 子任务列表`;
  }
  
  private buildDecompositionPrompt(requirement: string): string {
    const context = {
      requirement,
      projectContext: this.getProjectContext(),
      existingTasks: this.getExistingTasks()
    };
    
    return `需求：${requirement}

项目上下文：
- 技术栈：${context.projectContext.techStack}
- 当前模块：${context.projectContext.currentModule}
- 相关文件：${context.projectContext.relatedFiles.join(', ')}

请将此需求分解为详细的任务树。`;
  }
  
  private parseTaskTree(response: string): TaskNode {
    // 提取 JSON 部分
    const jsonMatch = response.match(/```json\n([\s\S]+?)\n```/);
    if (!jsonMatch) {
      throw new Error('LLM 未返回有效的 JSON 格式');
    }
    
    const taskTreeJson = JSON.parse(jsonMatch[1]);
    
    // 转换为 TaskNode 结构
    return this.convertToTaskNode(taskTreeJson);
  }
}
```

### 2. 依赖分析算法

#### 静态依赖分析

```typescript
class StaticDependencyAnalyzer {
  analyze(root: TaskNode): DependencyAnalysisResult {
    const dag = new DependencyGraph();
    const conflicts: Conflict[] = [];
    
    // 遍历任务树
    traverseTaskTree(root, (task) => {
      // 基于任务描述识别依赖
      const inferredDeps = this.inferDependencies(task, root);
      
      // 基于文件操作识别依赖
      const fileDeps = this.analyzeFileDependencies(task, root);
      
      // 基于语义分析识别依赖
      const semanticDeps = this.analyzeSemanticDependencies(task, root);
      
      // 合并依赖关系
      const allDeps = this.mergeDependencies(inferredDeps, fileDeps, semanticDeps);
      
      // 添加到 DAG
      dag.addNode(task.id, allDeps);
      
      // 检测冲突
      const taskConflicts = this.detectConflicts(task, root);
      conflicts.push(...taskConflicts);
    });
    
    return {
      dag,
      conflicts,
      parallelizable: dag.getParallelizable()
    };
  }
  
  private inferDependencies(task: TaskNode, root: TaskNode): string[] {
    const deps: string[] = [];
    
    // 关键词匹配
    const dependencyKeywords = {
      '基于': (match: string) => this.findTaskByDescription(root, match),
      '依赖': (match: string) => this.findTaskByDescription(root, match),
      '之后': (match: string) => this.findTaskByDescription(root, match),
      '完成后': (match: string) => this.findTaskByDescription(root, match)
    };
    
    for (const [keyword, finder] of Object.entries(dependencyKeywords)) {
      const match = this.extractKeywordArgument(task.description, keyword);
      if (match) {
        const depTask = finder(match);
        if (depTask) deps.push(depTask.id);
      }
    }
    
    return deps;
  }
  
  private analyzeFileDependencies(task: TaskNode, root: TaskNode): string[] {
    const deps: string[] = [];
    const affectedFiles = task.metadata.affectedFiles || [];
    
    traverseTaskTree(root, (otherTask) => {
      if (otherTask.id === task.id) return;
      
      const otherFiles = otherTask.metadata.affectedFiles || [];
      
      // 检查文件操作顺序依赖
      const hasWriteConflict = affectedFiles.some(file => 
        otherFiles.includes(file) && otherTask.type === 'code_generation'
      );
      
      if (hasWriteConflict) {
        deps.push(otherTask.id);
      }
    });
    
    return deps;
  }
}
```

#### 动态依赖调整

```typescript
class DynamicDependencyAdjuster {
  adjust(
    task: TaskNode,
    executionResult: TaskResult,
    remainingTasks: TaskNode[]
  ): DependencyAdjustment {
    // 根据执行结果调整依赖
    if (executionResult.status === 'partial') {
      // 部分完成，需要新增任务
      const additionalTasks = this.generateAdditionalTasks(task, executionResult);
      
      return {
        type: 'add',
        tasks: additionalTasks,
        newDependencies: this.calculateNewDependencies(additionalTasks, remainingTasks)
      };
    }
    
    if (executionResult.status === 'failed') {
      // 失败，需要重新规划
      const alternativeTasks = this.generateAlternatives(task, executionResult);
      
      return {
        type: 'replace',
        replaceTaskId: task.id,
        tasks: alternativeTasks
      };
    }
    
    // 检测新发现的依赖
    const discoveredDeps = this.discoverNewDependencies(executionResult, remainingTasks);
    
    if (discoveredDeps.length > 0) {
      return {
        type: 'update',
        taskId: task.id,
        newDependencies: discoveredDeps
      };
    }
    
    return { type: 'none' };
  }
}
```

### 3. 优先级调度算法

```typescript
class PriorityScheduler {
  schedule(tasks: TaskNode[]): TaskNode[] {
    // 计算每个任务的优先级分数
    const scores = new Map<string, number>();
    
    tasks.forEach(task => {
      scores.set(task.id, this.calculatePriorityScore(task));
    });
    
    // 按分数排序
    return tasks.sort((a, b) => {
      const scoreA = scores.get(a.id)!;
      const scoreB = scores.get(b.id)!;
      return scoreB - scoreA;  // 降序
    });
  }
  
  private calculatePriorityScore(task: TaskNode): number {
    const factors = {
      // 用户指定的优先级 (权重: 40%)
      userPriority: task.priority * 10,
      
      // 阻塞程度：被多少任务依赖 (权重: 30%)
      blockingScore: this.calculateBlockingScore(task) * 3,
      
      // 时间价值：越早完成越好 (权重: 20%)
      timeValue: (10 - task.estimatedTime / 60) * 2,
      
      // 风险等级：高风险任务优先处理 (权重: 10%)
      riskScore: this.assessRisk(task)
    };
    
    return (
      factors.userPriority * 0.4 +
      factors.blockingScore * 0.3 +
      factors.timeValue * 0.2 +
      factors.riskScore * 0.1
    );
  }
  
  private calculateBlockingScore(task: TaskNode): number {
    // 计算有多少任务直接或间接依赖此任务
    let count = 0;
    
    const traverse = (nodeId: string) => {
      const dependents = this.dependencyGraph.getDependents(nodeId);
      count += dependents.length;
      dependents.forEach(traverse);
    };
    
    traverse(task.id);
    return Math.min(count, 10);  // 上限 10
  }
}
```

### 4. 状态管理算法

#### 状态转换

```typescript
class TaskStateMachine {
  private transitions: Map<TaskStatus, Set<TaskStatus>> = new Map([
    [TaskStatus.Pending, new Set([
      TaskStatus.Running,
      TaskStatus.Skipped
    ])],
    [TaskStatus.Running, new Set([
      TaskStatus.Completed,
      TaskStatus.Failed,
      TaskStatus.WaitingForApproval,
      TaskStatus.Retrying
    ])],
    [TaskStatus.Failed, new Set([
      TaskStatus.Retrying,
      TaskStatus.Pending  // 重新规划
    ])],
    [TaskStatus.Retrying, new Set([
      TaskStatus.Running,
      TaskStatus.Failed
    ])],
    [TaskStatus.WaitingForApproval, new Set([
      TaskStatus.Running,
      TaskStatus.Skipped
    ])]
  ]);
  
  canTransition(from: TaskStatus, to: TaskStatus): boolean {
    const allowed = this.transitions.get(from);
    return allowed?.has(to) ?? false;
  }
  
  transition(task: TaskNode, newStatus: TaskStatus): TaskNode {
    if (!this.canTransition(task.status, newStatus)) {
      throw new Error(`不允许从 ${task.status} 转换到 ${newStatus}`);
    }
    
    task.status = newStatus;
    task.updatedAt = Date.now();
    
    // 触发状态变更钩子
    this.onStateChange(task, newStatus);
    
    return task;
  }
  
  private onStateChange(task: TaskNode, newStatus: TaskStatus) {
    switch (newStatus) {
      case TaskStatus.Running:
        this.onTaskStart(task);
        break;
      case TaskStatus.Completed:
        this.onTaskComplete(task);
        break;
      case TaskStatus.Failed:
        this.onTaskFail(task);
        break;
    }
  }
}
```

#### 持久化策略

```typescript
class TaskPersistence {
  private storage: StorageBackend;
  private cache: LRUCache<string, TaskNode>;
  
  async save(task: TaskNode): Promise<void> {
    // 更新缓存
    this.cache.set(task.id, task);
    
    // 异步持久化到磁盘
    await this.storage.write(
      `tasks/${task.id}.json`,
      JSON.stringify(task, null, 2)
    );
    
    // 更新任务树索引
    await this.updateIndex(task);
  }
  
  async load(taskId: string): Promise<TaskNode> {
    // 先查缓存
    if (this.cache.has(taskId)) {
      return this.cache.get(taskId)!;
    }
    
    // 从磁盘加载
    const data = await this.storage.read(`tasks/${taskId}.json`);
    const task = JSON.parse(data) as TaskNode;
    
    // 放入缓存
    this.cache.set(taskId, task);
    
    return task;
  }
  
  async loadRoot(): Promise<TaskNode | null> {
    // 加载根任务
    const indexData = await this.storage.read('tasks/index.json');
    const index = JSON.parse(indexData);
    
    if (!index.rootTaskId) return null;
    
    return await this.load(index.rootTaskId);
  }
}
```

## 检查点与回滚

### 检查点创建策略

```typescript
class CheckpointManager {
  private strategy: CheckpointStrategy;
  
  async shouldCreateCheckpoint(task: TaskNode): Promise<boolean> {
    // 策略 1: 时间间隔
    if (this.strategy.timeBased) {
      const elapsed = Date.now() - this.lastCheckpointTime;
      if (elapsed > this.strategy.checkpointInterval) {
        return true;
      }
    }
    
    // 策略 2: 任务完成
    if (this.strategy.taskBased && task.status === TaskStatus.Completed) {
      if (this.strategy.checkpointOnTasks.includes(task.type)) {
        return true;
      }
    }
    
    // 策略 3: 高风险操作前
    if (this.strategy.riskBased) {
      const riskLevel = this.assessRisk(task);
      if (riskLevel > this.strategy.riskThreshold) {
        return true;
      }
    }
    
    return false;
  }
  
  async createCheckpoint(
    task: TaskNode,
    context: ExecutionContext
  ): Promise<Checkpoint> {
    const checkpoint: Checkpoint = {
      id: generateId(),
      taskId: task.id,
      timestamp: Date.now(),
      
      // 任务状态快照
      taskState: cloneDeep(task),
      
      // 文件快照
      fileSnapshots: await this.captureFileSnapshots(context.changedFiles),
      
      // Agent 状态
      agentStates: context.agentStates,
      
      // 回滚信息
      canRollback: true,
      rollbackStrategy: this.determineRollbackStrategy(task)
    };
    
    // 持久化检查点
    await this.saveCheckpoint(checkpoint);
    
    return checkpoint;
  }
  
  private async captureFileSnapshots(
    files: string[]
  ): Promise<FileSnapshot[]> {
    const snapshots: FileSnapshot[] = [];
    
    for (const file of files) {
      const content = await fs.readFile(file);
      const hash = this.hashContent(content);
      
      snapshots.push({
        path: file,
        content: content.toString(),
        hash,
        timestamp: Date.now()
      });
    }
    
    return snapshots;
  }
}
```

### 回滚机制

```typescript
class RollbackManager {
  async rollback(checkpointId: string): Promise<RollbackResult> {
    const checkpoint = await this.loadCheckpoint(checkpointId);
    
    if (!checkpoint.canRollback) {
      throw new Error('此检查点不支持回滚');
    }
    
    // 1. 恢复任务状态
    const task = await this.restoreTaskState(checkpoint.taskState);
    
    // 2. 恢复文件状态
    await this.restoreFiles(checkpoint.fileSnapshots);
    
    // 3. 重置 Agent 状态
    await this.resetAgents(checkpoint.agentStates);
    
    // 4. 清理后续检查点
    await this.cleanupLaterCheckpoints(checkpoint.timestamp);
    
    return {
      success: true,
      restoredTask: task,
      restoredFiles: checkpoint.fileSnapshots.length,
      timestamp: checkpoint.timestamp
    };
  }
  
  private async restoreFiles(snapshots: FileSnapshot[]): Promise<void> {
    for (const snapshot of snapshots) {
      // 备份当前文件（以防需要再次回滚）
      await this.backupCurrentFile(snapshot.path);
      
      // 恢复快照内容
      await fs.writeFile(snapshot.path, snapshot.content);
    }
  }
  
  private determineRollbackStrategy(task: TaskNode): 'full' | 'partial' {
    // 根据任务类型和影响范围决定回滚策略
    if (task.metadata.affectedFiles && task.metadata.affectedFiles.length > 10) {
      return 'full';  // 大范围修改，全量回滚
    }
    
    if (task.type === TaskType.Conditional) {
      return 'partial';  // 条件任务，部分回滚
    }
    
    return 'full';
  }
}
```

## 动态调整机制

### 基于执行反馈的调整

```typescript
class DynamicPlanner {
  async adjust(
    task: TaskNode,
    result: TaskResult,
    context: PlanningContext
  ): Promise<PlanAdjustment> {
    // 1. 分析执行结果
    const analysis = this.analyzeResult(result);
    
    // 2. 决定调整策略
    const strategy = this.decideStrategy(analysis);
    
    switch (strategy) {
      case 'add_tasks':
        return this.addAdditionalTasks(task, analysis, context);
      
      case 'replace_task':
        return this.replaceWithAlternative(task, analysis, context);
      
      case 'reorder_tasks':
        return this.reorderTasks(context.remainingTasks);
      
      case 'split_task':
        return this.splitTask(task, analysis);
      
      case 'merge_tasks':
        return this.mergeTasks(context.remainingTasks, analysis);
      
      default:
        return { type: 'none' };
    }
  }
  
  private analyzeResult(result: TaskResult): ResultAnalysis {
    return {
      success: result.status === 'success',
      completeness: this.calculateCompleteness(result),
      quality: this.assessQuality(result),
      unexpectedIssues: this.detectIssues(result),
      newDiscoveries: this.extractDiscoveries(result)
    };
  }
  
  private decideStrategy(analysis: ResultAnalysis): AdjustmentStrategy {
    // 完全成功，无需调整
    if (analysis.success && analysis.completeness === 1.0) {
      return 'none';
    }
    
    // 部分完成，需要补充任务
    if (analysis.completeness < 1.0) {
      return 'add_tasks';
    }
    
    // 质量不达标，需要替换任务
    if (analysis.quality < 0.7) {
      return 'replace_task';
    }
    
    // 发现新问题，需要拆分任务
    if (analysis.unexpectedIssues.length > 0) {
      return 'split_task';
    }
    
    return 'none';
  }
}
```

### 用户干预机制

```typescript
class UserInterventionHandler {
  async handleIntervention(
    intervention: UserIntervention
  ): Promise<InterventionResult> {
    switch (intervention.type) {
      case 'approve':
        return this.approveTask(intervention);
      
      case 'reject':
        return this.rejectTask(intervention);
      
      case 'modify':
        return this.modifyTask(intervention);
      
      case 'add_hint':
        return this.addHint(intervention);
      
      case 'change_priority':
        return this.changePriority(intervention);
    }
  }
  
  private async approveTask(
    intervention: UserIntervention
  ): Promise<InterventionResult> {
    const task = await this.taskManager.load(intervention.taskId);
    
    // 更新任务状态
    task.status = TaskStatus.Running;
    task.metadata.userApproved = true;
    
    // 记录用户决策
    await this.recordUserDecision(task, 'approved', intervention.comment);
    
    return {
      success: true,
      task
    };
  }
}
```

## 性能优化

### 1. 并行任务识别

```typescript
class ParallelTaskIdentifier {
  identify(tasks: TaskNode[]): ParallelTaskGroup[] {
    // 基于 DAG 分层
    const dag = this.buildDAG(tasks);
    const levels = dag.getParallelizable();
    
    // 转换为并行组
    return levels.map((level, index) => ({
      level: index,
      tasks: level.map(id => tasks.find(t => t.id === id)!),
      canExecuteInParallel: true
    }));
  }
}
```

### 2. 增量规划

```typescript
class IncrementalPlanner {
  async planIncremental(
    newRequirement: string,
    existingPlan: TaskNode
  ): Promise<TaskNode> {
    // 只分解新增部分
    const newTasks = await this.decomposer.decompose(newRequirement);
    
    // 合并到现有计划
    return this.mergeIntoExisting(newTasks, existingPlan);
  }
  
  private mergeIntoExisting(
    newTasks: TaskNode,
    existingPlan: TaskNode
  ): TaskNode {
    // 找到合适的插入点
    const insertionPoint = this.findInsertionPoint(newTasks, existingPlan);
    
    // 添加依赖关系
    this.addDependencies(newTasks, insertionPoint);
    
    // 插入新任务
    insertionPoint.subtasks.push(...newTasks.subtasks);
    
    return existingPlan;
  }
}
```

## 监控与可观测性

### 任务执行监控

```typescript
class TaskMonitor {
  private metrics: MetricsCollector;
  
  monitor(task: TaskNode): TaskMonitorHandle {
    const startTime = Date.now();
    
    return {
      onProgress: (progress: number) => {
        this.metrics.gauge('task.progress', progress, { taskId: task.id });
      },
      
      onComplete: (result: TaskResult) => {
        const duration = Date.now() - startTime;
        this.metrics.timing('task.duration', duration, {
          taskId: task.id,
          status: result.status
        });
      },
      
      onError: (error: TaskError) => {
        this.metrics.increment('task.errors', 1, {
          taskId: task.id,
          errorCode: error.code
        });
      }
    };
  }
}
```

### 实时进度追踪

```typescript
class ProgressTracker {
  private taskTree: TaskNode;
  private progressMap: Map<string, number>;
  
  calculateOverallProgress(): number {
    const stats = this.getStatistics();
    
    return (
      (stats.completed * 100 + stats.partialProgress) /
      stats.total
    );
  }
  
  private getStatistics() {
    let completed = 0;
    let total = 0;
    let partialProgress = 0;
    
    traverseTaskTree(this.taskTree, (task) => {
      total++;
      
      if (task.status === TaskStatus.Completed) {
        completed++;
      } else if (task.status === TaskStatus.Running) {
        partialProgress += this.progressMap.get(task.id) || 0;
      }
    });
    
    return { completed, total, partialProgress };
  }
  
  getETA(): number {
    const progress = this.calculateOverallProgress();
    const elapsed = Date.now() - this.startTime;
    const estimatedTotal = elapsed / (progress / 100);
    
    return estimatedTotal - elapsed;
  }
}
```

## 总结

规划引擎是 CodePilot-X 的核心，通过：

1. **智能分解**：将复杂需求拆解为可执行任务树
2. **依赖管理**：自动识别并管理任务间依赖
3. **动态调整**：根据执行反馈实时优化计划
4. **状态持久化**：支持断点续传和回滚
5. **性能优化**：最大化并行执行效率

确保系统能够高效、可靠地完成复杂编程任务。
