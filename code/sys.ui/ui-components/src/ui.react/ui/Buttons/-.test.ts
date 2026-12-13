import { Button, Buttons } from '@sys/ui-components/react/button';
import { IconButtons } from '@sys/ui-components/react/buttons/icons';
import { Switch } from '@sys/ui-components/react/buttons/switch';
import { describe, expect, it } from '../../-test.ts';
import { Button as Primitive } from '../Button/mod.ts';
import { CopyButton } from '../Buttons.Copy/mod.ts';
import { DisclosureButton } from '../Buttons.Disclosure/mod.ts';

describe('Lib: Buttons', () => {
  it('the button entry exports the callable primitive and the control family', () => {
    expect(Button).to.equal(Primitive);
    expect(Button).not.to.have.property('Copy');
    expect(Buttons).not.to.have.property('Button');
    expect(Buttons.Copy).to.equal(CopyButton);
    expect(Buttons.Disclosure).to.equal(DisclosureButton.UI);
    expect(Buttons.Icons).to.equal(IconButtons);
    expect(Buttons.Switch).to.equal(Switch);
  });
});
