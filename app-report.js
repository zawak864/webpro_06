"use strict";

const path = require("node:path");
const express = require("express");
const chuoRoutes = require("./chuo-stations");
const matchRoutes = require("./matches");
const stageRoutes = require("./stages");

const app = express();

app.disable("x-powered-by");
app.set("view engine", "ejs");
app.use(["/chuo/stations", "/matches", "/games", "/stages"], express.urlencoded({ extended: false }));
app.set("views", path.join(__dirname, "views"));
app.use("/report/assets", express.static(path.join(__dirname, "public", "report")));

app.use(matchRoutes);
app.use(stageRoutes);
// 未定義のURLを案内するルートがあるため、中央線は最後に登録する。
app.use(chuoRoutes);

if (require.main === module) {
  const port = Number(process.env.PORT ?? 8080);
  const server = app.listen(port, "127.0.0.1", () => {
    const origin = `http://localhost:${server.address().port}`;
    console.log(`中央線の駅管理: ${origin}/chuo/stations`);
    console.log(`スポーツの試合管理: ${origin}/matches`);
    console.log(`ゲームのステージ攻略メモ: ${origin}/games`);
  });
}

module.exports = app;
