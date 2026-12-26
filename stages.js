"use strict";

const express = require("express");

const router = express.Router();
const api = express.Router();
const stageApi = express.Router();
const stagePages = express.Router();
const gamePath = "/games";
const confidenceLevels = ["得意", "普通", "苦手"];

const sampleGame = {
  id: 1,
  name: "スプラトゥーン3",
  rules: ["ナワバリバトル", "ガチエリア", "ガチヤグラ", "ガチホコバトル", "ガチアサリ"],
  // ステージ名・ルール名の出典: スプラトゥーン3 公式サイト（任天堂）。メモは入力例。
  stages: [
    { id: 1, stageName: "ゴンズイ地区", rule: "ナワバリバトル", confidence: "普通", strategyMemo: "次は味方と進む方向を確認してから中央に向かう。" },
    { id: 2, stageName: "ユノハナ大渓谷", rule: "ナワバリバトル", confidence: "苦手", strategyMemo: "中央で押されたときに、どこまで下がるかを次の試合で考える。" },
    { id: 3, stageName: "ヤガラ市場", rule: "ナワバリバトル", confidence: "普通", strategyMemo: "終了前にマップを開いて、塗り残しを確認する。" },
    { id: 4, stageName: "マテガイ放水路", rule: "ガチホコバトル", confidence: "苦手", strategyMemo: "味方の位置を確認し、進む方向を決めてからホコを運ぶ。" },
    { id: 5, stageName: "ナメロウ金属", rule: "ガチエリア", confidence: "普通", strategyMemo: "エリアの周りを塗り、味方と同じタイミングで入り直す。" },
    { id: 6, stageName: "チョウザメ造船", rule: "ガチヤグラ", confidence: "得意", strategyMemo: "味方がヤグラに乗ったら、前方の相手を確認して進む場所を作る。" },
    { id: 7, stageName: "マンタマリア号", rule: "ガチヤグラ", confidence: "普通", strategyMemo: "ヤグラが止まったときは、先に周囲を塗って味方の足場を作る。" },
    { id: 8, stageName: "スメーシーワールド", rule: "ガチヤグラ", confidence: "苦手", strategyMemo: "人数が減ったら追いかけすぎず、味方が戻ってからヤグラを止めに行く。" },
    { id: 9, stageName: "海女美術大学", rule: "ガチアサリ", confidence: "得意", strategyMemo: "アサリを集めながら、味方がどちらから攻めるかを確認する。" },
    { id: 10, stageName: "ナンプラー遺跡", rule: "ガチホコバトル", confidence: "普通", strategyMemo: "ホコを持つ前に進む方向を確認し、味方より先に飛び出さない。" },
    { id: 11, stageName: "タカアシ経済特区", rule: "ガチエリア", confidence: "苦手", strategyMemo: "エリアを取り返すときは、一人で入らず味方の復帰を待つ。" },
    { id: 12, stageName: "クサヤ温泉", rule: "ガチエリア", confidence: "普通", strategyMemo: "エリアを取った後は、相手がどこから戻ってくるかを確認する。" },
  ],
};
const games = [sampleGame];
let nextGameId = 2;
let nextStageId = sampleGame.stages.length + 1;

function parseId(value) {
  const id = Number(value);
  return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(id) ? id : null;
}

function resolveGame(value) {
  const id = parseId(value);
  if (id === null) return { status: 400, message: "ゲームのIDは1以上の整数で指定してください。" };
  const game = games.find((item) => item.id === id);
  if (!game) return { status: 404, message: "指定されたゲームが見つかりません。" };
  return { game };
}

