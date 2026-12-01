"""Park failed placements without editing the original classroom checkout."""
import argparse
import json
import subprocess
from inventory import DIR,ROOT

def load(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))

def save(path,data):
    path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('reports',nargs='+')
    parser.add_argument('--scope',choices=['sonohoka','external'])
    args=parser.parse_args()
    evidence={}
    for name in args.reports:
        evidence.update(load(ROOT.parent/name))
    plan=load(DIR/'placements.json')
    by_id={row.get('appId','edu-'+row['portfolio']):row for row in plan}
    apps=load(DIR/'apps.json')
    prior=load(DIR/'rollout-checks.json') if (DIR/'rollout-checks.json').exists() else {}
    for app in apps:
        if args.scope and (app['repository']=='sonohoka') != (args.scope=='sonohoka'):
            continue
        app_id=app['appId']
        if app_id not in evidence:
            continue
        outcome=evidence[app_id]
        row=by_id[app_id]
        if outcome['passed']:
            row['regression']='passed'
            prior[app_id] = {'passed':True,'viewports':['390×844','1366×768','844×390']}
            continue
        row['integration']='held'
        row.pop('regression',None)
        short=outcome.get('details','').splitlines()[0]
        prior[app_id] = {'passed':False,'reason':short,'viewport':outcome.get('viewport')}
        root=ROOT if app['repository']=='sonohoka' else ROOT.parent/'edu-feedback-sources'/app['repository']
        for file in [app['source'],app.get('mirror')]:
            if not file or not (root/file).exists():
                continue
            original=subprocess.check_output(['git','-C',str(root),'show',f'HEAD:{file}'])
            (root/file).write_bytes(original)
    save(DIR/'placements.json',plan)
    save(DIR/'rollout-checks.json',prior)

if __name__=='__main__':
    main()
