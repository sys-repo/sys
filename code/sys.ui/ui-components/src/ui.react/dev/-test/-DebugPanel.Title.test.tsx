import { Dev } from '@sys/ui-components/react/dev';
import { afterAll, beforeAll, describe, DomMock, expect, it, TestReact } from '../../-test.ts';

describe('@sys/ui-components/react/dev: Dev.DebugPanel.Title', () => {
  DomMock.init({ beforeAll, afterAll });

  it('renders plain titles without an empty detail region', async () => {
    using res = await TestReact.render(
      <>
        <Dev.DebugPanel.Title>Samples</Dev.DebugPanel.Title>
        <Dev.DebugPanel.Title detail={false}>Stream</Dev.DebugPanel.Title>
        <Dev.DebugPanel.Title detail={0}>Events</Dev.DebugPanel.Title>
      </>,
    );
    const [samples, stream, events] = res.container.children;
    expect([...samples.children].map((el) => el.textContent)).to.eql(['Samples']);
    expect([...stream.children].map((el) => el.textContent)).to.eql(['Stream']);
    expect([...events.children].map((el) => el.textContent)).to.eql(['Events', '0']);
    expect(samples.ownerDocument.defaultView!.getComputedStyle(samples).marginBottom).to.eql('4px');
  });

  it('keeps rich children together and lays out detail separately', async () => {
    using res = await TestReact.render(
      <Dev.DebugPanel.Title detail={<small>(Simulated)</small>} style={{ marginBottom: 0 }}>
        Property <em>States</em>
      </Dev.DebugPanel.Title>,
    );
    const title = res.container.firstElementChild!;
    const [content, detail] = title.children;
    expect(title.children.length).to.eql(2);
    expect(content.textContent).to.eql('Property States');
    expect(content.querySelector('em')?.textContent).to.eql('States');
    expect(detail.querySelector('small')?.textContent).to.eql('(Simulated)');
    const style = title.ownerDocument.defaultView!.getComputedStyle(title);
    expect(style.display).to.eql('flex');
    expect(style.justifyContent).to.eql('space-between');
    expect(style.marginBottom).to.eql('0px');
  });
});
