import { describe, expect, it } from 'vitest';
import HomePage from './page';

describe('Web HomePage Scaffold', () => {
  it('renders home page component correctly', async () => {
    const component = await HomePage();
    expect(component).toBeDefined();
  });
});
