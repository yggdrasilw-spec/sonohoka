"""Apply the individually reviewed placement plan to its public registry."""
import json
import subprocess
from pathlib import Path
from inventory import DIR, OWNER, ROOT
from integrate import ID

def read(file):
    return json.loads((DIR/file).read_text(encoding='utf-8-sig'))

def main():
    plan = read('placements.json')
    previous = {row['appId']:row for row in read('apps.json')}
    candidates = {row['portfolio']:row for row in read('portfolio-candidates.json')}
    live = read('live-checks.json')
    armed = []
    for item in plan:
        row = candidates.get(item['portfolio'],{}) | item
        repo = row['repository']
        root = ROOT if repo == 'sonohoka' else ROOT.parent/'edu-feedback-sources'/repo
        if row.get('integration') in ('excluded','held') or not row.get('anchor'):
            continue
        if not live.get(row['url'],{}).get('status') == 200 and not row.get('approvedPending'):
            print('HOLD live check',row['portfolio'])
            continue
        path = row.get('source',row.get('entry'))
        if not (root/path).is_file():
            print('HOLD missing local entry',row['portfolio'],path)
            continue
        id = row.get('appId') or ('edu-' + row['portfolio'])
        if not ID.fullmatch(id):
            raise ValueError(id)
        armed.append({
            'appId':id, 'name':row['name'], 'repository':repo, 'source':path,
            'url':row['url'], 'anchor':row['anchor'],
            **({'placement':row['placement']} if 'placement' in row else {}),
            **{key:row[key] for key in ('compact','dynamicTarget','regression','mirror','qaStart','iconOnly','dialogMount','existingPanel') if key in row},
            'version':previous[id]['version'] if id in previous and 'version' in previous[id] else
                subprocess.run(['git','-C',str(root),'log','-1','--format=%h','--',path],
                               capture_output=True,check=True,text=True).stdout.strip(),
            'integration':'staged'
        })
    if len(set(r['appId'] for r in armed)) != len(armed):
        raise ValueError('Repeated app ID in placement plan')
    (DIR/'apps.json').write_text(json.dumps(armed,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(f'{len(armed)} entries staged in registry')

if __name__ == '__main__':
    main()
