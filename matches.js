"use strict";

const express = require("express");

const router = express.Router();
const api = express.Router();
const matchPath = "/matches";
const apiPath = `/api${matchPath}`;

// 初期データは架空の試合。
const matches = [
  { id: 1, sport: "サッカー", matchDate: "2026-12-18", teamA: "チームA", teamB: "チームB", venue: "", scoreA: 2, scoreB: 1, status: "終了" },
  { id: 2, sport: "バスケットボール", matchDate: "2026-12-22", teamA: "チームC", teamB: "チームD", venue: "", scoreA: null, scoreB: null, status: "予定" },
  { id: 3, sport: "ハンドボール", matchDate: "2026-12-24", teamA: "チームE", teamB: "チームF", venue: "第1体育館", scoreA: 24, scoreB: 22, status: "終了" },
  { id: 4, sport: "バレーボール", matchDate: "2026-12-29", teamA: "チームG", teamB: "チームH", venue: "第2体育館", scoreA: null, scoreB: null, status: "予定" },
];
let nextId = matches.length + 1;

function listMatches() {
  return [...matches].sort((a, b) => a.matchDate.localeCompare(b.matchDate) || a.id - b.id);
}

function parseMatchId(value) {
  const id = Number(value);
  return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(id) ? id : null;
}

function findMatch(id) {
  return matches.find((match) => match.id === id);
}

function validMatchDate(value) {
  if (typeof value !== "string" || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function readMatch(body) {
  if (!body || Array.isArray(body) || typeof body !== "object") {
    return { error: "試合情報をJSONで入力してください。" };
  }
  const fields = {};
  for (const [name, label] of Object.entries({ sport: "競技名", teamA: "チームA", teamB: "チームB" })) {
    if (typeof body[name] !== "string" || body[name].trim() === "") {
      return { error: `${label}を入力してください。` };
    }
    fields[name] = body[name].trim();
  }
  if (!validMatchDate(body.matchDate)) {
    return { error: "実在する試合日をYYYY-MM-DDの形式で入力してください。" };
  }
  if (body.status !== "予定" && body.status !== "終了") {
    return { error: "状態は「予定」または「終了」を選んでください。" };
  }
  const venue = body.venue === undefined ? "" : body.venue;
  if (typeof venue !== "string") return { error: "会場は文字列で入力してください。" };

  const { matchDate, status } = body;
  let scoreA = null;
  let scoreB = null;
  if (status === "終了") {
    ({ scoreA, scoreB } = body);
    if (![scoreA, scoreB].every((score) => Number.isSafeInteger(score) && score >= 0)) {
      return { error: "終了した試合には、両チームの得点を0以上の整数で入力してください。" };
    }
  }
  return { fields: { ...fields, matchDate, status, venue: venue.trim(), scoreA, scoreB } };
}

function addMatch(fields) {
  const match = { id: nextId, ...fields };
  nextId += 1;
  matches.push(match);
  return match;
}

function removeMatch(match) {
  matches.splice(matches.indexOf(match), 1);
}

api.use(express.json({ limit: "32kb" }));
api.param("id", (req, res, next, value) => {
  const id = parseMatchId(value);
  if (id === null) return res.status(400).json({ message: "試合のIDは1以上の整数で指定してください。" });
  const match = findMatch(id);
  if (!match) return res.status(404).json({ message: "指定された試合が見つかりません。" });
  res.locals.match = match;
  next();
});

api.get("/", (req, res) => res.json(listMatches()));
api.get("/:id", (req, res) => res.json(res.locals.match));

api.post("/", (req, res) => {
  const { fields, error } = readMatch(req.body);
  if (error) return res.status(400).json({ message: error });

  const match = addMatch(fields);
  res.location(`${apiPath}/${match.id}`).status(201).json(match);
});

api.put("/:id", (req, res) => {
  const { fields, error } = readMatch(req.body);
  if (error) return res.status(400).json({ message: error });
  res.json(Object.assign(res.locals.match, fields));
});

api.delete("/:id", (req, res) => {
  removeMatch(res.locals.match);
  res.status(204).end();
});

api.use((req, res) => res.status(404).json({ message: "指定されたURLが見つかりません。" }));
api.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status === 400) return res.status(400).json({ message: "入力データのJSON形式が正しくありません。" });
  if (error.status === 413) return res.status(413).json({ message: "入力が長すぎます。短くしてから保存してください。" });
  if (error.status === 415) return res.status(415).json({ message: "未対応の入力形式です。" });
  console.error(error);
  res.status(500).json({ message: "処理中にエラーが発生しました。" });
});

function renderPage(res, screen, title, data = null, message = "") {
  return res.render("matches", { screen, title, data, message, matchPath });
}

function matchForPage(req, res) {
  const id = parseMatchId(req.params.id);
  if (id === null) {
    renderPage(res.status(400), "error", "試合を開けません", null, "試合のIDが正しくありません。");
    return null;
  }
  const match = findMatch(id);
  if (!match) {
    renderPage(res.status(404), "error", "試合を開けません", null, "指定された試合が見つかりません。");
  }
  return match;
}

function renderMatchPage(req, res, screen, title) {
  const match = matchForPage(req, res);
  if (match) renderPage(res, screen, title, match);
}

function formScore(value) {
  if (typeof value !== "string" || value.trim() === "") return null;
  return Number(value);
}

function saveMatchForm(req, res, match = null) {
  const data = { ...req.body, id: match?.id };
  const { fields, error } = readMatch({
    ...data,
    scoreA: formScore(data.scoreA),
    scoreB: formScore(data.scoreB),
  });
  if (error) {
    const screen = match ? "edit" : "new";
    const title = match ? "試合情報を編集" : "試合を追加";
    return renderPage(res.status(400), screen, title, data, error);
  }
  if (match) {
    Object.assign(match, fields);
    return res.redirect(303, `${matchPath}/${match.id}`);
  }
  addMatch(fields);
  res.redirect(303, matchPath);
}

router.use(apiPath, api);
router.get(matchPath, (req, res) => renderPage(res, "list", "試合一覧", listMatches()));
router.get(`${matchPath}/new`, (req, res) => renderPage(res, "new", "試合を追加"));
router.post(matchPath, (req, res) => saveMatchForm(req, res));
router.get(`${matchPath}/:id/edit`, (req, res) => renderMatchPage(req, res, "edit", "試合情報を編集"));
router.post(`${matchPath}/:id/update`, (req, res) => {
  const match = matchForPage(req, res);
  if (match) saveMatchForm(req, res, match);
});
router.get(`${matchPath}/:id/delete`, (req, res) => renderMatchPage(req, res, "delete", "試合を削除する"));
router.post(`${matchPath}/:id/delete`, (req, res) => {
  const match = matchForPage(req, res);
  if (!match) return;
  removeMatch(match);
  res.redirect(303, matchPath);
});
router.get(`${matchPath}/:id`, (req, res) => {
  const match = matchForPage(req, res);
  if (match) {
    res.render("matches_detail", { title: "試合の詳細", data: match, matchPath });
  }
});
router.use(matchPath, (req, res) => renderPage(res.status(404), "error", "ページが見つかりません", null, "試合一覧から開き直してください。"));

module.exports = router;
