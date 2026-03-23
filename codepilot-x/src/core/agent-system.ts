// ============================================
// Agent System - Multi-Agent Collaboration
// ============================================

import { v4 as uuidv4 } from 'uuid';
import type {
  AgentRole,
  AgentStatus,
  AgentInstance,
  AgentMessage,
  MessageType,
  TaskNode,
  TaskResult,
  Knowledge,
  Conflict,
  Resolution,
  Vote,
  ConsensusResult,
  ToolContext
} from '../types/index.js';
import { AgentRole as ARole, AgentStatus as AStatus, MessageType as MType } from '../types/index.js';
import { toolExecutor, ToolRegistry } from '../tools/index.js';

// ============================================
// Agent Message Bus
// ============================================

export class AgentMessageBus {
  private subscribers: Map<string, Set<(message: AgentMessage) => void>> = new Map();

  subscribe(
    agentRole: AgentRole,
    messageTypes: MessageType[],
    handler: (message: AgentMessage) => void
  ): void {
    for (const type of messageTypes) {
      const key = `${agentRole}:${type}`;
      if (!this.subscribers.has(key)) {
        this.subscribers.set(key, new Set());
      }
      this.subscribers.get(key)!.add(handler);
    }
  }

  async publish(message: AgentMessage): Promise<void> {
    if (message.to === 'broadcast') {
      await this.broadcast(message);
    } else {
      await this.sendToAgent(message);
    }
  }

  private async sendToAgent(message: AgentMessage): Promise<void> {
    const key = `${message.to}:${message.type}`;
    const handlers = this.subscribers.get(key);

    if (handlers) {
      await Promise.all(Array.from(handlers).map(h => h(message)));
    }
  }

  private async broadcast(message: AgentMessage): Promise<void> {
    const promises: Promise<void>[] = [];

    for (const [key, handlers] of this.subscribers) {
      if (key.endsWith(`:${message.type}`)) {
        for (const handler of handlers) {
          promises.push(Promise.resolve(handler(message)));
        }
      }
    }

    await Promise.all(promises);
  }
}

// ============================================
// Knowledge Sharing System
// ============================================

export class KnowledgeSharingSystem {
  private knowledgeBase: Map<string, Knowledge> = new Map();
  private messageBus: AgentMessageBus;

  constructor(messageBus: AgentMessageBus) {
    this.messageBus = messageBus;
  }

  async shareKnowledge(agentRole: AgentRole, knowledge: Knowledge): Promise<void> {
    knowledge.id = uuidv4();
    knowledge.timestamp = Date.now();
    knowledge.source = agentRole;

    this.knowledgeBase.set(knowledge.id, knowledge);

    await this.messageBus.publish({
      id: uuidv4(),
      timestamp: Date.now(),
      from: agentRole,
      to: 'broadcast',
      type: MType.KnowledgeShare,
      payload: { knowledge, relevance: this.findRelevantAgents(knowledge) }
    });
  }

  async queryKnowledge(query: string): Promise<Knowledge[]> {
    const results: Knowledge[] = [];
    const queryLower = query.toLowerCase();

    for (const knowledge of this.knowledgeBase.values()) {
      if (
        knowledge.content.toLowerCase().includes(queryLower) ||
        knowledge.tags.some(tag => tag.toLowerCase().includes(queryLower))
      ) {
        results.push(knowledge);
      }
    }

    return results;
  }

  private findRelevantAgents(knowledge: Knowledge): AgentRole[] {
    const relevance: Set<AgentRole> = new Set();

    for (const tag of knowledge.tags) {
      switch (tag.toLowerCase()) {
        case 'architecture':
        case 'design':
          relevance.add(ARole.Architect);
          break;
        case 'code':
        case 'implementation':
          relevance.add(ARole.Coder);
          break;
        case 'review':
        case 'quality':
          relevance.add(ARole.Reviewer);
          break;
        case 'test':
        case 'testing':
          relevance.add(ARole.Tester);
          break;
        case 'deployment':
        case 'devops':
          relevance.add(ARole.DevOps);
          break;
      }
    }

    return Array.from(relevance);
  }
}

// ============================================
// Conflict Detector
// ============================================

export class ConflictDetector {
  detectConflicts(taskResults: Map<string, TaskResult>): Conflict[] {
    const conflicts: Conflict[] = [];

    // Detect file write conflicts
    const fileWrites = this.extractFileWrites(taskResults);
    const fileConflicts = this.detectFileConflicts(fileWrites);
    conflicts.push(...fileConflicts);

    return conflicts;
  }

