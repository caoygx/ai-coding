import { describe, it, expect } from 'vitest';
import { LLMGateway, AnthropicProvider, OpenAIProvider, GoogleProvider } from '../src/lib/llm-gateway.js';
import { LLMProvider } from '../src/types/index.js';

describe('LLM Gateway', () => {
  describe('AnthropicProvider', () => {
    it('should have correct name', () => {
      const provider = new AnthropicProvider('test-key');
      expect(provider.name).toBe('anthropic');
    });
  });

  describe('OpenAIProvider', () => {
    it('should have correct name', () => {
      const provider = new OpenAIProvider('test-key');
      expect(provider.name).toBe('openai');
    });

    it('should be instantiable with custom baseUrl', () => {
      const provider = new OpenAIProvider('test-key', 'https://custom.api.com', 'gpt-4');
      expect(provider.name).toBe('openai');
    });
  });

  describe('GoogleProvider', () => {
    it('should have correct name', () => {
      const provider = new GoogleProvider('test-key');
      expect(provider.name).toBe('google');
    });
  });

  describe('LLMGateway', () => {
    it('should create gateway with anthropic provider', () => {
      const gateway = new LLMGateway({
        provider: LLMProvider.Anthropic,
        apiKey: 'test-key',
        model: 'claude-3-opus',
        maxTokens: 4096,
        temperature: 0.7
      });

      expect(gateway.getCurrentProvider()).toBe(LLMProvider.Anthropic);
    });

    it('should list available providers', () => {
      const gateway = new LLMGateway({
        provider: LLMProvider.Anthropic,
        apiKey: 'test-key',
        model: 'claude-3-opus',
        maxTokens: 4096,
        temperature: 0.7
      });

      const providers = gateway.listProviders();
      expect(providers).toContain(LLMProvider.Anthropic);
    });

    it('should throw when switching to unavailable provider', () => {
      const gateway = new LLMGateway({
        provider: LLMProvider.Anthropic,
        apiKey: 'test-key',
        model: 'claude-3-opus',
        maxTokens: 4096,
        temperature: 0.7
      });

      expect(() => gateway.switchProvider(LLMProvider.OpenAI))
        .toThrow('Provider openai not available');
    });
  });
});