import { describe, expect, it } from '../../../../-test.ts';
import { sequenceToTimecode } from '../u.sequence.normalize.toTimecode.ts';

describe('sequenceToTimecode', () => {
  it('lowers video clips and their timestamps in authored order', () => {
    const result = sequenceToTimecode(
      [
        { slug: 'crdt:other' },
        { pause: '2s' },
        { image: 'poster.png', timestamps: { '00:00': { title: 'Poster' } } },
        { video: '  ', timestamps: { '00:00': { title: 'No source' } } },
        {
          video: '  intro.webm  ',
          timestamps: {
            ' 1:02:03.4 ': { pause: ' 1.25S ', text: { tagline: 'Chapter one' } },
            '00:60': { title: 'Invalid timestamp' },
            '00:00': { pause: '3m', image: 'poster.png' },
          },
        },
        { video: 'outro.webm', timestamps: { '00:01.02': { pause: '0s' } } },
      ],
      { docid: 'crdt:lesson', yamlPath: ['slug'] },
    );

    expect(result.timecode).to.eql([{ src: 'intro.webm' }, { src: 'outro.webm' }]);
    expect(result.beats).to.eql([
      {
        src: { ref: 'intro.webm', time: 3_723_400 },
        pause: 1_250,
        payload: { text: { tagline: 'Chapter one' } },
      },
      {
        src: { ref: 'intro.webm', time: 0 },
        pause: undefined,
        payload: { image: 'poster.png' },
      },
      { src: { ref: 'outro.webm', time: 1_020 }, pause: 0, payload: {} },
    ]);
    expect(result.meta).to.eql({ docid: 'crdt:lesson', path: { yaml: ['slug'] } });
  });
});
