import { describe, it, expect, beforeEach } from 'vitest';
import { AgentMessageBus } from '../src/core/agent-system.js';
import { AgentRole, MessageType } from '../src/types/index.js';

describe('AgentMessageBus', () => {
  let messageBus: AgentMessageBus;

  beforeEach(() => {
    messageBus = new AgentMessageBus();
  });

  it('should subscribe to messages', async () => {
    const received: string[] = [];

    messageBus.subscribe(
      AgentRole.Architect,
      [MessageType.Task],
      (msg) => { received.push(msg.content); }
    );

    await messageBus.publish({
      id: '1',
      timestamp: Date.now(),
      from: AgentRole.Coder,
      to: AgentRole.Architect,
      type: MessageType.Task,
      content: 'Test message'
    });

    expect(received).toContain('Test message');
  });

  it('should handle broadcast messages', async () => {
    const received: string[] = [];

    messageBus.subscribe(
      AgentRole.Architect,
      [MessageType.Broadcast],
      (msg) => { received.push(msg.content); }
    );
    messageBus.subscribe(
      AgentRole.Coder,
      [MessageType.Broadcast],
      (msg) => { received.push(msg.content); }
    );

    await messageBus.publish({
      id: '1',
      timestamp: Date.now(),
      from: AgentRole.Reviewer,
      to: 'broadcast',
      type: MessageType.Broadcast,
      content: 'Broadcast message'
    });

    expect(received.length).toBe(2);
    expect(received).toContain('Broadcast message');
  });

  it('should not deliver to unsubscribed agents', async () => {
    const received: string[] = [];

    messageBus.subscribe(
      AgentRole.Architect,
      [MessageType.Task],
      (msg) => { received.push(msg.content); }
    );

    await messageBus.publish({
      id: '1',
      timestamp: Date.now(),
      from: AgentRole.Coder,
      to: AgentRole.Reviewer,
      type: MessageType.Task,
      content: 'Should not receive'
    });

    expect(received).toHaveLength(0);
  });
});