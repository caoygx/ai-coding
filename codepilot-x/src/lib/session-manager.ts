// ============================================
// Session Manager - Session Persistence & Recovery
// ============================================

import { writeFile, readFile, mkdir, readdir, unlink, stat } from 'fs/promises';
import { join, dirname } from 'path';
import { existsSync } from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { Message } from '../types/index.js';

// ============================================
// Session Types
// ============================================

export interface SessionMetadata {
  id: string;
  projectId?: string;
  projectName?: string;
  startTime: number;
  endTime?: number;
  lastActive: number;
  status: 'active' | 'completed' | 'interrupted';
  command: string;
  workingDirectory: string;
}

export interface SessionData {
  metadata: SessionMetadata;
  conversation: Message[];
  context?: {
    plan?: any;
    tasks?: any[];
    state?: Record<string, unknown>;
  };
}

export interface SessionSummary {
  id: string;
  startTime: number;
  lastActive: number;
  command: string;
  status: string;
  messageCount: number;
}

// ============================================
// Session Manager
// ============================================

export class SessionManager {
  private sessionsDir: string;
  private currentSession?: SessionData;

  constructor(sessionsDir: string = join(process.cwd(), '.codepilot', 'sessions')) {
    this.sessionsDir = sessionsDir;
  }

  // Initialize session directory
  async initialize(): Promise<void> {
    if (!existsSync(this.sessionsDir)) {
      await mkdir(this.sessionsDir, { recursive: true });
    }
  }

  // Start a new session
  async startSession(command: string, initialContext?: Record<string, unknown>): Promise<SessionData> {
    await this.initialize();

    const sessionId = uuidv4();
    const now = Date.now();

    const session: SessionData = {
      metadata: {
        id: sessionId,
        startTime: now,
        lastActive: now,
        status: 'active',
        command,
        workingDirectory: process.cwd()
      },
      conversation: [],
      context: initialContext
    };

    this.currentSession = session;
    await this.saveSession(session);

    return session;
  }

  // End the current session
  async endSession(status: 'completed' | 'interrupted' = 'completed'): Promise<void> {
    if (!this.currentSession) {
      return;
    }

    this.currentSession.metadata.endTime = Date.now();
    this.currentSession.metadata.lastActive = Date.now();
    this.currentSession.metadata.status = status;

    await this.saveSession(this.currentSession);
    this.currentSession = undefined;
  }

  // Save the current session
  async saveSession(session?: SessionData): Promise<void> {
    const sessionToSave = session || this.currentSession;
    if (!sessionToSave) {
      throw new Error('No session to save');
    }

    sessionToSave.metadata.lastActive = Date.now();

    const sessionFile = join(this.sessionsDir, `${sessionToSave.metadata.id}.json`);
    await writeFile(sessionFile, JSON.stringify(sessionToSave, null, 2), 'utf-8');
  }

  // Load a session by ID
  async loadSession(sessionId: string): Promise<SessionData> {
    const sessionFile = join(this.sessionsDir, `${sessionId}.json`);

    if (!existsSync(sessionFile)) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    const content = await readFile(sessionFile, 'utf-8');
    const session = JSON.parse(content) as SessionData;

    this.currentSession = session;
    return session;
  }

  // Get the current session
  getCurrentSession(): SessionData | undefined {
    return this.currentSession;
  }

  // Add a message to the current session
  async addMessage(message: Message): Promise<void> {
    if (!this.currentSession) {
      throw new Error('No active session');
    }

    this.currentSession.conversation.push(message);
    await this.saveSession();
  }

  // Update context
  async updateContext(context: Record<string, unknown>): Promise<void> {
    if (!this.currentSession) {
      throw new Error('No active session');
    }

    this.currentSession.context = {
      ...this.currentSession.context,
      ...context
    };
    await this.saveSession();
  }

