"use strict";

const express = require("express");

const router = express.Router();
const stationPath = "/chuo/stations";

const stations = [
  { id: 1, stationCode: "JC01", stationName: "東京", stationOrder: 1, transferLines: "山手線、京浜東北線", note: "" },
  { id: 2, stationCode: "JC02", stationName: "神田", stationOrder: 2, transferLines: "山手線、京浜東北線", note: "" },
  { id: 3, stationCode: "JC03", stationName: "御茶ノ水", stationOrder: 3, transferLines: "中央・総武線各駅停車", note: "" },
  { id: 4, stationCode: "JC04", stationName: "四ツ谷", stationOrder: 4, transferLines: "中央・総武線各駅停車", note: "" },
  { id: 5, stationCode: "JC05", stationName: "新宿", stationOrder: 5, transferLines: "山手線、埼京線、湘南新宿ライン", note: "乗り換える路線の案内表示を確認する。" },
  { id: 6, stationCode: "JC06", stationName: "中野", stationOrder: 6, transferLines: "中央・総武線各駅停車、東京メトロ東西線", note: "東西線に乗り換えるときは行先を確認する。" },
  { id: 7, stationCode: "JC07", stationName: "高円寺", stationOrder: 7, transferLines: "中央・総武線各駅停車", note: "" },
  { id: 8, stationCode: "JC08", stationName: "阿佐ケ谷", stationOrder: 8, transferLines: "中央・総武線各駅停車", note: "" },
  { id: 9, stationCode: "JC09", stationName: "荻窪", stationOrder: 9, transferLines: "中央・総武線各駅停車、東京メトロ丸ノ内線", note: "地下鉄へ乗り換えるときは丸ノ内線の案内表示を確認する。" },
  { id: 10, stationCode: "JC10", stationName: "西荻窪", stationOrder: 10, transferLines: "中央・総武線各駅停車", note: "" },
  { id: 11, stationCode: "JC11", stationName: "吉祥寺", stationOrder: 11, transferLines: "中央・総武線各駅停車、京王井の頭線", note: "" },
  { id: 12, stationCode: "JC12", stationName: "三鷹", stationOrder: 12, transferLines: "中央・総武線各駅停車", note: "各駅停車に乗るときは行先表示を確認する。" },
  { id: 13, stationCode: "JC13", stationName: "武蔵境", stationOrder: 13, transferLines: "西武多摩川線", note: "" },
  { id: 14, stationCode: "JC14", stationName: "東小金井", stationOrder: 14, transferLines: "", note: "" },
  { id: 15, stationCode: "JC15", stationName: "武蔵小金井", stationOrder: 15, transferLines: "", note: "" },
  { id: 16, stationCode: "JC16", stationName: "国分寺", stationOrder: 16, transferLines: "西武国分寺線、西武多摩湖線", note: "西武線へ乗り換えるときは路線名を確認する。" },
  { id: 17, stationCode: "JC17", stationName: "西国分寺", stationOrder: 17, transferLines: "武蔵野線", note: "" },
  { id: 18, stationCode: "JC18", stationName: "国立", stationOrder: 18, transferLines: "", note: "" },
  { id: 19, stationCode: "JC19", stationName: "立川", stationOrder: 19, transferLines: "青梅線、南武線", note: "青梅線へ直通する列車があるため行先を確認する。" },
  { id: 20, stationCode: "JC20", stationName: "日野", stationOrder: 20, transferLines: "", note: "" },
  { id: 21, stationCode: "JC21", stationName: "豊田", stationOrder: 21, transferLines: "", note: "" },
  { id: 22, stationCode: "JC22", stationName: "八王子", stationOrder: 22, transferLines: "横浜線、八高線", note: "" },
  { id: 23, stationCode: "JC23", stationName: "西八王子", stationOrder: 23, transferLines: "", note: "" },
  { id: 24, stationCode: "JC24", stationName: "高尾", stationOrder: 24, transferLines: "京王高尾線", note: "高尾山口へ向かうときは京王線の行先を確認する。" },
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

router.use(`/api${stationPath}`, api);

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

router.get("/", (req, res) => res.redirect(stationPath));
router.get(stationPath, (req, res) => renderPage(res, "list", "駅一覧", listStations()));
router.get(`${stationPath}/new`, (req, res) => renderPage(res, "new", "駅を追加"));
router.post(stationPath, (req, res) => saveStationForm(req, res));
router.get(`${stationPath}/:id/edit`, (req, res) => renderStationPage(req, res, "edit", "駅情報を編集"));
router.post(`${stationPath}/:id/update`, (req, res) => {
  const station = stationForPage(req, res);
  if (station) saveStationForm(req, res, station);
});
router.get(`${stationPath}/:id/delete`, (req, res) => renderStationPage(req, res, "delete", "駅を削除する"));
router.post(`${stationPath}/:id/delete`, (req, res) => {
  const station = stationForPage(req, res);
  if (!station) return;
  removeStation(station);
  res.redirect(303, stationPath);
});
router.get(`${stationPath}/:id`, (req, res) => {
  const station = stationForPage(req, res);
  if (station) {
    res.render("chuo_detail", { title: "駅の詳細", data: station, stationPath });
  }
});

router.use((req, res) => {
  renderPage(res.status(404), "error", "ページが見つかりません", null, "駅一覧から開き直してください。");
});

module.exports = router;
