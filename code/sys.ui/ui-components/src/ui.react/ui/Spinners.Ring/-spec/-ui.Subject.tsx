import { RingSpinner } from '../mod.ts';
import type { t } from './common.ts';
import { Comparison, CustomPaint } from './-ui.Comparison.tsx';

type Props = t.RingSampleProps & { view: t.RingView };

/** Render the selected subject; only the comparison owns a multi-example stage. */
export function Subject({ view, ...props }: Props) {
  switch (view) {
    case 'standalone':
      return <RingSpinner.UI {...props} />;
    case 'paint':
      return <CustomPaint {...props} />;
    case 'comparison':
      return <Comparison theme={props.theme} mode={props.mode} />;
  }
}