function readStage(body, rules) {
  if (!body || Array.isArray(body) || typeof body !== "object") {
    return { error: "攻略メモをJSONで入力してください。" };
  }
  if (typeof body.stageName !== "string" || body.stageName.trim() === "") {
    return { error: "ステージ名を入力してください。" };
  }
  const rule = body.rule === undefined ? "" : body.rule;
  if (typeof rule !== "string") return { error: "ルールは文字列で入力してください。" };
  if (rules && !rules.includes(rule)) return { error: "ルールを選んでください。" };
  if (!confidenceLevels.includes(body.confidence)) return { error: "得意度を選んでください。" };

  const memo = body.strategyMemo === undefined ? "" : body.strategyMemo;
  if (typeof memo !== "string") return { error: "攻略メモは文字列で入力してください。" };
  return {
    fields: {
      stageName: body.stageName.trim(),
      rule: rule.trim(),
      confidence: body.confidence,
      strategyMemo: memo.trim(),
    },
  };
}

function useSampleGame(req, res, next) {
  res.locals.game = sampleGame;
  next();
}

function gameSummary({ id, name }) {
  return { id, name };
}

function readGameName(value) {
  const name = typeof value === "string" ? value.trim() : "";
  if (!name || name.length > 120) {
    return { status: 400, message: "ゲーム名を1〜120文字で入力してください。" };
  }
  if (games.some((game) => game.name === name)) {
    return { status: 409, message: "同じ名前のゲームが登録されています。" };
  }
  return { name };
}

function addGame(name) {
  const game = { id: nextGameId, name, stages: [] };
  nextGameId += 1;
  games.push(game);
  return game;
}

function addStage(game, fields) {
  const stage = { id: nextStageId, ...fields };
  nextStageId += 1;
  game.stages.push(stage);
  return stage;
}

function removeStage(game, stage) {
  const stages = game.stages;
  stages.splice(stages.indexOf(stage), 1);
}

const gameApiPaths = [gamePath, "/stages"];
api.use(gameApiPaths, express.json({ limit: "32kb" }));

api.param("gameId", (req, res, next, value) => {
  const { game, status, message } = resolveGame(value);
  if (!game) return res.status(status).json({ message });
  res.locals.game = game;
  next();
});

api.get(gamePath, (req, res) => res.json(games.map(gameSummary)));
api.get(`${gamePath}/:gameId`, (req, res) => res.json(gameSummary(res.locals.game)));

api.post(gamePath, (req, res) => {
  const { name, status, message } = readGameName(req.body?.name);
  if (message) return res.status(status).json({ message });
  const game = addGame(name);
  res.location(`/api${gamePath}/${game.id}`).status(201).json(gameSummary(game));
});

stageApi.param("id", (req, res, next, value) => {
  const id = parseId(value);
  if (id === null) return res.status(400).json({ message: "メモのIDは1以上の整数で指定してください。" });
  const stage = res.locals.game.stages.find((item) => item.id === id);
  if (!stage) return res.status(404).json({ message: "指定されたメモが見つかりません。" });
  res.locals.stage = stage;
  next();
});

stageApi.get("/", (req, res) => res.json(res.locals.game.stages));
stageApi.get("/:id", (req, res) => res.json(res.locals.stage));

stageApi.post("/", (req, res) => {
  const game = res.locals.game;
  const { fields, error } = readStage(req.body, game.rules);
  if (error) return res.status(400).json({ message: error });
  const stage = addStage(game, fields);
  res.location(`${req.baseUrl}/${stage.id}`).status(201).json(stage);
});

stageApi.put("/:id", (req, res) => {
  const { fields, error } = readStage(req.body, res.locals.game.rules);
  if (error) return res.status(400).json({ message: error });
  res.json(Object.assign(res.locals.stage, fields));
});

stageApi.delete("/:id", (req, res) => {
  removeStage(res.locals.game, res.locals.stage);
  res.status(204).end();
});

api.use(`${gamePath}/:gameId/stages`, stageApi);
api.use("/stages", useSampleGame, stageApi);
api.use(gameApiPaths, (req, res) => res.status(404).json({ message: "指定されたURLが見つかりません。" }));
api.use(gameApiPaths, (error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status === 400) return res.status(400).json({ message: "入力データのJSON形式が正しくありません。" });
  if (error.status === 413) return res.status(413).json({ message: "入力が長すぎます。短くしてから保存してください。" });
  if (error.status === 415) return res.status(415).json({ message: "未対応の入力形式です。" });
  console.error(error);
  res.status(500).json({ message: "処理中にエラーが発生しました。" });
});

