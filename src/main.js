import "./style.css";
import { createGame } from "./game.js";

const canvas = document.getElementById("view");
const game = createGame(canvas, {
  score: document.getElementById("score"),
  combo: document.getElementById("combo"),
  best: document.getElementById("best"),
  hint: document.getElementById("hint"),
  banner: document.getElementById("banner"),
  crash: document.getElementById("crash"),
  crashScore: document.getElementById("crash-score"),
  restart: document.getElementById("restart"),
  crashRestart: document.getElementById("crash-restart"),
  basicBtn: document.getElementById("mode-basic"),
  aaaBtn: document.getElementById("mode-aaa"),
  shock: document.getElementById("shock"),
  muteBtn: document.getElementById("mute"),
  speedlines: document.getElementById("speedlines"),
  steerLeft: document.getElementById("steer-left"),
  steerRight: document.getElementById("steer-right"),
});

window.__AMBERLINE__ = game;
