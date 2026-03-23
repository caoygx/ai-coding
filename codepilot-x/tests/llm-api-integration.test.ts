// ============================================
// Real LLM API Integration Tests
// ============================================

import { describe, it, expect, beforeAll } from 'vitest';
import { LLMGateway, AnthropicProvider, OpenAIProvider } from '../src/lib/llm-gateway.js';
import { LLMProvider } from '../src/types/index.js';

// Skip tests if API keys are not available
const skipIfNoKey = (condition: boolean, reason: string) => {
  if (condition) {
    it.skip(reason, () => {});
  }
};

describe('Real LLM API Integration Tests', () => {
  let anthropicGateway: LLMGateway | null = null;
  let openaiGateway: LLMGateway | null = null;

  beforeAll(() => {
    // Initialize gateways if keys are available
    const anthropicKey = process.env.ANTHROPIC_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;

    if (anthropicKey) {
      anthropicGateway = new LLMGateway({
        provider: LLMProvider.Anthropic,
        apiKey: anthropicKey,
        model: 'claude-3-5-sonnet-20241022',
        maxTokens: 4096,
        temperature: 0.7
      });
    }

    if (openaiKey) {
      openaiGateway = new LLMGateway({
        provider: LLMProvider.OpenAI,
        apiKey: openaiKey,
        model: 'gpt-4-turbo-preview',
        maxTokens: 4096,
        temperature: 0.7
      });
    }

    skipIfNoKey(!anthropicKey, 'Anthropic API key not set');
    skipIfNoKey(!openaiKey, 'OpenAI API key not set');
  });

  describe('Anthropic API', () => {
    it('should initialize Anthropic provider', () => {
      expect(anthropicGateway).not.toBeNull();
      expect(anthropicGateway?.getCurrentProvider()).toBe(LLMProvider.Anthropic);
    });

    it('should send a chat message', async () => {
      if (!anthropicGateway) return;

      const messages = [
        {
          role: 'system' as const,
          content: 'You are a helpful assistant.'
        },
        {
          role: 'user' as const,
          content: 'Say "Hello, World!" and nothing else.'
        }
      ];

      const response = await anthropicGateway.chat(messages);
      expect(response).toBeDefined();
      expect(response.length).toBeGreaterThan(0);
      expect(response.toLowerCase()).toContain('hello');
    }, { timeout: 30000 });

    it('should generate code', async () => {
      if (!anthropicGateway) return;

      const code = await anthropicGateway.generateCode(
        'Write a simple function to add two numbers in TypeScript'
      );

      expect(code).toBeDefined();
      expect(code.length).toBeGreaterThan(0);
      expect(code.toLowerCase()).includes('function') || code.toLowerCase().includes('const');
    }, { timeout: 30000 });

    it('should analyze code', async () => {
      if (!anthropicGateway) return;

      const codeToAnalyze = `
function fibonacci(n: number): number {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}
`;

      const analysis = await anthropicGateway.analyze(codeToAnalyze);
      expect(analysis).toBeDefined();
      expect(analysis.length).toBeGreaterThan(0);
    }, { timeout: 30000 });

    it('should handle multi-turn conversation', async () => {
      if (!anthropicGateway) return;

      const messages = [
        { role: 'system' as const, content: 'You are a coding assistant.' },
        { role: 'user' as const, content: 'What is 2 + 2?' },
        { role: 'assistant' as const, content: '2 + 2 = 4' },
        { role: 'user' as const, content: 'What about 3 + 3?' }
      ];

      const response = await anthropicGateway.chat(messages);
      expect(response).toBeDefined();
      expect(response).toContain('6');
    }, { timeout: 30000 });
  });

  describe('OpenAI API', () => {
    it('should initialize OpenAI provider', () => {
      expect(openaiGateway).not.toBeNull();
      expect(openaiGateway?.getCurrentProvider()).toBe(LLMProvider.OpenAI);
    });

    it('should send a chat message', async () => {
      if (!openaiGateway) return;

      const messages = [
        {
          role: 'system' as const,
          content: 'You are a helpful assistant.'
        },
        {
          role: 'user' as const,
          content: 'Say "Hello, World!" and nothing else.'
        }
      ];

      const response = await openaiGateway.chat(messages);
      expect(response).toBeDefined();
      expect(response.length).toBeGreaterThan(0);
      expect(response.toLowerCase()).toContain('hello');
    }, { timeout: 30000 });

    it('should generate code', async () => {
      if (!openaiGateway) return;

      const code = await openaiGateway.generateCode(
        'Write a simple function to multiply two numbers in TypeScript'
      );

      expect(code).toBeDefined();
      expect(code.length).toBeGreaterThan(0);
      expect(code.toLowerCase()).includes('function') || code.toLowerCase().includes('const');
    }, { timeout: 30000 });

    it('should analyze code', async () => {
      if (!openaiGateway) return;

      const codeToAnalyze = `
function factorial(n: number): number {
  if (n <= 1) return 1;
  return n * factorial(n - 1);
}
`;

      const analysis = await openaiGateway.analyze(codeToAnalyze);
      expect(analysis).toBeDefined();
      expect(analysis.length).toBeGreaterThan(0);
    }, { timeout: 30000 });
  });

  describe('Provider Switching', () => {
    it('should list available providers', () => {
      if (!anthropicGateway) return;

      const providers = anthropicGateway.listProviders();
      expect(Array.isArray(providers)).toBe(true);
      expect(providers.length).toBeGreaterThan(0);
    });

    it('should throw error when switching to unavailable provider', () => {
      if (!anthropicGateway) return;

      expect(() => {
        anthropicGateway.switchProvider(LLMProvider.Google as any);
      }).toThrow();
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid API key gracefully', async () => {
      const invalidGateway = new LLMGateway({
        provider: LLMProvider.Anthropic,
        apiKey: 'invalid-key',
        model: 'claude-3-5-sonnet-20241022',
        maxTokens: 4096,
        temperature: 0.7
      });

      const messages = [
        { role: 'user' as const, content: 'Hello' }
      ];

      try {
        await invalidGateway.chat(messages);
        // Should throw error
        expect(true).toBe(false);
      } catch (error) {
        expect(error).toBeDefined();
        expect((error as Error).message).toBeDefined();
      }
    }, { timeout: 10000 });

    it('should handle empty messages', async () => {
      if (!anthropicGateway) return;

      const messages = [
        { role: 'user' as const, content: '' }
      ];

      try {
        const response = await anthropicGateway.chat(messages);
        // Should handle gracefully
        expect(response).toBeDefined();
      } catch (error) {
        // Or throw gracefully
        expect(error).toBeDefined();
      }
    }, { timeout: 10000 });
  });

  describe('Complex Scenarios', () => {
    it('should handle code generation with specific requirements', async () => {
      if (!anthropicGateway) return;

      const code = await anthropicGateway.generateCode(
        'Create a TypeScript class representing a Stack with push, pop, and peek methods. Include type safety.'
      );

      expect(code).toBeDefined();
      expect(code).toMatch(/class|interface/);
      expect(code).toMatch(/push|pop|peek/i);
    }, { timeout: 30000 });

    it('should analyze and suggest improvements', async () => {
      if (!anthropicGateway) return;

      const code = `
function processArray(arr: any[]): any[] {
  let result = [];
  for (let i = 0; i < arr.length; i++) {
    result.push(arr[i] * 2);
  }
  return result;
}
`;

      const analysis = await anthropicGateway.analyze(code);
      expect(analysis).toBeDefined();
      expect(analysis.length).toBeGreaterThan(50);
    }, { timeout: 30000 });

    it('should handle complex multi-turn planning', async () => {
      if (!anthropicGateway) return;

      const messages = [
        {
          role: 'system' as const,
          content: 'You are an expert software architect. Break down complex tasks into steps.'
        },
        {
          role: 'user' as const,
          content: 'I want to build a REST API for a todo list application. What are the main components?'
        }
      ];

      const response = await anthropicGateway.chat(messages);
      expect(response).toBeDefined();
      expect(response.length).toBeGreaterThan(100);
      expect(response.toLowerCase()).toMatch(/api|endpoint|database|model/i);
    }, { timeout: 30000 });
  });
});
