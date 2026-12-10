const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// На Render подключим Persistent Disk с mount path /var/data.
// Локально данные будут храниться в файле data/homework.json.
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "homework.json");

app.use(express.json({ limit: "100kb" }));
app.use(express.static(__dirname));

function ensureStorage() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, "[]", "utf8");
  }
}

function readHomework() {
  ensureStorage();
  try {
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeHomework(items) {
  ensureStorage();
  const tempFile = DATA_FILE + ".tmp";
  fs.writeFileSync(tempFile, JSON.stringify(items, null, 2), "utf8");
  fs.renameSync(tempFile, DATA_FILE);
}

// Проверка сервера
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "LESSON PRO 100X API" });
});

// Получить все домашние задания
app.get("/api/homework", (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(readHomework());
});

// Добавить домашнее задание.
// ВНИМАНИЕ: это тестовый вариант без серверной авторизации.
// Не публикуйте его для реального использования, пока не добавим защиту записи.
app.post("/api/homework", (req, res) => {
  const day = String(req.body?.day ?? "");
  const subject = String(req.body?.subject ?? "").trim();
  const text = String(req.body?.text ?? "").trim();

  if (!["1", "2", "3", "4", "5"].includes(day)) {
    return res.status(400).json({ error: "Некорректный день недели" });
  }
  if (!subject || subject.length > 100) {
    return res.status(400).json({ error: "Некорректный предмет" });
  }
  if (!text || text.length > 2000) {
    return res.status(400).json({ error: "Текст ДЗ должен быть от 1 до 2000 символов" });
  }

  const items = readHomework();
  const entry = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    day,
    subject,
    text,
    updatedAt: new Date().toISOString()
  };

  // Для одного дня и предмета сохраняем последнюю версию ДЗ.
  const filtered = items.filter(item =>
    !(String(item.day) === day && item.subject === subject)
  );
  filtered.push(entry);
  writeHomework(filtered);

  res.status(201).json({ ok: true, homework: entry });
});

app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ error: "API endpoint not found" });
  }
  res.sendFile(path.join(__dirname, "index.html"), err => {
    if (err) next(err);
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`LESSON PRO 100X запущен на порту ${PORT}`);
});
