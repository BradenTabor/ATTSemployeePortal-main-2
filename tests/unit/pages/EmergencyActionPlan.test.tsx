/**
 * The plan shipped with fictional site data (names, phones, hospital, "enter
 * through the NORTH gate"). None of it may render until it is verified.
 */
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../../src/layouts/DashboardLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('../../../src/hooks/emergency/useCurrentLocation', () => ({
  useCurrentLocation: () => ({ liveLocation: null, status: 'error', refetch: vi.fn() }),
}));

import EmergencyActionPlan from '../../../src/pages/safety-officer/EmergencyActionPlan';
import config from '../../../src/config/emergency/sampleSiteConfig';

const FICTIONAL = /NORTH gate|Acme|Springfield|Riverdale|Memorial Medical|Torres|Jane Smith|Sarah Chen|Carlos|Flag Pole|555-0|available in this area/i;

describe('EmergencyActionPlan with unverified site data', () => {
  it('is still flagged as placeholder data', () => expect(config.siteDataVerified).toBe(false));

  it('keeps 911 and never shows fictional site details', () => {
    const { container } = render(<MemoryRouter><EmergencyActionPlan /></MemoryRouter>);
    expect(screen.getByRole('link', { name: /^call 911 emergency services immediately/i })).toHaveAttribute('href', 'tel:911');
    expect(container.innerHTML).not.toMatch(FICTIONAL);
    fireEvent.click(screen.getByRole('button', { name: /helping someone/i }));
    // Select every emergency type so all contact and hospital blocks would render.
    const types = within(screen.getByRole('region', { name: /emergency type selection/i })).getAllByRole('button');
    expect(types.length).toBeGreaterThan(3);
    types.forEach((b) => fireEvent.click(b));
    expect(container.textContent).toMatch(/Notify leadership/i);
    expect(container.innerHTML).not.toMatch(FICTIONAL);
  });
});