  private extractFileWrites(taskResults: Map<string, TaskResult>): { path: string; agent: AgentRole; taskId: string }[] {
    const writes: { path: string; agent: AgentRole; taskId: string }[] = [];

    taskResults.forEach((result, taskId) => {
      if (result.artifacts) {
        result.artifacts.forEach(artifact => {
          if (artifact.type === 'code' || artifact.type === 'config') {
            writes.push({ path: artifact.path, agent: ARole.Coder, taskId });
          }
        });
      }
    });

    return writes;
  }

  private detectFileConflicts(writes: { path: string; agent: AgentRole; taskId: string }[]): Conflict[] {
    const conflicts: Conflict[] = [];
    const fileMap = new Map<string, typeof writes>();

    writes.forEach(write => {
      if (!fileMap.has(write.path)) {
        fileMap.set(write.path, []);
      }
      fileMap.get(write.path)!.push(write);
    });

    fileMap.forEach((writes, path) => {
      if (writes.length > 1) {
        conflicts.push({
          type: 'file_conflict',
          severity: 'high',
          path,
          sources: writes.map(w => ({ agent: w.agent, taskId: w.taskId })),
          description: `Multiple agents wrote to ${path}`
        });
      }
    });

    return conflicts;
  }
}

// ============================================
// Conflict Resolver
// ============================================

export class ConflictResolver {
  async resolve(conflict: Conflict): Promise<Resolution> {
    switch (conflict.type) {
      case 'file_conflict':
        return await this.resolveFileConflict(conflict);

      case 'interface_conflict':
        return await this.resolveInterfaceConflict(conflict);

      case 'dependency_conflict':
        return await this.resolveDependencyConflict(conflict);

      default:
        return {
          strategy: 'user_decision',
          conflict
        };
    }
  }

  private async resolveFileConflict(conflict: Conflict): Promise<Resolution> {
    // In real implementation, would attempt automatic merge
    // For now, return user decision required
    return {
      strategy: 'user_decision',
      conflict,
      options: conflict.sources
    };
  }

  private async resolveInterfaceConflict(conflict: Conflict): Promise<Resolution> {
    return {
      strategy: 'user_decision',
      conflict
    };
  }

  private async resolveDependencyConflict(conflict: Conflict): Promise<Resolution> {
    return {
      strategy: 'user_decision',
      conflict
    };
  }
}

// ============================================
// Agent Pool
// ============================================

export class AgentPool {
  private agents: Map<AgentRole, AgentInstance[]> = new Map();
  private availableAgents: Map<AgentRole, AgentInstance[]> = new Map();
  private maxAgentsPerRole: Map<AgentRole, number>;

  constructor(maxConcurrent: number = 3) {
    this.maxAgentsPerRole = new Map([
      [ARole.Architect, maxConcurrent],
      [ARole.Coder, maxConcurrent],
      [ARole.Reviewer, maxConcurrent],
      [ARole.Tester, maxConcurrent],
      [ARole.DevOps, maxConcurrent]
    ]);
  }

  async initialize(agentCreators: Map<AgentRole, () => Promise<Agent>>): Promise<void> {
    for (const [role, createAgent] of agentCreators) {
      const count = this.maxAgentsPerRole.get(role) || 1;
      const instances: AgentInstance[] = [];

      for (let i = 0; i < count; i++) {
        const agent = await createAgent();
        instances.push({
          id: uuidv4(),
          role,
          status: AStatus.Idle,
          taskCount: 0,
          avgTaskDuration: 0,
          successRate: 1.0,
          createdAt: Date.now()
        });
      }

      this.agents.set(role, instances);
      this.availableAgents.set(role, [...instances]);
    }
  }

  acquire(role: AgentRole): AgentInstance | null {
    const available = this.availableAgents.get(role);

    if (available && available.length > 0) {
      const agent = available.pop()!;
      agent.status = AStatus.Busy;
      return agent;
    }

    // Check if we can create a new agent
    const currentCount = this.agents.get(role)?.length || 0;
    if (currentCount < (this.maxAgentsPerRole.get(role) || 1)) {
      // Would create new instance in real implementation
      return null;
    }

    return null; // All busy and at capacity
  }

