// ============================================
// LLM Gateway - Multi-Model Support
// ============================================

import type { LLMConfig, Message } from '../types/index.js';
import { LLMProvider } from '../types/index.js';
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';

// ============================================
// LLM Provider Interface
// ============================================

export interface LLMProviderClient {
  name: string;
  chat(messages: Message[]): Promise<string>;
  generateCode(prompt: string): Promise<string>;
  analyze(content: string): Promise<string>;
}

// ============================================
// Anthropic Provider
// ============================================

export class AnthropicProvider implements LLMProviderClient {
  name = 'anthropic';
  private client: Anthropic;
  private model: string;

  constructor(apiKey: string, model: string = 'claude-3-opus-20240229') {
    this.client = new Anthropic({ apiKey });
    this.model = model;
  }

  async chat(messages: Message[]): Promise<string> {
    const systemPrompt = messages.find(m => m.role === 'system')?.content || '';
    const conversationMessages = messages.filter(m => m.role !== 'system');

    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 4096,
      system: systemPrompt,
      messages: conversationMessages.map(m => ({
        role: m.role as 'user' | 'assistant',
        content: m.content
      }))
    });

    return response.content[0].type === 'text' ? response.content[0].text : '';
  }

  async generateCode(prompt: string): Promise<string> {
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 4096,
      system: 'You are an expert programmer. Generate clean, well-documented code.',
      messages: [{
        role: 'user',
        content: `Generate code for: ${prompt}\n\nProvide only the code with minimal comments.`
      }]
    });

    return response.content[0].type === 'text' ? response.content[0].text : '';
  }

  async analyze(content: string): Promise<string> {
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 2048,
      system: 'You are a code analysis expert. Provide clear, actionable insights.',
      messages: [{
        role: 'user',
        content: `Analyze this code and provide insights:\n\n${content}`
      }]
    });

    return response.content[0].type === 'text' ? response.content[0].text : '';
  }
}

// ============================================
// OpenAI Provider
// ============================================

export class OpenAIProvider implements LLMProviderClient {
  name = 'openai';
  private client: OpenAI;
  private model: string;

  constructor(apiKey: string, baseUrl?: string, model: string = 'gpt-4-turbo-preview') {
    this.client = new OpenAI({ apiKey, baseURL: baseUrl });
    this.model = model;
  }

  async chat(messages: Message[]): Promise<string> {
    const systemPrompt = messages.find(m => m.role === 'system')?.content || '';
    const conversationMessages = messages.filter(m => m.role !== 'system');

    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: [
        ...(systemPrompt ? [{ role: 'system' as const, content: systemPrompt }] : []),
        ...conversationMessages.map(m => ({
          role: m.role as 'user' | 'assistant',
          content: m.content
        }))
      ]
    });

    return response.choices[0]?.message.content || '';
  }

  async generateCode(prompt: string): Promise<string> {
    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: [{
        role: 'user',
        content: `You are an expert programmer. Generate clean code for: ${prompt}`
      }]
    });

    return response.choices[0]?.message.content || '';
  }

  async analyze(content: string): Promise<string> {
    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: [{
        role: 'user',
        content: `Analyze this code and provide insights:\n\n${content}`
      }]
    });

    return response.choices[0]?.message.content || '';
  }
}

// ============================================
// MiniMax Provider (OpenAI-compatible)
// ============================================

export class MiniMaxProvider implements LLMProviderClient {
  name = 'minimax';
  private client: OpenAI;
  private model: string;

  constructor(apiKey: string, baseUrl: string, model: string = 'MiniMax-M2.5') {
    this.client = new OpenAI({ apiKey, baseURL: baseUrl });
    this.model = model;
  }

