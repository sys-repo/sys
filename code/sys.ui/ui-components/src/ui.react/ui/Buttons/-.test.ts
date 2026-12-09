import { Button } from '@sys/ui-components/react/button';
import { Buttons } from '@sys/ui-components/react/buttons';
import { describe, expect, it } from '../../-test.ts';
import { CopyButton } from '../Buttons.Copy/mod.ts';
import { DisclosureButton } from '../Buttons.Disclosure/mod.ts';
import { IconButtons } from '../Buttons.Icons/mod.ts';
import { Switch } from '../Buttons.Switch/mod.ts';

describe('Lib: Buttons', () => {
  it('API', () => {
    expect(Buttons.Icons).to.equal(IconButtons);
    expect(Buttons.Button.Default).to.equal(Button);
    expect(Buttons.Copy).to.equal(CopyButton.UI);
    expect(Button).not.to.have.property('Copy');
    expect(Buttons.Disclosure).to.equal(DisclosureButton.UI);
    expect(Buttons.Switch).to.equal(Switch);
  });
});
