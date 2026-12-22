import { describe, expect, it } from '../../-test.ts';
import { UserHas } from '../../m.Events/mod.ts';
import { Event } from '../m.Dom.Event.ts';
import { Interactive } from '../m.Dom.Interactive.ts';
import { Dom } from '../mod.ts';

describe('Dom', () => {
  it('API', () => {
    expect(Dom.Event).to.equal(Event);
    expect(Dom.Interactive).to.equal(Interactive);
    expect(Dom.UserHas).to.equal(UserHas);
  });
});