  async chat(messages: Message[]): Promise<string> {
    const systemPrompt = messages.find(m => m.role === 'system')?.content || '';
    const conversationMessages = messages.filter(m => m.role !== 'system');

    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: [
        ...(systemPrompt ? [{ role: 'system' as const, content: systemPrompt }] : []),
        ...conversationMessages.map(m => ({
          role: m.role as 'user' | 'assistant',
          content: m.content
        }))
      ]
    });

    return response.choices[0]?.message.content || '';
  }

  async generateCode(prompt: string): Promise<string> {
    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: [{
        role: 'user',
        content: `You are an expert programmer. Generate clean, well-documented code.\n\n${prompt}`
      }]
    });

    return response.choices[0]?.message.content || '';
  }

  async analyze(content: string): Promise<string> {
    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: [{
        role: 'user',
        content: `You are a code analysis expert. Analyze this code:\n\n${content}`
      }]
    });

    return response.choices[0]?.message.content || '';
  }
}

// ============================================
// Google Provider
// ============================================

export class GoogleProvider implements LLMProviderClient {
  name = 'google';
  private apiKey: string;
  private model: string;

  constructor(apiKey: string, model: string = 'gemini-pro') {
    this.apiKey = apiKey;
    this.model = model;
  }

  async chat(messages: Message[]): Promise<string> {
    return this.mockResponse(messages);
  }

  async generateCode(prompt: string): Promise<string> {
    return `// Generated code for: ${prompt}\n\nfunction implementation() {\n  // TODO: Implement\n}\n`;
  }

  async analyze(content: string): Promise<string> {
    return `Google analysis: ${content.substring(0, 50)}...`;
  }

  private async mockResponse(messages: Message[]): Promise<string> {
    const lastMessage = messages[messages.length - 1]?.content || '';
    return `Gemini response to: ${lastMessage}`;
  }
}

// ============================================
// LLM Gateway
// ============================================

export class LLMGateway {
  private providers: Map<LLMProvider, LLMProviderClient>;
  private currentProvider: LLMProvider;

  constructor(config: LLMConfig) {
    this.providers = new Map();

    // Initialize providers based on config
    if (config.provider === LLMProvider.Anthropic) {
      this.providers.set(
        LLMProvider.Anthropic,
        new AnthropicProvider(config.apiKey, config.model)
      );
    } else if (config.provider === LLMProvider.OpenAI) {
      this.providers.set(
        LLMProvider.OpenAI,
        new OpenAIProvider(config.apiKey, config.baseUrl, config.model)
      );
    } else if (config.provider === LLMProvider.MiniMax) {
      this.providers.set(
        LLMProvider.MiniMax,
        new MiniMaxProvider(config.apiKey, config.baseUrl || 'https://api.minimaxi.com/v1', config.model)
      );
    } else if (config.provider === LLMProvider.Google) {
      // Google uses mock for now
      this.providers.set(
        LLMProvider.Google,
        new GoogleProvider(config.apiKey, config.model)
      );
    }

    this.currentProvider = config.provider;
  }

  async chat(messages: Message[]): Promise<string> {
    const provider = this.providers.get(this.currentProvider);
    if (!provider) {
      throw new Error(`Provider ${this.currentProvider} not initialized`);
    }
    return provider.chat(messages);
  }

  async generateCode(prompt: string): Promise<string> {
    const provider = this.providers.get(this.currentProvider);
    if (!provider) {
      throw new Error(`Provider ${this.currentProvider} not initialized`);
    }
    return provider.generateCode(prompt);
  }

  async analyze(content: string): Promise<string> {
    const provider = this.providers.get(this.currentProvider);
    if (!provider) {
      throw new Error(`Provider ${this.currentProvider} not initialized`);
    }
    return provider.analyze(content);
  }

  switchProvider(provider: LLMProvider): void {
    if (!this.providers.has(provider)) {
      throw new Error(`Provider ${provider} not available`);
    }
    this.currentProvider = provider;
  }

  getCurrentProvider(): LLMProvider {
    return this.currentProvider;
  }

  listProviders(): LLMProvider[] {
    return Array.from(this.providers.keys());
  }
}

// ============================================
// Factory Function
// ============================================

export function createLLMGateway(config: LLMConfig): LLMGateway {
  return new LLMGateway(config);
}