require("dotenv").config();
const express = require("express");
const mysql = require("mysql");
const bcrypt = require("bcrypt");
const cors = require("cors");

const app = express();
const port = 3000;

app.use(cors());
app.use(express.json());

// ===== Настройка на MySQL връзката =====
const db = mysql.createConnection({
  host:     process.env.DB_HOST,
  user:     process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME
});

db.connect((err) => {
  if (err) {
    console.error("Неуспешно свързване с MySQL:", err);
    process.exit(1);
  }
  console.log("Успешно свързване с MySQL база данни.");
});

// ===== Регистрация на потребител =====
app.post("/register", (req, res) => {
  const { username, password } = req.body;

  db.query(
    "SELECT * FROM users WHERE username = ?",
    [username],
    (err, results) => {
      if (err) {
        console.error("Грешка при проверка на потребителя:", err);
        return res.status(500).json({ error: "Грешка при проверка" });
      }
      if (results.length > 0) {
        return res.status(400).json({ error: "Потребителят вече съществува" });
      }

      bcrypt.hash(password, 10, (errHash, hash) => {
        if (errHash) {
          console.error("Грешка при хеширане на паролата:", errHash);
          return res.status(500).json({ error: "Грешка при хеширане" });
        }

        db.query(
          "INSERT INTO users (username, password) VALUES (?, ?)",
          [username, hash],
          (errInsert, result) => {
            if (errInsert) {
              console.error("Грешка при регистрация на потребител:", errInsert);
              return res.status(500).json({ error: "Грешка при регистрация" });
            }

            const userId = result.insertId;
            // Инициализираме jokers: 50-50, skip и hint (по 1 от всеки)
            const jokerTypes = ["50-50", "skip", "hint"];
            let pending = jokerTypes.length;

            jokerTypes.forEach((type) => {
              db.query(
                "INSERT INTO user_jokers (user_id, joker_type, remaining) VALUES (?, ?, ?)",
                [userId, type, 1],
                (errJoker) => {
                  if (errJoker) {
                    console.error("Грешка при създаване на jokers:", errJoker);
                    // Ако има грешка при jokers, връщаме грешка и спираме по-нататък
                    return res
                      .status(500)
                      .json({ error: "Грешка при създаване на jokers" });
                  }
                  pending--;
                  // Когато сме вкарали и трите jokers, връщаме успех
                  if (pending === 0) {
                    res.json({ success: true });
                  }
                }
              );
            });
          }
        );
      });
    }
  );
});

// ===== Вход на потребител =====
app.post("/login", (req, res) => {
  const { username, password } = req.body;

  // Първо проверяваме дали е администратор (ако съвпада с .env)
  if (
    username === process.env.ADMIN_USER &&
    password === process.env.ADMIN_PASS
  ) {
    // Не записваме в базата – само връщаме, че е admin
    return res.json({
      success: true,
      username,
      isAdmin: true,
      userId: 0 // admin потребител няма реално id в таблицата
    });
  }

  // Ако не е админ, търсим в таблицата users
  db.query(
    "SELECT * FROM users WHERE username = ?",
    [username],
    (err, results) => {
      if (err) {
        console.error("Грешка при SELECT user:", err);
        return res.status(500).json({ error: "Грешка при вход" });
      }
      if (results.length === 0) {
        return res.status(401).json({ error: "Невалидни данни" });
      }

      // Проверяваме хешираната парола
      bcrypt.compare(password, results[0].password, (errCmp, match) => {
        if (errCmp) {
          console.error("Грешка при bcrypt.compare:", errCmp);
          return res.status(500).json({ error: "Грешка при проверка" });
        }
        if (!match) {
          return res.status(401).json({ error: "Невалидна парола" });
        }

        // Успешен вход за обикновен потребител
        res.json({
          success: true,
          username,
          isAdmin: false,
          userId: results[0].id
        });
      });
    }
  );
});

// ===== Вземи въпроси за даден предмет =====
app.get("/questions/:subject", (req, res) => {
  const subjectName = req.params.subject;

  const sql = `
    SELECT q.id, q.question_text, q.image_url,
           q.answer1, q.answer2, q.answer3, q.answer4, q.correct_answer
    FROM questions q
    JOIN subjects s ON q.subject_id = s.id
    WHERE s.name = ?
  `;
  db.query(sql, [subjectName], (err, results) => {
    if (err) {
      console.error("Грешка при извличане на въпросите:", err);
      return res
        .status(500)
        .json({ error: "Грешка при извличане на въпросите" });
    }
    // Връщаме масив от обекти { id, question_text, image_url, answer1, ..., correct_answer }
    res.json(results);
  });
});

