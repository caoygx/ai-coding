// ============================================
// Planning Engine - Task Decomposition & Management
// ============================================

import { v4 as uuidv4 } from 'uuid';
import type {
  TaskNode,
  TaskType,
  TaskStatus,
  TaskMetadata,
  TaskResult,
  Checkpoint,
  ExecutionContext
} from '../types/index.js';
import { TaskType as TType, TaskStatus as TStatus, AgentStatus } from '../types/index.js';

// ============================================
// Dependency Graph
// ============================================

export class DependencyGraph {
  private nodes: Map<string, Set<string>> = new Map();
  private reverseNodes: Map<string, Set<string>> = new Map();

  addNode(taskId: string, dependencies: string[]): void {
    this.nodes.set(taskId, new Set(dependencies));

    dependencies.forEach(dep => {
      if (!this.reverseNodes.has(dep)) {
        this.reverseNodes.set(dep, new Set());
      }
      this.reverseNodes.get(dep)!.add(taskId);
    });
  }

  getDependencies(taskId: string): string[] {
    return Array.from(this.nodes.get(taskId) || []);
  }

  getDependents(taskId: string): string[] {
    return Array.from(this.reverseNodes.get(taskId) || []);
  }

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

  topologicalSort(): string[] {
    const visited = new Set<string>();
    const result: string[] = [];

    const visit = (nodeId: string): void => {
      if (visited.has(nodeId)) return;
      visited.add(nodeId);

      const deps = this.nodes.get(nodeId) || new Set();
      deps.forEach(dep => visit(dep));

      result.push(nodeId);
    };

    this.nodes.forEach((_, nodeId) => visit(nodeId));
    return result;
  }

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

    this.nodes.forEach((_, taskId) => getLevel(taskId));

    const grouped = new Map<number, string[]>();
    levels.forEach((level, taskId) => {
      if (!grouped.has(level)) grouped.set(level, []);
      grouped.get(level)!.push(taskId);
    });

    return Array.from(grouped.values());
  }
}

// ============================================
// Task State Machine
// ============================================

export class TaskStateMachine {
  private transitions: Map<TaskStatus, Set<TaskStatus>>;

  constructor() {
    this.transitions = new Map<TaskStatus, Set<TaskStatus>>([
      [TStatus.Pending, new Set<TaskStatus>([TStatus.Running, TStatus.Skipped])],
      [TStatus.Running, new Set<TaskStatus>([TStatus.Completed, TStatus.Failed, TStatus.WaitingForApproval, TStatus.Retrying])],
      [TStatus.Failed, new Set<TaskStatus>([TStatus.Retrying, TStatus.Pending])],
      [TStatus.Retrying, new Set<TaskStatus>([TStatus.Running, TStatus.Failed])],
      [TStatus.WaitingForApproval, new Set<TaskStatus>([TStatus.Running, TStatus.Skipped])]
    ]);
  }

  canTransition(from: TaskStatus, to: TaskStatus): boolean {
    const allowed = this.transitions.get(from);
    return allowed?.has(to) ?? false;
  }

  transition(task: TaskNode, newStatus: TaskStatus): TaskNode {
    if (!this.canTransition(task.status, newStatus)) {
      throw new Error(`Invalid transition from ${task.status} to ${newStatus}`);
    }

    task.status = newStatus;
    task.updatedAt = Date.now();

    return task;
  }
}

// ============================================
// Priority Scheduler
// ============================================

export class PriorityScheduler {
  schedule(tasks: TaskNode[], dependencyGraph: DependencyGraph): TaskNode[] {
    const scores = new Map<string, number>();

    tasks.forEach(task => {
      scores.set(task.id, this.calculatePriorityScore(task, dependencyGraph));
    });

    return tasks.sort((a, b) => {
      const scoreA = scores.get(a.id)!;
      const scoreB = scores.get(b.id)!;
      return scoreB - scoreA;
    });
  }

  private calculatePriorityScore(task: TaskNode, dependencyGraph: DependencyGraph): number {
    // User priority (40%)
    const userPriority = task.priority * 10;

    // Blocking score - how many tasks depend on this (30%)
    const dependents = dependencyGraph.getDependents(task.id);
    const blockingScore = Math.min(dependents.length * 3, 10);

    // Time value - earlier is better (20%)
    const timeValue = Math.max(0, (10 - task.estimatedTime / 60) * 2);

    // Risk score (10%)
    const riskScore = this.assessRisk(task);

    return (
      userPriority * 0.4 +
      blockingScore * 0.3 +
      timeValue * 0.2 +
      riskScore * 0.1
    );
  }

