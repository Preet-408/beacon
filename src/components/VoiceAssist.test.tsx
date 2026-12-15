import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { VoiceAssist } from './VoiceAssist';

describe('VoiceAssist kiosk chrome', () => {
  it('hides the command keyboard button and renders nothing without speech recognition when showKeyboard is false', () => {
    const { container } = render(
      <VoiceAssist
        placement="sidebar-left"
        getClient={() => null}
        onNavigate={vi.fn()}
        onRefreshChores={vi.fn()}
        showKeyboard={false}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Type a command' })).not.toBeInTheDocument();
    expect(container.firstChild).toBeNull();
  });

  it('shows the command keyboard button when showKeyboard is enabled', () => {
    render(
      <VoiceAssist
        placement="sidebar-left"
        getClient={() => null}
        onNavigate={vi.fn()}
        onRefreshChores={vi.fn()}
        showKeyboard={true}
      />,
    );
    expect(screen.getByRole('button', { name: 'Type a command' })).toBeInTheDocument();
  });
});