// ===== Jokers ендпойнти =====
// Взима оставащите jokers за даден user_id
app.get("/user/:id/jokers", (req, res) => {
  db.query(
    "SELECT joker_type, remaining FROM user_jokers WHERE user_id = ?",
    [req.params.id],
    (err, rows) => {
      if (err) {
        console.error("Грешка при зареждане на jokers:", err);
        return res.status(500).json({ error: "Грешка при зареждане на jokers" });
      }
      res.json({ jokers: rows });
    }
  );
});

// Използва един joker (намалява remaining с 1, ако има поне един)
app.post("/user/:id/use-joker", (req, res) => {
  const { jokerType } = req.body;
  db.query(
    "UPDATE user_jokers SET remaining = remaining - 1 WHERE user_id = ? AND joker_type = ? AND remaining > 0",
    [req.params.id, jokerType],
    (err, result) => {
      if (err) {
        console.error("Грешка при use-joker:", err);
        return res
          .status(500)
          .json({ success: false, error: "Грешка при изпълнение на joker" });
      }
      if (result.affectedRows === 0) {
        return res
          .status(400)
          .json({ success: false, error: "Няма оставащи jokers" });
      }
      res.json({ success: true });
    }
  );
});

// ===== Запис на резултати (scores) =====
app.post("/scores", (req, res) => {
  const { username, subject, score, correct_answers, wrong_answers } = req.body;

  // 1) Намираме user_id по username
  db.query(
    "SELECT id FROM users WHERE username = ?",
    [username],
    (err, userRows) => {
      if (err || userRows.length === 0) {
        console.error("Грешка при SELECT user за scores:", err);
        return res.status(500).json({ error: "Потребителят не съществува" });
      }
      const userId = userRows[0].id;

      // 2) Намираме subject_id по name
      db.query(
        "SELECT id FROM subjects WHERE name = ?",
        [subject],
        (err2, subjRows) => {
          if (err2 || subjRows.length === 0) {
            console.error("Грешка при SELECT subject за scores:", err2);
            return res.status(500).json({ error: "Невалиден предмет" });
          }
          const subjectId = subjRows[0].id;

          // 3) Записваме резултата в таблица scores
          db.query(
            `INSERT INTO scores
               (user_id, subject_id, score, correct_answers, wrong_answers)
             VALUES (?, ?, ?, ?, ?)`,
            [userId, subjectId, score, correct_answers, wrong_answers],
            (err3) => {
              if (err3) {
                console.error("Грешка при записване на резултат:", err3);
                return res.status(500).json({ error: "Грешка при записване" });
              }
              res.json({ success: true });
            }
          );
        }
      );
    }
  );
});

// ===== Вземи топ 5 резултата за даден предмет =====
app.get("/scores/:subject", (req, res) => {
  const subjectName = req.params.subject;
  const sql = `
    SELECT u.username, MAX(sc.score) AS score
    FROM scores sc
    JOIN users    u  ON sc.user_id    = u.id
    JOIN subjects s  ON sc.subject_id = s.id
    WHERE s.name = ?
    GROUP BY u.username
    ORDER BY score DESC
    LIMIT 5
  `;
  db.query(sql, [subjectName], (err, results) => {
    if (err) {
      console.error("Грешка при извличане на класацията:", err);
      return res
        .status(500)
        .json({ error: "Грешка при извличане на класацията" });
    }
    res.json(results);
  });
});

// ===== Нови ендпойнти за управление на предмети (subjects) =====
// Връща всички предмети с българското им име (display_name)
app.get("/subjects", (req, res) => {
  db.query(
    "SELECT name, display_name FROM subjects ORDER BY display_name",
    (err, rows) => {
      if (err) {
        console.error("Грешка при извличане на предметите:", err);
        return res.status(500).json({ error: "Грешка при извличане на предметите" });
      }
      // Пример за rows: [{ name: 'math', display_name: 'Математика' }, ...]
      res.json(rows);
    }
  );
});