  // List all sessions
  async listSessions(): Promise<SessionSummary[]> {
    await this.initialize();

    const files = await readdir(this.sessionsDir);
    const sessions: SessionSummary[] = [];

    for (const file of files) {
      if (file.endsWith('.json')) {
        try {
          const sessionFile = join(this.sessionsDir, file);
          const content = await readFile(sessionFile, 'utf-8');
          const session = JSON.parse(content) as SessionData;

          sessions.push({
            id: session.metadata.id,
            startTime: session.metadata.startTime,
            lastActive: session.metadata.lastActive,
            command: session.metadata.command,
            status: session.metadata.status,
            messageCount: session.conversation.length
          });
        } catch {
          // Skip invalid files
        }
      }
    }

    // Sort by last active (newest first)
    return sessions.sort((a, b) => b.lastActive - a.lastActive);
  }

  // Get the most recent session
  async getLastSession(): Promise<SessionData | null> {
    const sessions = await this.listSessions();

    if (sessions.length === 0) {
      return null;
    }

    return this.loadSession(sessions[0].id);
  }

  // Resume a session
  async resumeSession(sessionId: string): Promise<SessionData> {
    const session = await this.loadSession(sessionId);

    // Update metadata
    session.metadata.status = 'active';
    session.metadata.lastActive = Date.now();

    await this.saveSession(session);
    return session;
  }

  // Delete a session
  async deleteSession(sessionId: string): Promise<void> {
    const sessionFile = join(this.sessionsDir, `${sessionId}.json`);

    if (existsSync(sessionFile)) {
      await unlink(sessionFile);
    }

    if (this.currentSession?.metadata.id === sessionId) {
      this.currentSession = undefined;
    }
  }

  // Delete all sessions
  async clearAllSessions(): Promise<void> {
    const sessions = await this.listSessions();

    for (const session of sessions) {
      await this.deleteSession(session.id);
    }
  }

  // Clean up old sessions (older than specified days)
  async cleanupOldSessions(daysOld: number = 7): Promise<number> {
    const sessions = await this.listSessions();
    const cutoffTime = Date.now() - (daysOld * 24 * 60 * 60 * 1000);

    let deletedCount = 0;

    for (const session of sessions) {
      if (session.lastActive < cutoffTime) {
        await this.deleteSession(session.id);
        deletedCount++;
      }
    }

    return deletedCount;
  }

  // Get session statistics
  async getStats(): Promise<{
    total: number;
    active: number;
    completed: number;
    interrupted: number;
    totalMessages: number;
  }> {
    const sessions = await this.listSessions();

    const stats = {
      total: sessions.length,
      active: 0,
      completed: 0,
      interrupted: 0,
      totalMessages: 0
    };

    for (const session of sessions) {
      if (session.status === 'active') stats.active++;
      else if (session.status === 'completed') stats.completed++;
      else if (session.status === 'interrupted') stats.interrupted++;

      stats.totalMessages += session.messageCount;
    }

    return stats;
  }

  // Export session to file
  async exportSession(sessionId: string, exportPath: string): Promise<void> {
    const session = await this.loadSession(sessionId);

    const exportDir = dirname(exportPath);
    if (!existsSync(exportDir)) {
      await mkdir(exportDir, { recursive: true });
    }

    await writeFile(exportPath, JSON.stringify(session, null, 2), 'utf-8');
  }

  // Import session from file
  async importSession(importPath: string): Promise<SessionData> {
    if (!existsSync(importPath)) {
      throw new Error(`File not found: ${importPath}`);
    }

    const content = await readFile(importPath, 'utf-8');
    const session = JSON.parse(content) as SessionData;

    // Generate new ID to avoid conflicts
    session.metadata.id = uuidv4();
    session.metadata.startTime = Date.now();
    session.metadata.lastActive = Date.now();
    session.metadata.status = 'active';

    await this.saveSession(session);
    this.currentSession = session;

    return session;
  }

  // Search sessions by command or content
  async searchSessions(query: string): Promise<SessionSummary[]> {
    const sessions = await this.listSessions();
    const lowerQuery = query.toLowerCase();

    return sessions.filter(session => {
      return session.command.toLowerCase().includes(lowerQuery);
    });
  }
}

// ============================================
// Session Manager Factory
// ============================================

let defaultManager: SessionManager | null = null;

export function getSessionManager(): SessionManager {
  if (!defaultManager) {
    defaultManager = new SessionManager();
  }
  return defaultManager;
}

export function createSessionManager(sessionsDir?: string): SessionManager {
  return new SessionManager(sessionsDir);
}
