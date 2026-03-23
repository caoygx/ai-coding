import { describe, it, expect, beforeEach } from 'vitest';
import { DependencyGraph } from '../src/core/plan-engine.js';

describe('DependencyGraph', () => {
  let graph: DependencyGraph;

  beforeEach(() => {
    graph = new DependencyGraph();
  });

  it('should add nodes with dependencies', () => {
    graph.addNode('task1', []);
    graph.addNode('task2', ['task1']);
    graph.addNode('task3', ['task2']);

    expect(graph.getDependencies('task2')).toEqual(['task1']);
    expect(graph.getDependencies('task3')).toEqual(['task2']);
  });

  it('should get dependents', () => {
    graph.addNode('task1', []);
    graph.addNode('task2', ['task1']);
    graph.addNode('task3', ['task1']);

    const dependents = graph.getDependents('task1');
    expect(dependents).toContain('task2');
    expect(dependents).toContain('task3');
  });

  it('should detect cycles', () => {
    graph.addNode('task1', ['task2']);
    graph.addNode('task2', ['task1']);

    expect(graph.hasCycle()).toBe(true);
  });

  it('should not have cycle for linear dependencies', () => {
    graph.addNode('task1', []);
    graph.addNode('task2', ['task1']);
    graph.addNode('task3', ['task2']);

    expect(graph.hasCycle()).toBe(false);
  });

  it('should return topological sort', () => {
    graph.addNode('task1', []);
    graph.addNode('task2', ['task1']);
    graph.addNode('task3', ['task2']);

    const order = graph.topologicalSort();
    const task1Index = order.indexOf('task1');
    const task2Index = order.indexOf('task2');
    const task3Index = order.indexOf('task3');

    expect(task1Index).toBeLessThan(task2Index);
    expect(task2Index).toBeLessThan(task3Index);
  });
});