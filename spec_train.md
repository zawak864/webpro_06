# 中央線の駅管理 開発者向け仕様書

１件のデータは中央線の１駅を表す.一覧では駅コードと駅名を並び順に表示する.詳細では乗換路線と駅のメモも表示する.初期データは中央線の東京駅から高尾駅までの24駅とする.

画面とフォーム送信の共通ルールは[共通仕様](spec.md)に記載する.

## データ構造

| 項目 | 型 | 内容・入力条件 |
| --- | --- | --- |
| `id` | 整数 | 駅に付けるID.サーバーで割り当てる |
| `stationCode` | 文字列 | 駅コード.未設定なら空文字列 |
| `stationName` | 文字列 | 駅名.必須 |
| `stationOrder` | 整数 | 一覧での並び順.１以上の整数.必須 |
| `transferLines` | 文字列 | 乗換路線.複数ある場合は読点で区切る.省略時は空文字列 |
| `note` | 文字列 | 駅についてのメモ.省略時は空文字列 |

## 画面とページ遷移

各画面は `GET` で開く.EJSがサーバー内のデータを読み取り,一覧と詳細のHTMLを返す.詳細画面で「削除」を選ぶと,対象を示した確認ページを開く.

| 画面 | URL | 開き方 |
| --- | --- | --- |
| 一覧 | `/chuo/stations` | 一覧URLを開く |
| 詳細 | `/chuo/stations/:id` | 一覧の駅名を選ぶ |
| 追加 | `/chuo/stations/new` | 一覧の「駅を追加」を選ぶ |
| 編集 | `/chuo/stations/:id/edit` | 詳細の「編集」を選ぶ |
| 削除確認 | `/chuo/stations/:id/delete` | 詳細の「削除」を選ぶ |

| フォームの操作 | 送信先 | 成功後 |
| --- | --- | --- |
| 登録 | `POST /chuo/stations` | 一覧に戻る |
| 保存 | `POST /chuo/stations/:id/update` | 同じデータの詳細に戻る |
| 削除を確定 | `POST /chuo/stations/:id/delete` | 一覧に戻る |

入力エラーのときは内容を保持し,同じフォームに理由を表示する.

```mermaid
stateDiagram-v2
    state "駅一覧" as List
    state "詳細" as Detail
    state "追加フォーム" as New
    state "編集フォーム" as Edit
    state "削除確認" as Confirm
    [*] --> List
    List --> Detail: 駅名を選ぶ
    Detail --> Edit: 編集
    Edit --> Detail: 保存または取消
    Detail --> List: 一覧へ戻る
    List --> New: 駅を追加
    New --> List: 登録または取消
    Detail --> Confirm: 削除
    Confirm --> List: 削除を確定
    Confirm --> Detail: 取消
```

## REST API

追加と更新の本文はJSONオブジェクトとする.新規IDはサーバーが割り当て,更新時はURLで指定したIDを保持する.

| メソッド | URL | 処理と結果 |
| --- | --- | --- |
| `GET` | `/api/chuo/stations` | 並び順の昇順に並べた駅一覧をJSON配列で返す.`200` |
| `GET` | `/api/chuo/stations/:id` | IDに対応する駅１件を返す.`200` |
| `POST` | `/api/chuo/stations` | 入力を検証して追加し,登録した駅を返す.`201` |
| `PUT` | `/api/chuo/stations/:id` | 入力を検証して既存の駅を更新し,更新結果を返す.`200` |
| `DELETE` | `/api/chuo/stations/:id` | 対象の駅を削除する.`204`,本文なし |

追加の応答で `Location` に新しい駅のAPIパスを返す.IDや入力値が不正な場合は `400`,対象が存在しない場合は `404` を返す.エラー本文は `message` に理由を含むJSONとする.

並び順が同じ駅はIDの昇順とする.並び順に０以下の値や小数を指定すると `400` を返す.

## 実装と初期データ

[chuo-stations.js](chuo-stations.js) が中央線の画面とAPIのルートを扱う.一覧と各フォームは [chuo.ejs](views/chuo.ejs),駅の詳細は [chuo_detail.ejs](views/chuo_detail.ejs) で描画する.駅のデータはサーバー内の配列に保存し,再起動で初期状態に戻る.

駅名と駅番号の出典はJR東日本の資料とする.乗換路線は各社の公開情報から一部を収録した.

- JR東日本 [駅ナンバリング（４ページ）](https://www.jreast.co.jp/press/2016/20160402.pdf#page=4)・[東京近郊路線図](https://www.jreast.co.jp/map/pdf/map_tokyo.pdf)
- 東京メトロ [中野駅](https://www.tokyometro.jp/station/nakano/index.html)・[荻窪駅](https://www.tokyometro.jp/station/ogikubo/index.html)
- 西武鉄道 [武蔵境駅](https://www.seiburailway.jp/railway/station/musashi-sakai/)・[国分寺駅](https://www.seiburailway.jp/railway/station/kokubunji/)
- 京王電鉄 [吉祥寺駅](https://www.keio.co.jp/train/station/in17_kichijoji/)・[高尾駅](https://www.keio.co.jp/train/station/ko52_takao/)
