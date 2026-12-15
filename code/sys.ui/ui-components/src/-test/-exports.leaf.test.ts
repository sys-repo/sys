import { describe, expect, it, Obj } from '../-test.ts';
import { FocusStyle } from '../m.style/m.FocusStyle/mod.ts';

type LeafContract = {
  readonly path: string;
  readonly names: readonly string[];
};

/** Keep the consumer contract independent of the package export map. */
const reactLeaves: readonly LeafContract[] = [
  // Controls and presentation
  { path: 'action-probe', names: ['ActionProbe'] },
  { path: 'anchor', names: ['A', 'Anchor'] },
  { path: 'bullet', names: ['Bullet'] },
  { path: 'bullet-list', names: ['BulletList'] },
  { path: 'button', names: ['Button', 'Buttons'] },
  { path: 'buttons/icons', names: ['IconButtons'] },
  { path: 'buttons/switch', names: ['Switch', 'SwitchTheme'] },
  { path: 'chip', names: ['Chip'] },
  { path: 'cropmarks', names: ['Cropmarks'] },
  { path: 'error-boundary', names: ['ErrorBoundary'] },
  { path: 'fade-element', names: ['FadeElement'] },
  { path: 'icon', names: ['Icon'] },
  { path: 'icon-swatches', names: ['IconSwatches'] },
  { path: 'iframe', names: ['IFrame'] },
  { path: 'image/svg', names: ['Svg'] },
  { path: 'preload', names: ['Preload'] },
  { path: 'sheet', names: ['Sheet'] },
  { path: 'slider', names: ['Slider'] },
  { path: 'splash', names: ['Splash'] },
  { path: 'spinners', names: ['Spinners'] },
  { path: 'spinners/bar', names: ['BarSpinner'] },
  { path: 'spinners/circular', names: ['CircularSpinner'] },
  { path: 'spinners/ring', names: ['RingSpinner'] },
  { path: 'text', names: ['Text'] },

  // Content
  { path: 'admonition', names: ['Admonition'] },
  { path: 'event', names: ['EventsView'] },
  { path: 'http-origin', names: ['HttpOrigin'] },
  { path: 'key-value', names: ['KeyValue'] },
  { path: 'object-view', names: ['ObjectView'] },
  { path: 'path-view', names: ['PathView'] },
  { path: 'prose', names: ['Prose'] },
  { path: 'tree-view', names: ['TreeView'] },
  { path: 'tree-view/index', names: ['IndexTreeView'] },

  // Layout
  { path: 'layout/center-column', names: ['CenterColumn'] },
  { path: 'layout/rect-grid', names: ['RectGrid'] },
  { path: 'layout/split-pane', names: ['SplitPane'] },
  { path: 'layout/tabs', names: ['Tabs'] },
  { path: 'layout/tree-host', names: ['TreeHost'] },

  // Media
  { path: 'media', names: ['Media'] },
  {
    path: 'media/recorder/dev',
    names: ['ExternalLink', 'RecorderHookView', 'StatefulDeviceList'],
  },
  { path: 'media/timecode/playback-driver', names: ['Dev', 'PlaybackDriver'] },
  { path: 'player', names: ['Player'] },
  { path: 'player/youtube', names: ['YouTube'] },
  { path: 'vimeo-background', names: ['VimeoBackground'] },
];

describe('@sys/ui-components package exports', () => {
  describe('root boundaries', () => {
    it('the package root and /react share pkg as their only export', async () => {
      const [root, react] = await Promise.all([
        import('@sys/ui-components'),
        import('@sys/ui-components/react'),
      ]);

      expect(Obj.keys(root)).to.eql(['pkg']);
      expect(Obj.keys(react)).to.eql(['pkg']);
      expect(root.pkg).to.equal(react.pkg);
    });

    it('/t has no runtime exports', async () => {
      const types = await import('@sys/ui-components/t');
      expect(Obj.keys(types)).to.eql([]);
    });
  });

  describe('React components require the /react prefix', () => {
    for (const { path, names } of reactLeaves) {
      it(`/react/${path} → ${names.join(', ')}`, async () => {
        await expectExports(`@sys/ui-components/react/${path}`, names);
        expect(() => import.meta.resolve(`@sys/ui-components/${path}`)).to.throw(TypeError, path);
      });
    }
  });

  describe('opt-in support leaves', () => {
    it('/style/focus exports the shared FocusStyle object', async () => {
      const { FocusStyle: exported } = await import('@sys/ui-components/style/focus');
      expect(exported).to.equal(FocusStyle);
    });

    it('/react/dev exports Dev and /specs exports Specs', async () => {
      await Promise.all([
        expectExports('@sys/ui-components/react/dev', ['Dev']),
        expectExports('@sys/ui-components/specs', ['Specs']),
      ]);
    });

    it('/fonts exports the font families and bundle hook', async () => {
      await expectExports('@sys/ui-components/fonts', [
        'ETBook',
        'Fonts',
        'SourceSans3',
        'useFontBundle',
      ]);
    });
  });
});

async function expectExports(specifier: string, names: readonly string[]) {
  const m = await import(specifier);
  expect(Obj.keys(m), specifier).to.include.members([...names]);
}
