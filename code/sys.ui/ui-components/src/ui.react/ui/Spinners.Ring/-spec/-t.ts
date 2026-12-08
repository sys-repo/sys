import type { RingSpinner } from '../t.ts';

export type RingSampleProps = Pick<RingSpinner.Props, 'theme' | 'mode' | 'diameter' | 'thickness'>;
export type RingView = 'standalone' | 'paint' | 'comparison';
export type RingSample = RingView | 'track-only';

/** Type re-exports. */
export type * from '../../common.t.ts';

/**
 * Test, Spec types (internal).
 */
export type * from './-SPEC.Debug.tsx';