// Добавя нов предмет – взима display_name от клиента, slug-ва го до name
app.post("/subjects", (req, res) => {
  const { display_name } = req.body;
  if (!display_name) {
    return res.status(400).json({ error: "Невалидно име" });
  }
  // Автоматично генерираме slug/името на латиница
  const name = display_name
    .toLowerCase()
    .replace(/[^a-zа-я0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "");
  db.query(
    "INSERT INTO subjects (name, display_name) VALUES (?, ?)",
    [name, display_name],
    (err, result) => {
      if (err) {
        if (err.code === "ER_DUP_ENTRY") {
          return res.status(409).json({ error: "Предметът вече съществува" });
        }
        return res.status(500).json({ error: "DB error" });
      }
      // Успешно добавен предмет
      res.json({ success: true, name, display_name });
    }
  );
});

app.delete("/subjects/:name", (req, res) => {
  const { name } = req.params;

  // 1) Намерете id на subject
  db.query(
    "SELECT id FROM subjects WHERE name = ?",
    [name],
    (err, rows) => {
      if (err) {
        console.error("DB select error:", err);
        return res.status(500).json({ error: "DB грешка при select" });
      }
      if (rows.length === 0) {
        return res.status(404).json({ error: "Предметът не е намерен" });
      }
      const subjectId = rows[0].id;

      // 2) Изтриваме scores
      db.query(
        "DELETE FROM scores WHERE subject_id = ?",
        [subjectId],
        (errSc) => {
          if (errSc) {
            console.error("Грешка при delete scores:", errSc);
            return res.status(500).json({ error: "Неуспешно изтриване на scores" });
          }

          // 3) Изтриваме въпроси
          db.query(
            "DELETE FROM questions WHERE subject_id = ?",
            [subjectId],
            (errQ) => {
              if (errQ) {
                console.error("Грешка при delete questions:", errQ);
                return res.status(500).json({ error: "Неуспешно изтриване на questions" });
              }

              // 4) Накрая изтриваме самия subject
              db.query(
                "DELETE FROM subjects WHERE id = ?",
                [subjectId],
                (errS, resultS) => {
                  if (errS) {
                    console.error("Грешка при delete subject:", errS);
                    return res.status(500).json({ error: "Неуспешно изтриване на subject" });
                  }
                  return res.json({ success: true });
                }
              );
            }
          );
        }
      );
    }
  );
});

// ===== Нов ендпойнт за добавяне на въпрос (question) =====
app.post("/questions", (req, res) => {
  const {
    subject,
    question_text,
    image_url,
    answer1,
    answer2,
    answer3,
    answer4,
    correct_answer
  } = req.body;

  // Проверки – всички полета са задължителни, освен image_url (може да е празен стринг)
  if (
    !subject ||
    !question_text ||
    !answer1 ||
    !answer2 ||
    !answer3 ||
    !answer4 ||
    typeof correct_answer !== "number" ||
    correct_answer < 1 ||
    correct_answer > 4
  ) {
    return res.status(400).json({ error: "Невалидни данни за въпроса." });
  }

  // Намери subject_id по subject.name
  db.query(
    "SELECT id FROM subjects WHERE name = ?",
    [subject.toLowerCase()],
    (err, rows) => {
      if (err) {
        console.error("Грешка при SELECT subject:", err);
        return res.status(500).json({ error: "Вътрешна грешка при проверка на предмет." });
      }
      if (rows.length === 0) {
        return res.status(400).json({ error: "Този предмет не съществува." });
      }
      const subjectId = rows[0].id;

      // Вмъкваме въпроса в таблицата questions
      const sqlInsert = `
        INSERT INTO questions
          (subject_id, question_text, image_url, answer1, answer2, answer3, answer4, correct_answer)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `;
      db.query(
        sqlInsert,
        [
          subjectId,
          question_text,
          image_url || null,
          answer1,
          answer2,
          answer3,
          answer4,
          correct_answer
        ],
        (err2, result) => {
          if (err2) {
            console.error("Грешка при INSERT на въпрос:", err2);
            return res.status(500).json({ error: "Грешка при запис на въпроса." });
          }
          // Успешно вмъкнат – връщаме ID на новия въпрос
          res.json({ success: true, questionId: result.insertId });
        }
      );
    }
  );
});

// ===== Изтриване на един въпрос по ID =====
app.delete("/questions/:id", (req, res) => {
  const { id } = req.params;
  db.query(
    "DELETE FROM questions WHERE id = ?",
    [id],
    (err, result) => {
      if (err) {
        console.error("Грешка при изтриване на въпрос:", err);
        return res.status(500).json({ error: "Грешка при delete question" });
      }
      if (result.affectedRows === 0) {
        return res.status(404).json({ error: "Въпросът не е намерен" });
      }
      res.json({ success: true });
    }
  );
});

// ===== Стартираме сървъра =====
app.listen(port, () => {
  console.log(`Сървърът работи на http://localhost:${port}`);
});
