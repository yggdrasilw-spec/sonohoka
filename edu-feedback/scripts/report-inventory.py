"""Write a reviewable coverage ledger from the inventory and browser results."""
from collections import Counter
import json
from inventory import DIR

EXCLUDED = {
    'app-1':'非公開リポジトリ。総合ページ上の旧リンクは404。',
    'app-43':'かけ算授業の配信管理画面。',
    'app-45':'コツコツの森の教師管理画面。',
    'app-46':'模擬店レジ。教材の学習用アプリの範囲外。',
    'app-64':'授業の先生支援ダッシュボード。',
    'app-86':'既存しりとり画像のレビュー管理。',
    'app-90':'学習者向けの手書きデータ収集画面。',
}
PENDING = {
    'app-47':'Firebase Hostingの算数レイド。非公開の配信元と既存DBを使用。専用の安全な統合プレビューが必要。',
    'app-48':'Firebase Hostingの潜水艦レース。先生・児童ルートと既存授業データを切り離した統合検証が必要。',
}
PRIVATE = ['app-85','app-122','app-123','app-124','app-125','app-126']
OTHER = {
    'revuelto':'車の3D表示。学習教材の対象外。',
    'tools':'DOM編集等の開発ツール。教材の対象外。',
    'tape-diagram':'独立したソース。公開入口はsonohoka側を計上。',
    'word-problem-lab':'独立したソース。公開入口はsonohoka側を計上。',
    'sonohoka/my_town.html':'my-townへの旧URL。リダイレクト先のみ計上。',
    'sonohoka/3nen_kakezan_hissan.html':'suji-ninshikiへの旧URL。リダイレクト先を計上。',
    'sonohoka/warizan_renshu_hint.html':'suji-ninshikiへの旧URL。リダイレクト先を計上。',
    'sonohoka/kakezan.html':'旧版候補。作品集のかけ算筆算はsuji-ninshikiを参照。',
    'sonohoka/hikizan.html':'旧練習版候補。作品集の現行導線外。',
    'sonohoka/hikizan_v1.2(20dama).html':'旧版の派生候補。作品集の現行導線外。',
    'sonohoka/my-town/source/original.html':'原本アーカイブ。',
    'sonohoka/phonics-lab/audio-candidates.html':'音声試聴・素材検査用。',
    'sonohoka/seikatsu-calendar/day.html':'同じカレンダー教材の日次画面。',
    'sonohoka/tokei_song.html':'時計教材の派生・音楽ページ。',
    'sonohoka/word-problem-lab/diagram':'文章題教材内で使う線分図の同梱コピー。',
    'sonohoka/sansuu_step.html':'起動案内。独立した公開教材の実行先は判断保留。',
}

def read(name):
    return json.loads((DIR/name).read_text(encoding='utf-8-sig'))

def main():
    portfolio = {p['portfolio']:p for p in read('portfolio-candidates.json')}
    placements = {p['portfolio']:p for p in read('placements.json')}
    apps = {p['appId']:p for p in read('apps.json')}
    tests = read('rollout-checks.json')
    rows=[]
    for key in sorted(portfolio | placements, key=lambda k:(not k.startswith('app-'), int(k[4:]) if k.startswith('app-') else k)):
        if key=='overview':
            continue
        plan=placements.get(key,{})
        candidate=portfolio.get(key,{}) | plan
        app_id=plan.get('appId','edu-'+key)
        app=apps.get(app_id)
        test=tests.get(app_id,{})
        if key in EXCLUDED:
            state,reason='excluded',EXCLUDED[key]
        elif app and test.get('passed'):
            state,reason='verified-local','3画面幅でボタンとモーダルの開閉を確認。'
        else:
            state,reason='held',PENDING.get(key,test.get('reason','公開元・入口または配置検証が未確定。'))
        rows.append({
            'candidate':key,'name':candidate.get('name'),'repository':candidate.get('repository'),
            'source':candidate.get('source',candidate.get('entry')),'url':candidate.get('url'),
            'appId':app_id if app else None,'status':state,'reason':reason,'released':False
        })
    rows.extend(dict(candidate=key,status='excluded',reason='非公開教材として作品集に紹介。公開リンクなし。',released=False) for key in PRIVATE)
    result={'candidateCounts':dict(Counter(row['status'] for row in rows)), 'entries':rows,'otherSourceEntries':OTHER}
    (DIR/'coverage.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print(result['candidateCounts'])

if __name__=='__main__':
    main()
