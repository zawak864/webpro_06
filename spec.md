# 開発者向け仕様書 共通仕様

３システムの構成,データの扱い,画面とAPIの共通仕様を示す.各システムのデータ構造とリソースの詳細は以下に記載する.

- [ゲームのステージ攻略メモ管理](spec_game.md)
- [スポーツの試合管理](spec_sport.md)
- [中央線の駅管理](spec_train.md)

起動方法と動作環境は[管理者向け仕様書](admin.md)に記載する.

## 共通仕様

### 実装の構成

`app-report.js` でExpressのサーバーを起動する.一覧・詳細とフォームのHTMLをEJSで生成する.一覧と詳細のHTMLはサーバー内の配列からデータを読み取って描画する.

追加・更新・削除はHTMLフォームから `POST` で送る.画面用のURLでExpressの `express.urlencoded()` を使ってフォームの入力を読み取り,`req.body` を使って検証する.成功時はサーバーが `303` を返し,一覧または詳細に移動する.

各システムの画面とAPIのルートを別ファイルにまとめるため,Expressの `Router` を使う.同じデータを取得・変更できるREST APIでは,入力と応答にJSONを使う.長い駅名などが狭い画面でも収まるよう,CSSの `overflow-wrap` で文字列を折り返す.

### ページ遷移

３システムでデータの一覧から詳細へ進む.詳細へ進むときは,一覧にあるステージ名・対戦カード・駅名のいずれかをクリックする.ゲームでは攻略メモをタイトルごとに分けて管理するため,先にゲームを選ぶ.

```mermaid
stateDiagram-v2
    state "一覧" as List
    state "詳細" as Detail
    state "追加フォーム" as New
    state "編集フォーム" as Edit
    state "削除の確認" as Confirm

    [*] --> List
    List --> Detail: 一覧で項目をクリック
    List --> New: 追加をクリック
    New --> List: 保存成功または取消
    Detail --> Edit: 編集をクリック
    Edit --> Detail: 保存成功または取消
    Detail --> Confirm: 削除をクリック
    Confirm --> List: 削除成功
    Confirm --> Detail: 取消
    Detail --> List: 一覧へ戻る
```

追加や編集で入力に誤りがあれば,同じフォームに理由を表示し,入力済みの値を残す.削除を取り消した場合はデータを保持する.

### 画面のURL

各画面は `GET` で開く.詳細で「削除」を選ぶと,対象を示した確認ページに移動する.データの変更はフォームを送信したときに行う.

| システム | 一覧のURL |
| --- | --- |
| ゲームの攻略メモ | `/games/:gameId/stages` |
| スポーツ | `/matches` |
| 中央線 | `/chuo/stations` |

| 操作 | 一覧のURLに続けるパス | メソッド |
| --- | --- | --- |
| 詳細を開く | `/:id` | `GET` |
| 追加フォームを開く | `/new` | `GET` |
| 登録する | 一覧のURLと同じ | `POST` |
| 編集フォームを開く | `/:id/edit` | `GET` |
| 更新する | `/:id/update` | `POST` |
| 削除を確認する | `/:id/delete` | `GET` |
| 削除を実行する | `/:id/delete` | `POST` |

### JSONのREST API

URLに含まれる `:id` は各データに付けた整数IDとする.`:gameId` はゲームの整数IDとする.APIは入力と応答にJSONを使う.データはシステムごとにサーバー内の配列に保存する.IDは登録時にサーバーで割り当て,編集時も同じIDを使う.サーバーを再起動すると配列への追加・変更・削除は初期状態に戻る.

| 操作 | HTTPメソッド | ゲーム | スポーツ | 中央線 |
| --- | --- | --- | --- | --- |
| 一覧を取得 | `GET` | `/api/games/:gameId/stages` | `/api/matches` | `/api/chuo/stations` |
| １件を取得 | `GET` | `/api/games/:gameId/stages/:id` | `/api/matches/:id` | `/api/chuo/stations/:id` |
| 追加 | `POST` | `/api/games/:gameId/stages` | `/api/matches` | `/api/chuo/stations` |
| 更新 | `PUT` | `/api/games/:gameId/stages/:id` | `/api/matches/:id` | `/api/chuo/stations/:id` |
| 削除 | `DELETE` | `/api/games/:gameId/stages/:id` | `/api/matches/:id` | `/api/chuo/stations/:id` |

| 操作 | 受け取るデータと処理 | 成功時 |
| --- | --- | --- |
| 一覧を取得 | 対象の一覧データを取得する.０件の場合は空の配列を返す | `200` と配列 |
| １件を取得 | `:id` に一致する１件を取得する | `200` と対象データ |
| 追加 | JSONを受け取り,入力を確認して採番し,配列に追加する | `201` と追加したデータ |
| 更新 | `:id` とJSONを受け取り,入力を確認して対象データを書き換える | `200` と更新したデータ |
| 削除 | `:id` に一致する１件を配列から削除する | `204`,本文なし |

IDや入力値の形式に誤りがある場合は `400`,指定したIDに該当するデータがない場合は `404` を返す.エラー時は `message` に理由を含むJSONを返す.
