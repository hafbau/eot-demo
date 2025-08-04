// Learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom'

// Mock crypto for Node.js environment
if (typeof window === 'undefined') {
  const crypto = require('crypto')
  global.crypto = {
    randomUUID: () => crypto.randomUUID(),
    getRandomValues: (arr) => crypto.randomBytes(arr.length),
  }
}

// Mock TransformStream for Node.js environment
if (typeof TransformStream === 'undefined') {
  global.TransformStream = class TransformStream {
    constructor() {
      this.readable = {
        getReader: () => ({
          read: async () => ({ done: true, value: undefined }),
          releaseLock: () => {},
        }),
      }
      this.writable = {
        getWriter: () => ({
          write: async () => {},
          close: async () => {},
          releaseLock: () => {},
        }),
      }
    }
  }
}

// Mock console methods to reduce noise during tests
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}

// Set test environment
process.env.NODE_ENV = 'test'