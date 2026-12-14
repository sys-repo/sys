import { describe, expect, it } from '../../../../-test.ts';
import { Ocr } from '../mod.ts';
import { ocrExecutables } from './u.fixture.generated.ts';

describe(`Pi: OCR extension / toPromptArgs`, () => {
  it('describes both admitted tools and the configured language policy', () => {
    const enabled = Ocr.toPromptArgs(Ocr.resolveExtensionPolicy({
      cwd: { invoked: '/work', root: '/work' },
      policy: Ocr.Resolve.policy({
        pdf: { enabled: true, languages: ['eng', 'deu'], defaultLanguage: 'deu' },
      }),
      executables: ocrExecutables(),
    }));
    expect(enabled[0]).to.eql('--append-system-prompt');
    expect(enabled[1]).to.contain('Runtime Tool Contract: ocr_pdf');
    expect(enabled[1]).to.contain('Runtime Tool Contract: inspect_pdf_page');
    expect(enabled[1]).to.contain('image reading is disabled');
    expect(enabled[1]).to.contain('optical character recognition (OCR)');
    expect(enabled[1]).to.contain('Bash is not an OCR fallback.');
    expect(enabled[1]).to.contain('Do not use `ocr_pdf` as a general PDF parser');
    expect(enabled[1]).to.contain('languages eng, deu');
    expect(enabled[1]).to.contain('default language deu');
  });
});
