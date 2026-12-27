import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { WardrobeItem } from '../App';
import { MultiSelectAutocomplete, SingleSelectAutocomplete } from '../components/AttributeAutocomplete';
import BrandAutocomplete from '../components/BrandAutocomplete';
import ItemAutocomplete from '../components/ItemAutocomplete';
import { wardrobeItem } from './fakeServer';

afterEach(cleanup);

const COLORS = ['Black', 'Blue', 'Red'].map(label => ({ value: label.toLowerCase(), label }));
const ITEMS = [
  wardrobeItem('1', 'Silk Blouse', 'Tops'),
  wardrobeItem('2', 'Brown Sandals', 'Shoes'),
  wardrobeItem('3', 'Brown Belt', 'Accessories'),
] as WardrobeItem[];

const input = () => document.querySelector<HTMLInputElement>('input')!;
const chosen = () =>
  screen.queryAllByRole('button', { name: /^Remove / }).map(button => button.getAttribute('aria-label')!.slice(7));

describe('choosing colors', () => {
  const Colors = ({ start = [] as string[] }) => {
    const [values, setValues] = useState(start);
    return <MultiSelectAutocomplete label="Colors" options={COLORS} values={values} onChange={setValues} />;
  };

  it('offers what matches and is not chosen yet', async () => {
    render(<Colors />);
    await userEvent.type(input(), 'bl');
    expect(screen.queryByText('Red')).toBeNull();
    await userEvent.click(screen.getByText('Blue'));
    expect(chosen()).toEqual(['Blue']);
    expect(input().value).toBe('');

    await userEvent.type(input(), 'bl');
    screen.getByText('Black');
    expect(screen.getAllByText('Blue')).toHaveLength(1);
  });

  it('removes a color with its button, and the last one with Backspace', async () => {
    render(<Colors start={['black', 'blue', 'red']} />);
    await userEvent.click(screen.getByRole('button', { name: 'Remove Black' }));
    expect(chosen()).toEqual(['Blue', 'Red']);
    await userEvent.type(input(), '{Backspace}');
    expect(chosen()).toEqual(['Blue']);
  });

  it('says when nothing matches', async () => {
    render(<Colors />);
    await userEvent.type(input(), 'plaid');
    screen.getByText('No matches');
  });
});

describe('choosing one fit', () => {
  const Fit = ({ start = '' }) => {
    const [value, setValue] = useState(start);
    return (
      <>
        <SingleSelectAutocomplete label="Fit" options={COLORS} value={value} onChange={setValue} />
        <p>Saved: {value || 'nothing'}</p>
      </>
    );
  };

  it('chooses, and clears', async () => {
    render(<Fit />);
    await userEvent.type(input(), 'blu');
    await userEvent.click(screen.getByText('Blue'));
    screen.getByText('Saved: blue');
    expect(input().value).toBe('Blue');

    await userEvent.click(screen.getByRole('button', { name: 'Clear Fit' }));
    screen.getByText('Saved: nothing');
    expect(input().value).toBe('');
  });

  it('shows a saved value that is not in the list', () => {
    render(<Fit start="Equipment" />);
    expect(input().value).toBe('Equipment');
  });
});

describe('choosing brands', () => {
  const Brands = () => {
    const [brands, setBrands] = useState(['COS']);
    return <BrandAutocomplete id="brands" selectedBrands={brands} onBrandsChange={setBrands} />;
  };

  it('adds the first match with Enter, and removes a brand', async () => {
    render(<Brands />);
    await userEvent.type(input(), 'rick{Enter}');
    expect(chosen()).toEqual(['COS', 'Rick Owens']);
    expect(input().value).toBe('');
    await userEvent.click(screen.getByRole('button', { name: 'Remove COS' }));
    expect(chosen()).toEqual(['Rick Owens']);
  });
});

describe('choosing items', () => {
  const Items = () => {
    const [selected, setSelected] = useState<WardrobeItem[]>([]);
    return (
      <ItemAutocomplete
        id="items" items={ITEMS} selectedItems={selected} onItemsChange={setSelected} maxItems={2} apiUrl=""
      />
    );
  };

  it('shows the whole wardrobe at once, and stops at the maximum', async () => {
    render(<Items />);
    await userEvent.click(input());
    await userEvent.click(screen.getByText('Silk Blouse'));
    await userEvent.type(input(), 'brown{Enter}');
    expect(chosen()).toEqual(['Silk Blouse', 'Brown Sandals']);
    expect(input().disabled).toBe(true);
    expect(input().placeholder).toBe('Maximum 2 items selected');

    await userEvent.click(screen.getByRole('button', { name: 'Remove Silk Blouse' }));
    expect(input().disabled).toBe(false);
  });
});
