// @vitest-environment jsdom
import React, { useState } from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Lightbox from '../components/common/Lightbox';

function Host() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>فتح</button>
      <Lightbox isOpen={open} images={[{ url: '/a.jpg', alt: 'أ' }, { url: '/b.jpg', alt: 'ب' }]} initialIndex={0} onClose={() => setOpen(false)} />
    </>
  );
}

describe('Lightbox focus management (R21)', () => {
  it('moves focus in, keeps Tab inside, and returns focus to the opener', async () => {
    render(<Host />);
    const opener = screen.getByText('فتح');
    opener.focus();
    fireEvent.click(opener);
    const dialog = await screen.findByRole('dialog');
    await new Promise((r) => setTimeout(r, 20));
    expect(dialog.contains(document.activeElement)).toBe(true);
    const focusables = dialog.querySelectorAll('button');
    focusables[focusables.length - 1].focus();
    fireEvent.keyDown(document.activeElement, { key: 'Tab' });
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(focusables[0]);
    fireEvent.keyDown(window, { key: 'Escape' });
    await new Promise((r) => setTimeout(r, 20));
    expect(document.activeElement).toBe(opener);
  });
});
