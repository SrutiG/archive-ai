import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FeedbackModal from '../components/FeedbackModal';

afterEach(cleanup);

const renderModal = (props: Partial<React.ComponentProps<typeof FeedbackModal>> = {}) => {
  const onSubmit = vi.fn();
  const onClose = vi.fn();
  render(
    <FeedbackModal
      isOpen
      type="like"
      outfitItems={['Silk Blouse', 'Wool Trousers']}
      wornPieces={[]}
      apiUrl="http://api.test"
      onSubmit={onSubmit}
      onClose={onClose}
      {...props}
    />
  );
  return { onSubmit, onClose };
};

describe('FeedbackModal', () => {
  it('renders nothing while closed', () => {
    renderModal({ isOpen: false });

    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('shows the outfit and submits the typed feedback', async () => {
    const { onSubmit } = renderModal();

    screen.getByText('Silk Blouse + Wool Trousers');
    await userEvent.type(screen.getByRole('textbox'), 'Great colors');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledWith('Great colors', undefined);
  });

  it('adds tapped phrases to what is typed', async () => {
    const { onSubmit } = renderModal({ type: 'dislike' });

    await userEvent.type(screen.getByLabelText(/What was off/), 'The trousers are');
    await userEvent.click(screen.getByRole('button', { name: 'too plain' }));
    await userEvent.click(screen.getByRole('button', { name: 'too warm' }));
    await userEvent.click(screen.getByRole('button', { name: 'Submit Dislike' }));

    expect(onSubmit).toHaveBeenCalledWith('The trousers are too plain, too warm', undefined);
  });

  it('closes without submitting when cancelled', async () => {
    const { onSubmit, onClose } = renderModal({ type: 'dislike' });

    await userEvent.type(screen.getByRole('textbox'), 'Too casual');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('closes on Escape, but not when only something inside it was cancelled', () => {
    const { onClose } = renderModal();

    fireEvent(screen.getByRole('textbox'), new Event('cancel', { bubbles: true }));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent(screen.getByRole('dialog', { name: 'You like this outfit' }), new Event('cancel', { cancelable: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
