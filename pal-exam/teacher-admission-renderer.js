(() => {
  "use strict";

  function renderAdmissionNotice(data) {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 1600;
    const context = canvas.getContext("2d");
    if (!context) return Promise.reject(new Error("Canvas unavailable"));

    const background = context.createLinearGradient(0, 0, 1200, 1600);
    background.addColorStop(0, "#fbf0cf");
    background.addColorStop(0.55, "#f3dca7");
    background.addColorStop(1, "#e9c98a");
    context.fillStyle = background;
    context.fillRect(0, 0, 1200, 1600);

    context.save();
    context.globalAlpha = 0.08;
    context.strokeStyle = "#8d3028";
    context.lineWidth = 2;
    for (let offset = -1600; offset < 1800; offset += 86) {
      context.beginPath();
      context.moveTo(offset, 0);
      context.lineTo(offset + 1600, 1600);
      context.stroke();
    }
    context.restore();

    context.strokeStyle = "#8d3028";
    context.lineWidth = 12;
    context.strokeRect(42, 42, 1116, 1516);
    context.strokeStyle = "#b7883c";
    context.lineWidth = 3;
    context.strokeRect(68, 68, 1064, 1464);

    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    context.fillStyle = "#7b2c25";
    context.font = '700 34px "Songti SC", "STSong", "SimSun", serif';
    context.fillText("仙学教育考试院", 600, 145);
    context.fillStyle = "#2d211a";
    context.font = '700 86px "Songti SC", "STSong", "SimSun", serif';
    context.fillText("录取通知书", 600, 260);

    context.strokeStyle = "rgba(140, 77, 39, 0.45)";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(250, 305);
    context.lineTo(950, 305);
    context.stroke();

    let y = 390;
    if (data.firstChoice) {
      context.fillStyle = "#b78332";
      context.fillRect(420, 334, 360, 68);
      context.strokeStyle = "#7d5a21";
      context.lineWidth = 2;
      context.strokeRect(420, 334, 360, 68);
      context.fillStyle = "#74271f";
      context.font = '700 39px "Songti SC", "STSong", "SimSun", serif';
      context.fillText("一志愿上岸！", 600, 382);
      y = 455;
    }

    drawFittedText(
      context,
      `恭喜籼米 ${data.nickname}`,
      600,
      y,
      900,
      56,
      38,
      "#38291f",
    );
    const isXianmeng = data.schoolName === "仙盟盟主";
    drawFittedText(
      context,
      isXianmeng ? "当选仙盟盟主！" : `被 ${data.schoolName} 录取了！`,
      600,
      y + 96,
      960,
      68,
      42,
      "#8d3028",
    );
    y += 155;

    context.strokeStyle = "rgba(140, 77, 39, 0.3)";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(185, y);
    context.lineTo(1015, y);
    context.stroke();
    y += 65;

    const scoreCardX = 300;
    const scoreCardY = y;
    const scoreCardWidth = 600;
    const scoreCardHeight = 174;
    drawRoundedPanel(
      context,
      scoreCardX,
      scoreCardY,
      scoreCardWidth,
      scoreCardHeight,
    );

    const scoreCenterX = scoreCardX + scoreCardWidth / 2;
    context.textAlign = "center";
    context.fillStyle = "#8a3028";
    context.font = '700 25px "Songti SC", "STSong", "SimSun", serif';
    context.fillText("本次考试成绩 · 满分 100", scoreCenterX, scoreCardY + 44);

    const scoreText = String(Number(data.score) || 0);
    context.font = '700 90px "Songti SC", "STSong", "SimSun", serif';
    const scoreWidth = context.measureText(scoreText).width;
    context.font = '700 31px "Songti SC", "STSong", "SimSun", serif';
    const suffixWidth = context.measureText("分").width;
    const scoreStartX = scoreCenterX - (scoreWidth + 14 + suffixWidth) / 2;
    context.textAlign = "left";
    context.font = '700 90px "Songti SC", "STSong", "SimSun", serif';
    context.fillStyle = "#842a24";
    context.fillText(scoreText, scoreStartX, scoreCardY + 140);
    context.font = '700 31px "Songti SC", "STSong", "SimSun", serif';
    context.fillStyle = "#8a3028";
    context.fillText("分", scoreStartX + scoreWidth + 14, scoreCardY + 139);
    context.textAlign = "center";
    y = scoreCardY + scoreCardHeight + 46;

    context.fillStyle = "#8a3028";
    context.font = '700 28px "Songti SC", "STSong", "SimSun", serif';
    context.fillText("教 学 宗 旨", 600, y);
    y += 56;
    const tenetLines = wrapText(
      context,
      data.tenet || "",
      900,
      '600 38px "Songti SC", "STSong", "SimSun", serif',
    );
    context.fillStyle = "#3f3025";
    context.font = '600 38px "Songti SC", "STSong", "SimSun", serif';
    for (const line of tenetLines) {
      context.fillText(line, 600, y);
      y += 55;
    }

    y += 28;
    context.fillStyle = "#8a3028";
    context.font = '700 28px "Songti SC", "STSong", "SimSun", serif';
    context.fillText("招 生 简 章", 600, y);
    y += 56;
    const sloganLines = wrapText(
      context,
      data.slogan || "",
      930,
      '600 35px "Songti SC", "STSong", "SimSun", serif',
    );
    context.fillStyle = "#4a392b";
    context.font = '600 35px "Songti SC", "STSong", "SimSun", serif';
    for (const line of sloganLines) {
      context.fillText(line, 600, y);
      y += 52;
    }

    const completedAt = data.completedAt
      ? new Date(data.completedAt)
      : new Date();
    const infoY = Math.max(1290, Math.min(1350, y + 65));
    context.textAlign = "right";
    context.fillStyle = "#5d4633";
    context.font = '600 28px "Songti SC", "STSong", "SimSun", serif';
    context.fillText(
      `所属地域：${data.province || "散修"}`,
      1090,
      infoY,
    );
    context.fillText(
      `考试时间：${formatDateTime(completedAt)}`,
      1090,
      infoY + 52,
    );
    context.textAlign = "center";
    context.fillStyle = "#7a6550";
    context.font = '500 22px "Songti SC", "STSong", "SimSun", serif';
    context.fillText("全国籼米统一招生考试", 600, 1515);

    context.save();
    context.translate(960, 1365);
    context.rotate(-0.12);
    context.globalAlpha = 0.72;
    context.strokeStyle = "#9d382f";
    context.lineWidth = 7;
    context.beginPath();
    context.arc(0, 0, 104, 0, Math.PI * 2);
    context.stroke();
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, 90, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = "#9d382f";
    context.font = '700 30px "Songti SC", "STSong", "SimSun", serif';
    context.fillText("仙学", 0, -4);
    context.fillText("考试院", 0, 34);
    context.restore();

    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Unable to create PNG"));
      }, "image/png");
    });
  }

  function drawRoundedPanel(context, x, y, width, height) {
    context.save();
    traceRoundedRect(context, x, y, width, height, 18);
    context.fillStyle = "#fff8df";
    context.fill();
    context.strokeStyle = "#9d382f";
    context.lineWidth = 4;
    context.stroke();
    context.beginPath();
    traceRoundedRect(context, x + 10, y + 10, width - 20, height - 20, 12);
    context.strokeStyle = "#c49a57";
    context.lineWidth = 2;
    context.stroke();
    context.restore();
  }

  function traceRoundedRect(context, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    context.moveTo(x + r, y);
    context.lineTo(x + width - r, y);
    context.quadraticCurveTo(x + width, y, x + width, y + r);
    context.lineTo(x + width, y + height - r);
    context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    context.lineTo(x + r, y + height);
    context.quadraticCurveTo(x, y + height, x, y + height - r);
    context.lineTo(x, y + r);
    context.quadraticCurveTo(x, y, x + r, y);
    context.closePath();
  }

  function drawFittedText(
    context,
    text,
    x,
    y,
    maxWidth,
    startSize,
    minSize,
    color,
  ) {
    let size = startSize;
    do {
      context.font = `700 ${size}px "Songti SC", "STSong", "SimSun", serif`;
      if (context.measureText(text).width <= maxWidth) break;
      size -= 2;
    } while (size > minSize);
    context.fillStyle = color;
    context.fillText(text, x, y);
  }

  function wrapText(context, text, maxWidth, font) {
    context.font = font;
    const lines = [];
    let current = "";
    for (const character of String(text || "")) {
      const candidate = current + character;
      if (current && context.measureText(candidate).width > maxWidth) {
        lines.push(current);
        current = character;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function formatDateTime(date) {
    const pad = (value) => String(value).padStart(2, "0");
    return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  window.PalAdmissionNotice = Object.freeze({ render: renderAdmissionNotice });
})();
