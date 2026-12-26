# ゲームのステージ攻略メモ管理 開発者向け仕様書

ゲームを登録し,ゲームごとにステージの攻略メモを管理する.初期データはスプラトゥーン3の12件の攻略メモとする.

画面とフォーム送信の共通ルールは[共通仕様](spec.md)に記載する.

## ゲームの一覧と登録

ゲーム一覧は `/games`,ゲームの追加フォームは `/games/new` で開く.登録フォームは `POST /games` で送信し,成功するとゲーム一覧に戻る.一覧でゲーム名を選ぶと,そのゲームのステージ一覧へ進む.

| HTTPメソッド | URL | 処理 |
| --- | --- | --- |
| `GET` | `/api/games` | 登録したゲームのIDと名前の一覧を `200` で返す |
| `GET` | `/api/games/:gameId` | 指定したゲームのIDと名前を `200` で返す |
| `POST` | `/api/games` | `name` を受け取り,採番したIDと名前を `201` で返す |

ゲームのAPIが返す項目は整数IDの `id` とゲーム名の `name` とする.ゲーム名は前後の空白を除いて1〜120文字とする.形式が不正な場合は `400`,同じ名前が登録済みの場合は `409` を返す.

## 攻略メモのデータ構造

１件のデータは,選んだゲームのステージについての攻略メモを表す.ステージ名,ルール,得意度を一覧に表示し,詳細で攻略メモを表示する.ゲームごとにメモの配列を持ち,URLの `:gameId` で対象のゲームを指定する.追加したゲームのメモ一覧は０件から始まる.

| 項目 | 型 | 内容・入力条件 |
| --- | --- | --- |
| `id` | 整数 | 攻略メモに付けるID.サーバーで割り当てる |
| `stageName` | 文字列 | ステージ名.必須 |
| `rule` | 文字列 | スプラトゥーン3では `ナワバリバトル`・`ガチエリア`・`ガチヤグラ`・`ガチホコバトル`・`ガチアサリ` のいずれか.追加したゲームでは自由入力とし,省略時は空文字列 |
| `confidence` | 文字列 | 自分の得意度.`得意`・`普通`・`苦手` のいずれか |
| `strategyMemo` | 文字列 | 攻略方法や注意点.省略時は空文字列 |

## 攻略メモの画面

各画面は `GET` で開く.EJSがサーバー内のデータを読み取り,一覧と詳細のHTMLを返す.詳細画面で「削除」を選ぶと,対象を示した確認ページを開く.

| 画面 | URL | 開き方 |
| --- | --- | --- |
| 一覧 | `/games/:gameId/stages` | 一覧URLを開く |
| 詳細 | `/games/:gameId/stages/:id` | 一覧のステージ名を選ぶ |
| 追加 | `/games/:gameId/stages/new` | 一覧の「メモを追加」を選ぶ |
| 編集 | `/games/:gameId/stages/:id/edit` | 詳細の「編集」を選ぶ |
| 削除確認 | `/games/:gameId/stages/:id/delete` | 詳細の「削除」を選ぶ |

| フォームの操作 | 送信先 | 成功後 |
| --- | --- | --- |
| 登録 | `POST /games/:gameId/stages` | 一覧に戻る |
| 保存 | `POST /games/:gameId/stages/:id/update` | 同じデータの詳細に戻る |
| 削除を確定 | `POST /games/:gameId/stages/:id/delete` | 一覧に戻る |

ゲームを選んでからメモの一覧に進む.ゲームごとに同じステージ名があっても,選択中のゲームのメモだけを扱うためである.

入力エラーのときは内容を保持し,同じフォームに理由を表示する.

```mermaid
stateDiagram-v2
    state "ステージ一覧" as List
    state "詳細" as Detail
    state "追加フォーム" as New
    state "編集フォーム" as Edit
    state "削除確認" as Confirm
    state "ゲーム一覧" as Games
    state "ゲーム追加" as NewGame
    [*] --> Games
    Games --> NewGame: ゲームを追加
    NewGame --> Games: 登録または取消
    Games --> List: ゲーム名を選ぶ
    List --> Games: ゲーム一覧へ戻る
    List --> Detail: ステージ名を選ぶ
    Detail --> Edit: 編集
    Edit --> Detail: 保存または取消
    Detail --> List: 一覧へ戻る
    List --> New: メモを追加
    New --> List: 登録または取消
    Detail --> Confirm: 削除
    Confirm --> List: 削除を確定
    Confirm --> Detail: 取消
```

## 攻略メモのREST API

追加と更新の本文はJSONオブジェクトとする.新規IDはサーバーが割り当て,更新時はURLで指定したIDを保持する.

| メソッド | URL | 処理と結果 |
| --- | --- | --- |
| `GET` | `/api/games/:gameId/stages` | 対象ゲームのメモ一覧を登録順に並べた結果をJSON配列で返す.`200` |
| `GET` | `/api/games/:gameId/stages/:id` | IDに対応する攻略メモ１件を返す.`200` |
| `POST` | `/api/games/:gameId/stages` | 入力を検証して追加し,登録した攻略メモを返す.`201` |
| `PUT` | `/api/games/:gameId/stages/:id` | 入力を検証して既存の攻略メモを更新し,更新結果を返す.`200` |
| `DELETE` | `/api/games/:gameId/stages/:id` | 対象の攻略メモを削除する.`204`,本文なし |

追加の応答で `Location` に新しい攻略メモのAPIパスを返す.IDや入力値が不正な場合は `400`,対象が存在しない場合は `404` を返す.エラー本文は `message` に理由を含むJSONとする.

既存の `/stages` と `/api/stages` でも,初期データのスプラトゥーン3の一覧と攻略メモを操作できる.

## 実装と初期データ

[stages.js](stages.js) が画面とAPIのルートを扱う.ゲームの一覧と登録は [games.ejs](views/games.ejs),攻略メモの一覧と各フォームは [stages.ejs](views/stages.ejs),攻略メモの詳細は [stages_detail.ejs](views/stages_detail.ejs) で描画する.ゲームと攻略メモはサーバー内の配列に保存し,再起動で初期状態に戻る.

初期データのステージ名とルール名は任天堂のサイトを参照した.攻略メモは入力例とする. [ナワバリバトル](https://www.nintendo.com/jp/switch/av5ja/battle-nawabari/index.html) · [バンカラマッチ](https://www.nintendo.com/jp/switch/av5ja/battle-bankara/index.html) · [ガチキング決定戦](https://www.nintendo.com/jp/bankara-king/index.html)
