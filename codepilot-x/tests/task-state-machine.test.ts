import { describe, it, expect, beforeEach } from 'vitest';
import { TaskStateMachine } from '../src/core/plan-engine.js';
import { TaskStatus } from '../src/types/index.js';
import { v4 as uuidv4 } from 'uuid';

describe('TaskStateMachine', () => {
  let stateMachine: TaskStateMachine;

  beforeEach(() => {
    stateMachine = new TaskStateMachine();
  });

  it('should allow valid transitions', () => {
    expect(stateMachine.canTransition(TaskStatus.Pending, TaskStatus.Running)).toBe(true);
    expect(stateMachine.canTransition(TaskStatus.Pending, TaskStatus.Skipped)).toBe(true);
    expect(stateMachine.canTransition(TaskStatus.Running, TaskStatus.Completed)).toBe(true);
    expect(stateMachine.canTransition(TaskStatus.Running, TaskStatus.Failed)).toBe(true);
    expect(stateMachine.canTransition(TaskStatus.Failed, TaskStatus.Retrying)).toBe(true);
  });

  it('should reject invalid transitions', () => {
    expect(stateMachine.canTransition(TaskStatus.Completed, TaskStatus.Running)).toBe(false);
    expect(stateMachine.canTransition(TaskStatus.Skipped, TaskStatus.Completed)).toBe(false);
  });

  it('should transition task status', () => {
    const task = {
      id: uuidv4(),
      description: 'Test task',
      type: 'sequential' as const,
      status: TaskStatus.Pending,
      dependencies: [],
      subtasks: [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    const updated = stateMachine.transition(task, TaskStatus.Running);
    expect(updated.status).toBe(TaskStatus.Running);
  });

  it('should throw on invalid transition', () => {
    const task = {
      id: uuidv4(),
      description: 'Test task',
      type: 'sequential' as const,
      status: TaskStatus.Completed,
      dependencies: [],
      subtasks: [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    expect(() => {
      stateMachine.transition(task, TaskStatus.Running);
    }).toThrow();
  });
});