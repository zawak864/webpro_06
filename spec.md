# 開発者向け仕様書 共通仕様

３システムの構成,データの扱い,画面とAPIの共通仕様を示す.各システムのデータ構造とリソースの詳細は以下に記載する.

- [ゲームのステージ攻略メモ管理](spec_game.md)
- [スポーツの試合管理](spec_sport.md)
- [中央線の駅管理](spec_train.md)

起動方法と動作環境は[管理者向け仕様書](admin.md)に記載する.

## 共通仕様

### 実装の構成

`app-report.js` でExpressのサーバーを起動する.一覧・詳細とフォームのHTMLをEJSで生成する.一覧と詳細のHTMLはサーバー内の配列からデータを読み取って描画する.

追加・更新・削除の画面では `public/report/app.js` がブラウザの `fetch` を使ってJSONのREST APIを呼び出す.取得したエラーの理由を入力中のフォームに表示できる.削除の確認にはHTMLの `dialog` 要素を使い,詳細画面上で対象を確認してから処理を実行する.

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

各画面は `GET` で開き,追加・更新・削除のデータ処理は次の節のAPIで行う.削除の確認は詳細画面上で行う.

| システム | 一覧 | 詳細 | 追加フォーム | 編集フォーム |
| --- | --- | --- | --- | --- |
| ゲームの攻略メモ | `/games/:gameId/stages` | `/games/:gameId/stages/:id` | `/games/:gameId/stages/new` | `/games/:gameId/stages/:id/edit` |
| スポーツ | `/matches` | `/matches/:id` | `/matches/new` | `/matches/:id/edit` |
| 中央線 | `/chuo/stations` | `/chuo/stations/:id` | `/chuo/stations/new` | `/chuo/stations/:id/edit` |

### APIのHTTPメソッドとリソース名

URLに含まれる `:id` は各データに付けた整数IDとする.`:gameId` はゲームの整数IDとする.APIは入力と応答にJSONを使う.データはシステムごとにサーバー内の配列に保存する.IDは登録時にサーバーで割り当て,編集時も同じIDを使う.サーバーを再起動すると配列への追加・変更・削除は初期状態に戻る.

| 操作 | HTTPメソッド | ゲーム | スポーツ | 中央線 |
| --- | --- | --- | --- | --- |
| 一覧を取得 | `GET` | `/api/games/:gameId/stages` | `/api/matches` | `/api/chuo/stations` |
| １件を取得 | `GET` | `/api/games/:gameId/stages/:id` | `/api/matches/:id` | `/api/chuo/stations/:id` |
| 追加 | `POST` | `/api/games/:gameId/stages` | `/api/matches` | `/api/chuo/stations` |
| 更新 | `PUT` | `/api/games/:gameId/stages/:id` | `/api/matches/:id` | `/api/chuo/stations/:id` |
| 削除 | `DELETE` | `/api/games/:gameId/stages/:id` | `/api/matches/:id` | `/api/chuo/stations/:id` |

| 操作 | 受け取るデータと処理 | 成功時 | 画面での動作 |
| --- | --- | --- | --- |
| 一覧を取得 | 対象の一覧データを取得する.０件の場合は空の配列を返す | `200` と配列 | 一覧画面に対応する |
| １件を取得 | `:id` に一致する１件を取得する | `200` と対象データ | 詳細画面と編集フォームに対応する |
| 追加 | フォームの全項目を受け取り,入力を確認して採番し,配列に追加する | `201` と追加したデータ | 一覧へ戻る |
| 更新 | `:id` とフォームの全項目を受け取り,入力を確認して対象データを書き換える | `200` と更新したデータ | 同じ項目の詳細へ戻る |
| 削除 | `:id` に一致する１件を配列から削除する | `204`,本文なし | 一覧へ戻る |

IDや入力値の形式に誤りがある場合は `400`,指定したIDに該当するデータがない場合は `404` を返す.エラー時の本文には画面に表示するメッセージを含める.