  private assessRisk(task: TaskNode): number {
    // Simple risk assessment based on task characteristics
    if (task.type === TType.Conditional) return 7;
    if (task.metadata.affectedFiles && task.metadata.affectedFiles.length > 5) return 6;
    return 3;
  }
}

// ============================================
// Checkpoint Manager
// ============================================

export class CheckpointManager {
  private checkpoints: Map<string, Checkpoint> = new Map();

  async createCheckpoint(
    task: TaskNode,
    context: ExecutionContext,
    fileSnapshots: Map<string, string>
  ): Promise<Checkpoint> {
    const checkpoint: Checkpoint = {
      id: uuidv4(),
      taskId: task.id,
      timestamp: Date.now(),
      taskState: JSON.parse(JSON.stringify(task)),
      fileSnapshots: Array.from(fileSnapshots.entries()).map(([path, content]) => ({
        path,
        content,
        hash: this.hashContent(content),
        timestamp: Date.now()
      })),
      agentStates: context.session.activeAgents.map(role => ({
        role,
        status: AgentStatus.Idle,
        memory: {}
      })),
      canRollback: true,
      rollbackStrategy: 'full'
    };

    this.checkpoints.set(checkpoint.id, checkpoint);
    return checkpoint;
  }

  async restore(checkpointId: string): Promise<{ task: TaskNode; files: Map<string, string> }> {
    const checkpoint = this.checkpoints.get(checkpointId);
    if (!checkpoint) {
      throw new Error(`Checkpoint ${checkpointId} not found`);
    }

    const files = new Map<string, string>();
    checkpoint.fileSnapshots.forEach(snapshot => {
      files.set(snapshot.path, snapshot.content);
    });

    return {
      task: checkpoint.taskState,
      files
    };
  }

  listCheckpoints(): Checkpoint[] {
    return Array.from(this.checkpoints.values())
      .sort((a, b) => b.timestamp - a.timestamp);
  }

  private hashContent(content: string): string {
    // Simple hash function
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16);
  }
}

// ============================================
// Task Persistence
// ============================================

export class TaskPersistence {
  private cache: Map<string, TaskNode> = new Map();

  async save(task: TaskNode): Promise<void> {
    this.cache.set(task.id, task);
    // In real implementation, this would write to disk
  }

  async load(taskId: string): Promise<TaskNode | undefined> {
    return this.cache.get(taskId);
  }

  async loadRoot(): Promise<TaskNode | undefined> {
    // Find root task (task with no dependencies)
    for (const task of this.cache.values()) {
      if (task.dependencies.length === 0) {
        return task;
      }
    }
    return undefined;
  }
}

// ============================================
// LLM Decomposer
// ============================================

export interface LLMClient {
  chat(messages: { role: string; content: string }[]): Promise<string>;
}

export class LLMDecomposer {
  private llm: LLMClient;
  private systemPrompt: string;

  constructor(llm: LLMClient) {
    this.llm = llm;
    this.systemPrompt = `You are a task decomposition expert. Decompose software development requirements into executable tasks.

Rules:
1. Each task should be atomic with clear input/output
2. Tasks should have appropriate granularity
3. Clearly mark dependencies between tasks
4. Assign appropriate agent roles to each task
5. Provide time estimates in minutes

Output format: JSON array of tasks with:
- id: unique identifier
- description: task description
- type: sequential/parallel/conditional
- dependencies: array of task IDs this depends on
- assignedAgent: architect/coder/reviewer/tester/devops
- estimatedTime: estimated minutes
- priority: 1-10`;
  }

  async decompose(requirement: string, projectContext?: string): Promise<TaskNode[]> {
    const prompt = `Requirement: ${requirement}
${projectContext ? `\nProject Context:\n${projectContext}` : ''}

Decompose this requirement into tasks.`;

    const response = await this.llm.chat([
      { role: 'system', content: this.systemPrompt },
      { role: 'user', content: prompt }
    ]);

    return this.parseTasks(response);
  }

  private parseTasks(response: string): TaskNode[] {
    // Extract JSON from response
    const jsonMatch = response.match(/```json\n?([\s\S]+?)\n?```/) ||
                      response.match(/\[\s*\{[\s\S]+?\}\s*\]/);

    if (!jsonMatch) {
      // Fallback: create a single task
      return [this.createSimpleTask(response)];
    }

    try {
      const taskData = JSON.parse(jsonMatch[1]);
      return taskData.map((data: Record<string, unknown>, index: number) =>
        this.createTaskFromData(data, index)
      );
    } catch {
      return [this.createSimpleTask(response)];
    }
  }

