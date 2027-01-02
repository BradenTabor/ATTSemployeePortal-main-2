/**
 * Understory atmosphere regression tests.
 *
 * The fixed WebGL field must never mount on phones/coarse pointers: iOS Safari
 * composited the non-premultiplied canvas as an opaque #00A1FF sheet behind the
 * shell. The CSS linework is the phone fallback.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { Understory } from '../../../src/components/canopy/Understory';
import { getDeviceCapabilities } from '../../../src/lib/mobilePerf';

vi.mock('../../../src/lib/mobilePerf', () => ({
  getDeviceCapabilities: vi.fn(),
}));

vi.mock('../../../src/components/canopy/UnderstoryGL', () => ({
  default: () => <canvas data-testid="understory-gl" />,
}));

const caps = (over: Record<string, unknown> = {}) => ({
  isMobile: false,
  isLowEnd: false,
  prefersReducedMotion: false,
  deviceMemory: 8,
  hardwareConcurrency: 8,
  ...over,
});

describe('Understory', () => {
  beforeEach(() => {
    vi.mocked(getDeviceCapabilities).mockReset();
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('hover: hover'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    );
  });

  it('uses the CSS fallback on mobile devices (no WebGL canvas)', () => {
    vi.mocked(getDeviceCapabilities).mockReturnValue(caps({ isMobile: true }) as never);
    render(<Understory fixed />);
    expect(screen.queryByTestId('understory-gl')).not.toBeInTheDocument();
  });

  it('still mounts the WebGL field on capable desktop pointers', async () => {
    vi.mocked(getDeviceCapabilities).mockReturnValue(caps() as never);
    render(<Understory fixed />);
    await waitFor(() => expect(screen.getByTestId('understory-gl')).toBeInTheDocument());
  });
});
