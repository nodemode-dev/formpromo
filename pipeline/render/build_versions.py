import csv, json
import fpconfig
rows = list(csv.DictReader(open(f'{fpconfig.DELIVER}/music-beds/all_versions_shot_timings.csv')))
out = {}
for r in rows:
    key = f"{r['cut']}__{r['track']}"
    if key not in out:
        bed = json.load(open(f'{fpconfig.AUDIO}/beds/{key}.json'))
        out[key] = dict(cut=r['cut'], track=r['track'], frames=bed['frames'], bpm=bed['bpm'],
                        markers={k: round(v * 30) for k, v in bed['markers'].items()}, shots=[])
    out[key]['shots'].append(dict(id=r['shot'], start=int(r['start_frame']), frames=int(r['frames'])))
for k, v in out.items():
    end = v['shots'][-1]['start'] + v['shots'][-1]['frames']
    assert end == v['frames'], (k, end, v['frames'])
    for a, b in zip(v['shots'], v['shots'][1:]):
        assert a['start'] + a['frames'] == b['start'], (k, a, b)
open('data/versions.js', 'w').write('window.VERSIONS=' + json.dumps(out) + ';\n')
print(len(out), 'versions ok')