  private createTaskFromData(data: Record<string, unknown>, index: number): TaskNode {
    const now = Date.now();
    return {
      id: data.id as string || uuidv4(),
      description: data.description as string || 'Untitled task',
      type: (data.type as TaskType) || TType.Sequential,
      status: TStatus.Pending,
      dependencies: (data.dependencies as string[]) || [],
      subtasks: [],
      priority: (data.priority as number) || 5,
      estimatedTime: (data.estimatedTime as number) || 30,
      assignedAgent: data.assignedAgent as TaskNode['assignedAgent'],
      metadata: {
        source: 'user'
      },
      createdAt: now,
      updatedAt: now
    };
  }

  private createSimpleTask(description: string): TaskNode {
    const now = Date.now();
    return {
      id: uuidv4(),
      description: description.substring(0, 100),
      type: TType.Sequential,
      status: TStatus.Pending,
      dependencies: [],
      subtasks: [],
      priority: 5,
      estimatedTime: 30,
      metadata: {
        source: 'user'
      },
      createdAt: now,
      updatedAt: now
    };
  }
}

// ============================================
// Plan Engine - Main Class
// ============================================

export class PlanEngine {
  private dependencyGraph: DependencyGraph;
  private stateMachine: TaskStateMachine;
  private scheduler: PriorityScheduler;
  private checkpointManager: CheckpointManager;
  private persistence: TaskPersistence;
  private decomposer?: LLMDecomposer;

  constructor(llm?: LLMClient) {
    this.dependencyGraph = new DependencyGraph();
    this.stateMachine = new TaskStateMachine();
    this.scheduler = new PriorityScheduler();
    this.checkpointManager = new CheckpointManager();
    this.persistence = new TaskPersistence();

    if (llm) {
      this.decomposer = new LLMDecomposer(llm);
    }
  }

  async decompose(requirement: string, projectContext?: string): Promise<TaskNode> {
    let tasks: TaskNode[];

    if (this.decomposer) {
      tasks = await this.decomposer.decompose(requirement, projectContext);
    } else {
      // Simple fallback decomposition
      tasks = [{
        id: uuidv4(),
        description: requirement,
        type: TType.Sequential,
        status: TStatus.Pending,
        dependencies: [],
        subtasks: [],
        priority: 5,
        estimatedTime: 60,
        metadata: { source: 'user' },
        createdAt: Date.now(),
        updatedAt: Date.now()
      }];
    }

    // Build dependency graph
    tasks.forEach(task => {
      this.dependencyGraph.addNode(task.id, task.dependencies);
    });

    // Check for cycles
    if (this.dependencyGraph.hasCycle()) {
      throw new Error('Circular dependency detected in task plan');
    }

    // Save to persistence
    tasks.forEach(task => this.persistence.save(task));

    // Return root task (first task)
    return tasks[0];
  }

  async executeTask(taskId: string): Promise<TaskResult> {
    const task = await this.persistence.load(taskId);
    if (!task) {
      throw new Error(`Task ${taskId} not found`);
    }

    // Transition to running
    this.stateMachine.transition(task, TStatus.Running);

    // Execute task (simplified - actual execution would involve Agent)
    const startTime = Date.now();

    // Simulate execution
    await new Promise(resolve => setTimeout(resolve, 100));

    const duration = Date.now() - startTime;

    // Mark as completed
    this.stateMachine.transition(task, TStatus.Completed);
    task.actualTime = Math.floor(duration / 1000);

    const result: TaskResult = {
      status: 'success',
      output: { message: 'Task completed' },
      artifacts: [],
      metrics: {
        duration
      }
    };

    task.result = result;
    await this.persistence.save(task);

    return result;
  }

  async createCheckpoint(task: TaskNode, context: ExecutionContext): Promise<Checkpoint> {
    // Capture file states
    const fileSnapshots = new Map<string, string>();
    // In real implementation, would capture actual file contents

    return await this.checkpointManager.createCheckpoint(task, context, fileSnapshots);
  }

  async rollback(checkpointId: string): Promise<void> {
    const { task, files } = await this.checkpointManager.restore(checkpointId);

    // Restore task state
    task.status = TStatus.Pending;
    await this.persistence.save(task);

    // Restore files
    // In real implementation, would write files back to disk

    console.log(`Rolled back to checkpoint ${checkpointId}`);
  }

  getExecutableTasks(): string[][] {
    return this.dependencyGraph.getParallelizable();
  }

  getTopologicalOrder(): string[] {
    return this.dependencyGraph.topologicalSort();
  }

  getTaskStatus(taskId: string): Promise<TaskStatus | undefined> {
    return this.persistence.load(taskId).then(t => t?.status);
  }
}

// Export main class
export { PlanEngine as default };