function renderGames(res, screen, title, message = "", name = "") {
  return res.render("games", { screen, title, gamePath, games, message, name });
}

function renderStage(req, res, screen, title, data = null, message = "") {
  const game = res.locals.game;
  return res.render("stages", {
    screen, title, data, message, gamePath, game, stagePath: req.baseUrl,
    confidenceLevels,
  });
}

function stageForPage(req, res) {
  const id = parseId(req.params.id);
  if (id === null) {
    renderStage(req, res.status(400), "error", "メモを開けません", null, "メモのIDが正しくありません。");
    return null;
  }
  const stage = res.locals.game.stages.find((item) => item.id === id);
  if (!stage) {
    renderStage(req, res.status(404), "error", "メモを開けません", null, "指定されたメモが見つかりません。");
  }
  return stage;
}

function renderSelectedStage(req, res, screen, title) {
  const stage = stageForPage(req, res);
  if (stage) renderStage(req, res, screen, title, stage);
}

function saveStageForm(req, res, stage = null) {
  const game = res.locals.game;
  const data = { ...req.body, id: stage?.id };
  const { fields, error } = readStage(data, game.rules);
  if (error) {
    const screen = stage ? "edit" : "new";
    const title = stage ? "攻略メモを編集" : "攻略メモを追加";
    return renderStage(req, res.status(400), screen, title, data, error);
  }
  if (stage) {
    Object.assign(stage, fields);
    return res.redirect(303, `${req.baseUrl}/${stage.id}`);
  }
  addStage(game, fields);
  res.redirect(303, req.baseUrl);
}

stagePages.get("/", (req, res) => renderStage(req, res, "list", "ステージ一覧", res.locals.game.stages));
stagePages.get("/new", (req, res) => renderStage(req, res, "new", "攻略メモを追加"));
stagePages.post("/", (req, res) => saveStageForm(req, res));
stagePages.get("/:id/edit", (req, res) => renderSelectedStage(req, res, "edit", "攻略メモを編集"));
stagePages.post("/:id/update", (req, res) => {
  const stage = stageForPage(req, res);
  if (stage) saveStageForm(req, res, stage);
});
stagePages.get("/:id/delete", (req, res) => renderSelectedStage(req, res, "delete", "攻略メモを削除する"));
stagePages.post("/:id/delete", (req, res) => {
  const stage = stageForPage(req, res);
  if (!stage) return;
  removeStage(res.locals.game, stage);
  res.redirect(303, req.baseUrl);
});
stagePages.get("/:id", (req, res) => {
  const stage = stageForPage(req, res);
  if (stage) {
    res.render("stages_detail", {
      title: "攻略メモの詳細",
      data: stage,
      game: res.locals.game,
      gamePath,
      stagePath: req.baseUrl,
    });
  }
});
stagePages.use((req, res) => renderStage(req, res.status(404), "error", "ページが見つかりません", null, "ステージ一覧から開き直してください。"));

router.use("/api", api);
router.param("gameId", (req, res, next, value) => {
  const { game, status, message } = resolveGame(value);
  if (!game) return renderGames(res.status(status), "error", "ゲームを開けません", message);
  res.locals.game = game;
  next();
});

router.get(gamePath, (req, res) => renderGames(res, "list", "ゲーム一覧"));
router.get(`${gamePath}/new`, (req, res) => renderGames(res, "new", "ゲームを追加"));
router.post(gamePath, (req, res) => {
  const value = req.body?.name;
  const { name, status, message } = readGameName(value);
  if (message) {
    return renderGames(res.status(status), "new", "ゲームを追加", message, typeof value === "string" ? value : "");
  }
  addGame(name);
  res.redirect(303, gamePath);
});
router.use(`${gamePath}/:gameId/stages`, stagePages);
router.use("/stages", useSampleGame, stagePages);

module.exports = router;