  release(agent: AgentInstance): void {
    agent.status = AStatus.Idle;
    const available = this.availableAgents.get(agent.role);
    if (available && !available.includes(agent)) {
      available.push(agent);
    }
  }

  getStatus(): Map<AgentRole, { total: number; available: number }> {
    const status = new Map();

    for (const [role, agents] of this.agents) {
      const available = this.availableAgents.get(role)?.length || 0;
      status.set(role, { total: agents.length, available });
    }

    return status;
  }
}

// ============================================
// Base Agent Class
// ============================================

export abstract class Agent {
  protected role: AgentRole;
  protected tools: ToolRegistry;
  protected messageBus: AgentMessageBus;
  protected knowledgeSystem: KnowledgeSharingSystem;
  protected currentTask?: TaskNode;

  constructor(
    role: AgentRole,
    tools: ToolRegistry,
    messageBus: AgentMessageBus,
    knowledgeSystem: KnowledgeSharingSystem
  ) {
    this.role = role;
    this.tools = tools;
    this.messageBus = messageBus;
    this.knowledgeSystem = knowledgeSystem;
  }

  abstract execute(task: TaskNode, context: ToolContext): Promise<TaskResult>;

  protected async think(prompt: string): Promise<string> {
    // In real implementation, this would call the LLM
    return `Thinking about: ${prompt}`;
  }

  protected async act(toolName: string, params: unknown, context: ToolContext): Promise<unknown> {
    const result = await toolExecutor.execute(toolName, params, context);
    return result;
  }

  protected async requestHelp(message: string, relevantRoles?: AgentRole[]): Promise<void> {
    await this.messageBus.publish({
      id: uuidv4(),
      timestamp: Date.now(),
      from: this.role,
      to: relevantRoles?.[0] || 'broadcast',
      type: MType.HelpRequest,
      payload: { message }
    });
  }

  protected async shareKnowledge(content: string, type: Knowledge['type'], tags: string[]): Promise<void> {
    await this.knowledgeSystem.shareKnowledge(this.role, {
      id: '',
      type,
      content,
      context: `From ${this.role} agent`,
      tags,
      source: this.role,
      timestamp: Date.now()
    });
  }
}

// ============================================
// Architect Agent
// ============================================

export class ArchitectAgent extends Agent {
  constructor(
    tools: ToolRegistry,
    messageBus: AgentMessageBus,
    knowledgeSystem: KnowledgeSharingSystem
  ) {
    super(ARole.Architect, tools, messageBus, knowledgeSystem);
  }

  async execute(task: TaskNode, context: ToolContext): Promise<TaskResult> {
    const startTime = Date.now();

    // Analyze requirements
    const analysis = await this.think(task.description);

    // Design architecture
    await this.shareKnowledge(
      `Architecture design for: ${task.description}`,
      'decision',
      ['architecture', 'design']
    );

    const result: TaskResult = {
      status: 'success',
      output: {
        analysis,
        recommendations: ['Use modular architecture', 'Consider microservices']
      },
      artifacts: [{
        type: 'document',
        path: 'docs/architecture.md',
        content: `# Architecture Design\n\n${task.description}\n\n## Overview\n\n## Components\n\n## Decisions`
      }],
      metrics: {
        duration: Date.now() - startTime
      }
    };

    return result;
  }
}

// ============================================
// Coder Agent
// ============================================

export class CoderAgent extends Agent {
  constructor(
    tools: ToolRegistry,
    messageBus: AgentMessageBus,
    knowledgeSystem: KnowledgeSharingSystem
  ) {
    super(ARole.Coder, tools, messageBus, knowledgeSystem);
  }

  async execute(task: TaskNode, context: ToolContext): Promise<TaskResult> {
    const startTime = Date.now();

    // Generate code
    const code = await this.think(task.description);

    // Write code file if specified
    const targetFile = task.metadata.affectedFiles?.[0];
    if (targetFile) {
      await this.act('file_write', {
        path: targetFile,
        content: `// Generated code for: ${task.description}\n\n${code}`
      }, context);
    }

    await this.shareKnowledge(
      `Code implementation: ${task.description}`,
      'pattern',
      ['code', 'implementation']
    );

    const result: TaskResult = {
      status: 'success',
      output: { code },
      artifacts: targetFile ? [{
        type: 'code',
        path: targetFile,
        content: code
      }] : [],
      metrics: {
        duration: Date.now() - startTime
      }
    };

    return result;
  }
}

