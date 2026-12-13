export interface LogPayload {
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
  requestId?: string;
  timestamp: string;
  data?: Record<string, unknown>;
}

export class Logger {
  private format(level: LogPayload['level'], message: string, data?: Record<string, unknown>, requestId?: string): string {
    const payload: LogPayload = {
      level,
      message,
      requestId,
      timestamp: new Date().toISOString(),
      ...(data ? { data } : {}),
    };
    return JSON.stringify(payload);
  }

  info(message: string, data?: Record<string, unknown>, requestId?: string): void {
    console.log(this.format('info', message, data, requestId));
  }

  warn(message: string, data?: Record<string, unknown>, requestId?: string): void {
    console.warn(this.format('warn', message, data, requestId));
  }

  error(message: string, data?: Record<string, unknown>, requestId?: string): void {
    console.error(this.format('error', message, data, requestId));
  }

  debug(message: string, data?: Record<string, unknown>, requestId?: string): void {
    if (process.env.LOG_LEVEL === 'debug') {
      console.debug(this.format('debug', message, data, requestId));
    }
  }
}

export const logger = new Logger();
