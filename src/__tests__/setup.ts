import '@testing-library/jest-dom';
import { beforeEach, vi } from 'vitest';
import { resetMockDb, clearSession } from '../api/mockDb';
import { setSimulatedFault } from '../api/client';

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  setSimulatedFault('none', false);
  clearSession();
  resetMockDb();
});

// Polyfill matchMedia / ResizeObserver for Recharts & jsdom
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as unknown as { ResizeObserver: typeof MockResizeObserver }).ResizeObserver = MockResizeObserver;