// ============================================
// Reviewer Agent
// ============================================

export class ReviewerAgent extends Agent {
  constructor(
    tools: ToolRegistry,
    messageBus: AgentMessageBus,
    knowledgeSystem: KnowledgeSharingSystem
  ) {
    super(ARole.Reviewer, tools, messageBus, knowledgeSystem);
  }

  async execute(task: TaskNode, context: ToolContext): Promise<TaskResult> {
    const startTime = Date.now();

    const files = task.metadata.affectedFiles || [];

    // Run linter
    if (files.length > 0) {
      await this.act('lint_check', { files }, context);
    }

    // Review code
    const review = await this.think(task.description);

    await this.shareKnowledge(
      `Code review: ${task.description}`,
      'lesson',
      ['review', 'quality']
    );

    const result: TaskResult = {
      status: 'success',
      output: { review },
      artifacts: [{
        type: 'review',
        path: `.codepilot/reviews/${task.id}.md`,
        content: `# Code Review\n\n## Task: ${task.description}\n\n## Findings\n\n${review}\n\n## Recommendations`
      }],
      metrics: {
        duration: Date.now() - startTime
      }
    };

    return result;
  }
}

// ============================================
// Tester Agent
// ============================================

export class TesterAgent extends Agent {
  constructor(
    tools: ToolRegistry,
    messageBus: AgentMessageBus,
    knowledgeSystem: KnowledgeSharingSystem
  ) {
    super(ARole.Tester, tools, messageBus, knowledgeSystem);
  }

  async execute(task: TaskNode, context: ToolContext): Promise<TaskResult> {
    const startTime = Date.now();

    const files = task.metadata.affectedFiles || [];

    // Generate tests
    const tests = await this.think(task.description);

    // Write test file
    const testFile = files[0]?.replace(/\.(ts|js)$/, '.test.$1');
    if (testFile) {
      await this.act('file_write', {
        path: testFile,
        content: `// Tests for: ${task.description}\n\n${tests}`
      }, context);
    }

    await this.shareKnowledge(
      `Test generation: ${task.description}`,
      'pattern',
      ['test', 'testing']
    );

    const result: TaskResult = {
      status: 'success',
      output: { tests },
      artifacts: testFile ? [{
        type: 'test',
        path: testFile,
        content: tests
      }] : [],
      metrics: {
        duration: Date.now() - startTime
      }
    };

    return result;
  }
}

// ============================================
// DevOps Agent
// ============================================

export class DevOpsAgent extends Agent {
  constructor(
    tools: ToolRegistry,
    messageBus: AgentMessageBus,
    knowledgeSystem: KnowledgeSharingSystem
  ) {
    super(ARole.DevOps, tools, messageBus, knowledgeSystem);
  }

  async execute(task: TaskNode, context: ToolContext): Promise<TaskResult> {
    const startTime = Date.now();

    // Execute deployment tasks
    const plan = await this.think(task.description);

    await this.shareKnowledge(
      `DevOps task: ${task.description}`,
      'pattern',
      ['devops', 'deployment']
    );

    const result: TaskResult = {
      status: 'success',
      output: { plan },
      artifacts: [{
        type: 'config',
        path: 'docker-compose.yml',
        content: `# Deployment configuration\n\n${plan}`
      }],
      metrics: {
        duration: Date.now() - startTime
      }
    };

    return result;
  }
}

// ============================================
// Consensus Strategy
// ============================================

export class ConsensusStrategy {
  private messageBus: AgentMessageBus;

  constructor(messageBus: AgentMessageBus) {
    this.messageBus = messageBus;
  }

  async execute(
    task: TaskNode,
    voters: AgentRole[]
  ): Promise<ConsensusResult> {
    const votes: Vote[] = [];

    // Collect votes from each agent
    for (const voter of voters) {
      // In real implementation, would request vote from each agent
      votes.push({
        agent: voter,
        approved: true,
        confidence: 0.8,
        reasoning: 'Based on analysis'
      });
    }

    // Check for agreement
    const approved = votes.filter(v => v.approved);
    if (approved.length === voters.length) {
      return {
        status: 'consensus',
        decision: 'approved',
        votes
      };
    }

    return {
      status: 'user_decision_required',
      votes,
      negotiationLog: ['Agents disagreed, user decision required']
    };
  }
}

