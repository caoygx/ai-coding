import { describe, it, expect, beforeEach } from 'vitest';
import { ToolRegistry } from '../src/tools/index.js';

describe('ToolRegistry', () => {
  let registry: ToolRegistry;

  beforeEach(() => {
    registry = new ToolRegistry();
  });

  it('should register a tool', () => {
    const customTool = {
      name: 'custom_tool',
      description: 'A custom tool',
      inputSchema: {
        type: 'object',
        properties: {},
        required: []
      },
      handler: async () => ({ content: [], metadata: {} })
    };

    registry.register(customTool, 'custom');
    expect(registry.get('custom_tool')).toBeDefined();
  });

  it('should get tool by name', () => {
    const tool = registry.get('file_read');
    expect(tool).toBeDefined();
    expect(tool?.name).toBe('file_read');
  });

  it('should return undefined for non-existent tool', () => {
    expect(registry.get('non_existent')).toBeUndefined();
  });

  it('should list categories', () => {
    const categories = registry.listCategories();
    expect(categories).toContain('file');
    expect(categories).toContain('git');
    expect(categories).toContain('terminal');
  });

  it('should get tools by category', () => {
    const fileTools = registry.getByCategory('file');
    expect(fileTools.length).toBeGreaterThan(0);
    expect(fileTools.some(t => t.name === 'file_read')).toBe(true);
  });

  it('should check if tool exists', () => {
    expect(registry.get('file_read')).toBeDefined();
    expect(registry.get('non_existent')).toBeUndefined();
  });
});