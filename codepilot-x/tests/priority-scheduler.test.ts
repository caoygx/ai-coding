import { describe, it, expect, beforeEach } from 'vitest';
import { PriorityScheduler, DependencyGraph } from '../src/core/plan-engine.js';
import { v4 as uuidv4 } from 'uuid';

describe('PriorityScheduler', () => {
  let scheduler: PriorityScheduler;
  let graph: DependencyGraph;

  beforeEach(() => {
    scheduler = new PriorityScheduler();
    graph = new DependencyGraph();
  });

  it('should schedule tasks by priority score', () => {
    graph.addNode('task1', []);
    graph.addNode('task2', []);

    const task1 = {
      id: 'task1',
      description: 'Low priority',
      type: 'sequential' as const,
      status: 'pending' as const,
      dependencies: [],
      subtasks: [],
      priority: 1,
      estimatedTime: 30,
      riskScore: 0,
      metadata: {},
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    const task2 = {
      id: 'task2',
      description: 'High priority',
      type: 'sequential' as const,
      status: 'pending' as const,
      dependencies: [],
      subtasks: [],
      priority: 5,
      estimatedTime: 30,
      riskScore: 0,
      metadata: {},
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    const tasks = [task1, task2];
    const sorted = scheduler.schedule(tasks, graph);

    // Higher priority should come first
    expect(sorted[0].id).toBe('task2');
    expect(sorted[1].id).toBe('task1');
  });

  it('should consider dependencies in scheduling', () => {
    graph.addNode('task1', []);
    graph.addNode('task2', ['task1']);

    const task1 = {
      id: 'task1',
      description: 'First',
      type: 'sequential' as const,
      status: 'pending' as const,
      dependencies: [],
      subtasks: [],
      priority: 5,
      estimatedTime: 60,
      riskScore: 0,
      metadata: {},
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    const task2 = {
      id: 'task2',
      description: 'Second',
      type: 'sequential' as const,
      status: 'pending' as const,
      dependencies: ['task1'],
      subtasks: [],
      priority: 5,
      estimatedTime: 30,
      riskScore: 0,
      metadata: {},
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    const tasks = [task2, task1]; // reversed order
    const sorted = scheduler.schedule(tasks, graph);

    // task1 should come first (no dependencies blocking it)
    expect(sorted[0].id).toBe('task1');
    expect(sorted[1].id).toBe('task2');
  });

  it('should handle empty task list', () => {
    const sorted = scheduler.schedule([], graph);
    expect(sorted).toHaveLength(0);
  });
});