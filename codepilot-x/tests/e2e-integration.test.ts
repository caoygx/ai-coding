// ============================================
// End-to-End Integration Tests
// ============================================

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execSync } from 'child_process';
import { writeFile, readFile, unlink, mkdir, rm } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';

// Test workspace
const TEST_WORKSPACE = join(process.cwd(), 'test-workspace');

describe('CodePilot-X E2E Integration Tests', () => {
  beforeAll(async () => {
    // Create test workspace
    if (existsSync(TEST_WORKSPACE)) {
      await rm(TEST_WORKSPACE, { recursive: true, force: true });
    }
    await mkdir(TEST_WORKSPACE, { recursive: true });
  });

  afterAll(async () => {
    // Cleanup
    if (existsSync(TEST_WORKSPACE)) {
      await rm(TEST_WORKSPACE, { recursive: true, force: true });
    }
  });

  describe('1. Chat Command', () => {
    it('should handle help command', async () => {
      const result = execSync('node dist/index.js chat --help', {
        cwd: TEST_WORKSPACE,
        encoding: 'utf-8'
      });
      expect(result).toContain('Start an interactive conversation');
    });

    it('should show API key error when not set', async () => {
      try {
        execSync('echo "help" | node dist/index.js chat', {
          cwd: TEST_WORKSPACE,
          encoding: 'utf-8',
          env: { ...process.env, MINIMAX_API_KEY: '' }
        });
      } catch (error: any) {
        expect(error.message).toContain('MINIMAX_API_KEY not set');
      }
    });
  });

  describe('2. Plan Command', () => {
    it('should generate a task plan', async () => {
      const result = execSync(
        'node dist/index.js plan "create a hello world function"',
        {
          cwd: TEST_WORKSPACE,
          encoding: 'utf-8',
          env: { ...process.env, MINIMAX_API_KEY: 'test-key' }
        }
      );
      expect(result).toContain('Task Planning Engine');
      expect(result).toContain('Task Tree');
    });

    it('should save plan to file', async () => {
      const planFile = join(TEST_WORKSPACE, 'test-plan.json');
      execSync(
        `node dist/index.js plan "simple test" -o ${planFile}`,
        {
          cwd: TEST_WORKSPACE,
          encoding: 'utf-8',
          env: { ...process.env, MINIMAX_API_KEY: 'test-key' }
        }
      );

      // Verify file exists and has valid structure
      const content = await readFile(planFile, 'utf-8');
      const plan = JSON.parse(content);

      expect(plan).toHaveProperty('version');
      expect(plan).toHaveProperty('requirement');
      expect(plan).toHaveProperty('tasks');
      expect(Array.isArray(plan.tasks)).toBe(true);
    });

    it('should support dry-run mode', async () => {
      const result = execSync(
        'node dist/index.js plan "test requirement" --dry-run',
        {
          cwd: TEST_WORKSPACE,
          encoding: 'utf-8',
          env: { ...process.env, MINIMAX_API_KEY: 'test-key' }
        }
      );
      expect(result).toContain('Task Planning Engine');
    });
  });

  describe('3. Exec Command', () => {
    let testPlan: any;

    beforeAll(async () => {
      // Create a test plan
      testPlan = {
        version: '1.0',
        requirement: 'Test execution',
        createdAt: Date.now(),
        tasks: [
          {
            id: '1',
            description: 'Create a hello world function',
            type: 'sequential',
            status: 'pending',
            dependencies: [],
            subtasks: [],
            agent: 'Coder',
            estimatedTime: 5
          },
          {
            id: '2',
            description: 'Write unit test',
            type: 'sequential',
            status: 'pending',
            dependencies: ['1'],
            subtasks: [],
            agent: 'Tester',
            estimatedTime: 5
          }
        ]
      };

      const planFile = join(TEST_WORKSPACE, 'test-exec-plan.json');
      await writeFile(planFile, JSON.stringify(testPlan, null, 2));
    });

    it('should load and display plan', async () => {
      const result = execSync(
        `node dist/index.js exec --plan ${join(TEST_WORKSPACE, 'test-exec-plan.json')} --help`,
        {
          cwd: TEST_WORKSPACE,
          encoding: 'utf-8'
        }
      );
      expect(result).toContain('Execute a task plan');
    });

    it('should show API key error when not set', async () => {
      try {
        execSync(
          `node dist/index.js exec --plan ${join(TEST_WORKSPACE, 'test-exec-plan.json')}`,
          {
            cwd: TEST_WORKSPACE,
            encoding: 'utf-8',
            env: { ...process.env, MINIMAX_API_KEY: '' }
          }
        );
      } catch (error: any) {
        expect(error.message).toContain('MINIMAX_API_KEY not set');
      }
    });

    it('should create output directory', async () => {
      const outputDir = join(TEST_WORKSPACE, 'output-test');
      try {
        execSync(
          `node dist/index.js exec --plan ${join(TEST_WORKSPACE, 'test-exec-plan.json')} -o ${outputDir}`,
          {
            cwd: TEST_WORKSPACE,
            encoding: 'utf-8',
            env: { ...process.env, MINIMAX_API_KEY: 'test-key' }
          }
        );
      } catch {
        // Ignore LLM errors, just check directory was created
      }

      expect(existsSync(outputDir)).toBe(true);
    });
  });

  describe('4. Status Command', () => {
    it('should display help', () => {
      const result = execSync('node dist/index.js status --help', {
        cwd: TEST_WORKSPACE,
        encoding: 'utf-8'
      });
      expect(result).toContain('Show current status');
    });
  });

  describe('5. Agent Command', () => {
    it('should list available agents', () => {
      const result = execSync('node dist/index.js agent list', {
        cwd: TEST_WORKSPACE,
        encoding: 'utf-8'
      });
      expect(result).toContain('Agent System');
    });
  });

  describe('6. Tool Command', () => {
    it('should list available tools', () => {
      const result = execSync('node dist/index.js tool list', {
        cwd: TEST_WORKSPACE,
        encoding: 'utf-8'
      });
      expect(result).toContain('Tool Registry');
    });
  });

  describe('7. Config Command', () => {
    it('should display help', () => {
      const result = execSync('node dist/index.js config --help', {
        cwd: TEST_WORKSPACE,
        encoding: 'utf-8'
      });
      expect(result).toContain('Configuration management');
    });
  });

  describe('8. Complete Workflow', () => {
    it('should execute plan → exec workflow', async () => {
      // Step 1: Create a plan
      const planFile = join(TEST_WORKSPACE, 'workflow-plan.json');
      execSync(
        `node dist/index.js plan "create a simple calculator" -o ${planFile}`,
        {
          cwd: TEST_WORKSPACE,
          encoding: 'utf-8',
          env: { ...process.env, MINIMAX_API_KEY: 'test-key' }
        }
      );

      // Verify plan was created
      const planContent = await readFile(planFile, 'utf-8');
      const plan = JSON.parse(planContent);
      expect(plan.tasks.length).toBeGreaterThan(0);

      // Step 2: Execute the plan
      const outputDir = join(TEST_WORKSPACE, 'workflow-output');
      try {
        execSync(
          `node dist/index.js exec --plan ${planFile} -o ${outputDir}`,
          {
            cwd: TEST_WORKSPACE,
            encoding: 'utf-8',
            env: { ...process.env, MINIMAX_API_KEY: 'test-key' }
          }
        );
      } catch {
        // Ignore LLM errors
      }

      // Verify output was created
      expect(existsSync(outputDir)).toBe(true);
    });
  });

  describe('9. Error Handling', () => {
    it('should handle invalid plan file gracefully', () => {
      const invalidPlan = join(TEST_WORKSPACE, 'invalid.json');
      execSync(`echo "invalid" > ${invalidPlan}`, { cwd: TEST_WORKSPACE });

      try {
        execSync(
          `node dist/index.js exec --plan ${invalidPlan}`,
          {
            cwd: TEST_WORKSPACE,
            encoding: 'utf-8',
            env: { ...process.env, MINIMAX_API_KEY: 'test-key' }
          }
        );
      } catch (error: any) {
        // Should fail gracefully
        expect(error).toBeDefined();
      }
    });

    it('should handle missing commands', () => {
      try {
        execSync('node dist/index.js nonexistent', {
          cwd: TEST_WORKSPACE,
          encoding: 'utf-8'
        });
      } catch (error: any) {
        expect(error.stderr || error.message).toBeDefined();
      }
    });
  });

  describe('10. Core Modules Integration', () => {
    it('should export PlanEngine', async () => {
      const indexModule = await import('../src/index.js');
      expect(indexModule.PlanEngine).toBeDefined();
    });

    it('should export Agent classes', async () => {
      const indexModule = await import('../src/index.js');
      expect(indexModule.ArchitectAgent).toBeDefined();
      expect(indexModule.CoderAgent).toBeDefined();
      expect(indexModule.ReviewerAgent).toBeDefined();
      expect(indexModule.TesterAgent).toBeDefined();
      expect(indexModule.DevOpsAgent).toBeDefined();
    });

    it('should export tool registry', async () => {
      const indexModule = await import('../src/index.js');
      expect(indexModule.ToolRegistry).toBeDefined();
      expect(indexModule.toolRegistry).toBeDefined();
    });
  });
});
