import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Navigation from '../components/Navigation';

vi.mock('../contexts/UserContext', () => ({ useUser: () => ({ currentUser: { name: 'Ana' }, signOut: vi.fn() }) }));

afterEach(cleanup);

describe('the menu on phones', () => {
  const isOpen = () => screen.getByRole('button', { name: 'Menu' }).getAttribute('aria-expanded');

  it.each([
    ['its button', () => userEvent.click(screen.getByRole('button', { name: 'Menu' }))],
    ['Escape', () => userEvent.keyboard('{Escape}')],
    ['a link', () => userEvent.click(screen.getByRole('link', { name: 'Outfits' }))],
  ])('says whether it is open, and closes with %s', async (_, close) => {
    render(<MemoryRouter><Navigation /></MemoryRouter>);
    expect(isOpen()).toBe('false');
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }));
    expect(isOpen()).toBe('true');
    await close();
    expect(isOpen()).toBe('false');
  });
});
