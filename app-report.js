"use strict";

const path = require("node:path");
const express = require("express");
const matchRoutes = require("./matches");
const stageRoutes = require("./stages");

const app = express();
const stationPath = "/chuo/stations";

app.disable("x-powered-by");
app.set("view engine", "ejs");
app.use([stationPath, "/matches", "/games", "/stages"], express.urlencoded({ extended: false }));
app.set("views", path.join(__dirname, "views"));
app.use("/report/assets", express.static(path.join(__dirname, "public", "report")));

const stations = [
  { id: 1, stationCode: "JC01", stationName: "東京", stationOrder: 1, transferLines: "山手線、京浜東北線", note: "" },
  { id: 2, stationCode: "JC02", stationName: "神田", stationOrder: 2, transferLines: "山手線、京浜東北線", note: "" },
  { id: 3, stationCode: "JC03", stationName: "御茶ノ水", stationOrder: 3, transferLines: "中央・総武線各駅停車", note: "" },
  { id: 4, stationCode: "JC04", stationName: "四ツ谷", stationOrder: 4, transferLines: "中央・総武線各駅停車", note: "" },
];
let nextStationId = stations.length + 1;

function parseStationId(value) {
  const id = Number(value);
  return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(id) ? id : null;
}

function findStation(id) {
  return stations.find((station) => station.id === id);
}

function listStations() {
  return [...stations].sort((a, b) => a.stationOrder - b.stationOrder || a.id - b.id);
}

function readStation(body) {
  if (!body || Array.isArray(body) || typeof body !== "object") {
    return { error: "駅情報をJSONで入力してください。" };
  }
  if (typeof body.stationName !== "string" || body.stationName.trim() === "") {
    return { error: "駅名を入力してください。" };
  }
  if (!Number.isSafeInteger(body.stationOrder) || body.stationOrder < 1) {
    return { error: "並び順には1以上の整数を入力してください。" };
  }

  const fields = {
    stationName: body.stationName.trim(),
    stationOrder: body.stationOrder,
  };
  const optionalLabels = { stationCode: "駅コード", transferLines: "乗換路線", note: "メモ" };
  for (const [field, label] of Object.entries(optionalLabels)) {
    const value = body[field] === undefined ? "" : body[field];
    if (typeof value !== "string") {
      return { error: `${label}は文字列で入力してください。` };
    }
    fields[field] = value.trim();
  }
  return { fields };
}

function addStation(fields) {
  const station = { id: nextStationId, ...fields };
  nextStationId += 1;
  stations.push(station);
  return station;
}

function removeStation(station) {
  stations.splice(stations.indexOf(station), 1);
}

const api = express.Router();
api.use(express.json({ limit: "32kb" }));

api.param("id", (req, res, next, value) => {
  const id = parseStationId(value);
  if (id === null) {
    return res.status(400).json({ message: "駅のIDは1以上の整数で指定してください。" });
  }
  const station = findStation(id);
  if (!station) {
    return res.status(404).json({ message: "指定された駅が見つかりません。" });
  }
  res.locals.station = station;
  next();
});

api.get("/", (req, res) => {
  res.json(listStations());
});

api.post("/", (req, res) => {
  const { fields, error } = readStation(req.body);
  if (error) return res.status(400).json({ message: error });

  const station = addStation(fields);
  res.location(`/api${stationPath}/${station.id}`).status(201).json(station);
});

api.get("/:id", (req, res) => {
  res.json(res.locals.station);
});

api.put("/:id", (req, res) => {
  const { fields, error } = readStation(req.body);
  if (error) return res.status(400).json({ message: error });

  const station = Object.assign(res.locals.station, fields);
  res.json(station);
});

api.delete("/:id", (req, res) => {
  removeStation(res.locals.station);
  res.status(204).end();
});

api.use((req, res) => {
  res.status(404).json({ message: "指定されたURLが見つかりません。" });
});

api.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status === 400) return res.status(400).json({ message: "入力データのJSON形式が正しくありません。" });
  if (error.status === 413) return res.status(413).json({ message: "入力が長すぎます。短くしてから保存してください。" });
  if (error.status === 415) return res.status(415).json({ message: "未対応の入力形式です。" });
  console.error(error);
  res.status(500).json({ message: "処理中にエラーが発生しました。" });
});

app.use(`/api${stationPath}`, api);

function renderPage(res, screen, title, data = null, message = "") {
  res.render("chuo", { screen, title, data, message, stationPath });
}

function stationForPage(req, res) {
  const id = parseStationId(req.params.id);
  if (id === null) {
    renderPage(res.status(400), "error", "駅を開けません", null, "駅のIDが正しくありません。");
    return null;
  }
  const station = findStation(id);
  if (!station) {
    renderPage(res.status(404), "error", "駅を開けません", null, "指定された駅が見つかりません。");
  }
  return station;
}

function renderStationPage(req, res, screen, title) {
  const station = stationForPage(req, res);
  if (station) renderPage(res, screen, title, station);
}

function saveStationForm(req, res, station = null) {
  const data = { ...req.body, id: station?.id };
  const { fields, error } = readStation({ ...data, stationOrder: Number(data.stationOrder) });
  if (error) {
    const screen = station ? "edit" : "new";
    const title = station ? "駅情報を編集" : "駅を追加";
    return renderPage(res.status(400), screen, title, data, error);
  }
  if (station) {
    Object.assign(station, fields);
    return res.redirect(303, `${stationPath}/${station.id}`);
  }
  addStation(fields);
  res.redirect(303, stationPath);
}

app.get("/", (req, res) => res.redirect(stationPath));
app.get(stationPath, (req, res) => renderPage(res, "list", "駅一覧", listStations()));
app.get(`${stationPath}/new`, (req, res) => renderPage(res, "new", "駅を追加"));
app.post(stationPath, (req, res) => saveStationForm(req, res));
app.get(`${stationPath}/:id/edit`, (req, res) => renderStationPage(req, res, "edit", "駅情報を編集"));
app.post(`${stationPath}/:id/update`, (req, res) => {
  const station = stationForPage(req, res);
  if (station) saveStationForm(req, res, station);
});
app.get(`${stationPath}/:id/delete`, (req, res) => renderStationPage(req, res, "delete", "駅を削除する"));
app.post(`${stationPath}/:id/delete`, (req, res) => {
  const station = stationForPage(req, res);
  if (!station) return;
  removeStation(station);
  res.redirect(303, stationPath);
});
app.get(`${stationPath}/:id`, (req, res) => {
  const station = stationForPage(req, res);
  if (station) {
    res.render("chuo_detail", { title: "駅の詳細", data: station, stationPath });
  }
});

app.use(matchRoutes);
app.use(stageRoutes);

app.use((req, res) => {
  renderPage(res.status(404), "error", "ページが見つかりません", null, "駅一覧から開き直してください。");
});

if (require.main === module) {
  const port = Number(process.env.PORT ?? 8080);
  const server = app.listen(port, "127.0.0.1", () => {
    const origin = `http://localhost:${server.address().port}`;
    console.log(`中央線の駅管理: ${origin}${stationPath}`);
    console.log(`スポーツの試合管理: ${origin}/matches`);
    console.log(`ゲームのステージ攻略メモ: ${origin}/games`);
  });
}

module.exports = app;
