import { describe, expect, it } from 'vitest';
import HomePage from './page.js';

describe('Web HomePage Scaffold', () => {
  it('renders home page component correctly', () => {
    const component = HomePage();
    expect(component).toBeDefined();
    expect(component.type).toBe('main');
  });
});
