import { describe, expect, it, type t } from '../../-test.ts';
import { Keyboard } from '../mod.ts';

describe('Keyboard.Is', () => {
  const Is = Keyboard.Is;
  const mac: t.UserAgent.Info = {
    os: { name: 'macOS' },
    is: {
      apple: true,
      macOS: true,
      iOS: false,
      iPad: false,
      iPhone: false,
      chromium: true,
      firefox: false,
    },
  };
  const windows: t.UserAgent.Info = {
    os: { name: 'Windows' },
    is: {
      apple: false,
      macOS: false,
      iOS: false,
      iPad: false,
      iPhone: false,
      chromium: true,
      firefox: false,
    },
  };
  const linux: t.UserAgent.Info = {
    os: { name: 'Linux' },
    is: {
      apple: false,
      macOS: false,
      iOS: false,
      iPad: false,
      iPhone: false,
      chromium: true,
      firefox: false,
    },
  };

  it('Is.command', () => {
    const a = Keyboard.Is.command();
    expect(a).to.be.false;

    const b = Keyboard.Is.command({ meta: true }, { ua: mac });
    const c = Keyboard.Is.command({ ctrl: true }, { ua: windows });
    const d = Keyboard.Is.command({ ctrl: true }, { ua: linux });
    expect(b).to.be.true;
    expect(c).to.be.true;
    expect(d).to.be.true;

    const e = Keyboard.Is.command({ ctrl: true }, { ua: mac });
    const f = Keyboard.Is.command({ meta: true }, { ua: windows });
    const g = Keyboard.Is.command({ meta: true }, { ua: linux });
    expect(e).to.be.false;
    expect(f).to.be.false;
    expect(g).to.be.false;

    // T:Keyboard.EventLike
    const h = Keyboard.Is.command({ key: 'c', modifiers: { meta: true } }, { ua: mac });
    const i = Keyboard.Is.command({ key: 'c', modifiers: { meta: true } }, { ua: windows });
    expect(h).to.be.true;
    expect(i).to.be.false;

    // T:Keyboard.NativeEventLike
    const j = Keyboard.Is.command({ metaKey: true }, { ua: mac });
    const k = Keyboard.Is.command({ metaKey: true }, { ua: windows });
    const l = Keyboard.Is.command({ ctrlKey: true }, { ua: windows });
    expect(j).to.be.true;
    expect(k).to.be.false;
    expect(l).to.be.true;
  });

  describe('Is.modified', () => {
    it('returns false when no modifiers or all are false', () => {
      expect(Is.modified()).to.be.false;
      expect(Is.modified({})).to.be.false;
      expect(Is.modified({ meta: false, ctrl: false, alt: false, shift: false })).to.be.false;
    });

    it('detects any single modifier key', () => {
      expect(Is.modified({ meta: true })).to.be.true;
      expect(Is.modified({ ctrl: true })).to.be.true;
      expect(Is.modified({ alt: true })).to.be.true;
      expect(Is.modified({ shift: true })).to.be.true;
    });

    it('detects multiple modifier keys pressed together', () => {
      expect(Is.modified({ meta: true, shift: true })).to.be.true;
      expect(Is.modified({ ctrl: true, alt: true })).to.be.true;
      expect(Is.modified({ meta: true, ctrl: true, alt: true, shift: true })).to.be.true;
    });

    it('takes keyboard event as input', () => {
      expect(Is.modified({ key: 'c', modifiers: { meta: true } })).to.be.true;
      expect(Is.modified({ key: 'c', modifiers: { meta: false } })).to.be.false;
    });
  });

  it('Is.copy requires the Copy key and the platform command modifier', () => {
    const command = { key: 'c', modifiers: { meta: true } };
    const control = { key: 'c', modifiers: { ctrl: true } };
    expect(Is.copy()).to.be.false;
    expect(Is.copy({ ...command, key: 'v' }, { ua: mac })).to.be.false;
    expect(Is.copy(command, { ua: mac })).to.be.true;
    expect(Is.copy(control, { ua: mac })).to.be.false;
    for (const ua of [windows, linux]) {
      expect(Is.copy(control, { ua })).to.be.true;
      expect(Is.copy(command, { ua })).to.be.false;
    }
  });

  it('Is.copy accepts Caps Lock but not Shift, regardless of letter case', () => {
    const command = { meta: true };
    const control = { ctrl: true };
    expect(Is.copy({ key: 'C', modifiers: command }, { ua: mac })).to.be.true;
    expect(Is.copy({ key: 'C', modifiers: control }, { ua: windows })).to.be.true;
    expect(Is.copy({ key: 'C', modifiers: control }, { ua: mac })).to.be.false;
    const shifted = { ...command, shift: true };
    expect(Is.copy({ key: 'C', modifiers: shifted }, { ua: mac })).to.be.false;
    expect(Is.copy({ key: 'c', modifiers: shifted }, { ua: mac })).to.be.false;
  });
});
