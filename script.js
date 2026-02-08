// 1) Глобални променливи
let questionsArr = [];          // масив с въпросите
let currentQuestionIndex = 0;   // индекс на текущия въпрос
let score = 0;                  // брой точки
let lives = 3;                  // оставащи животи
let correctAnswers = 0;
let wrongAnswers = 0;

// 2) Презареждаме Joker-ите всеки път
//    (3 за 50-50, 3 за skip)
let jokers = { '50-50': 3, skip: 3 };

// 3) Кешираме DOM елементи, които ще обновяваме
const questionImage    = document.getElementById("question-image");
const questionText     = document.getElementById("question-text");
const answersContainer = document.getElementById("answers-container");
const livesDisplay     = document.getElementById("lives");
const coinsDisplay     = document.getElementById("coins");
const progressBar      = document.getElementById("progress-bar");
const finalPopup       = document.getElementById("final-popup");
const finalMessage     = document.getElementById("final-message");



// Главен поток: старт на quiz-а, когато DOM се зареди
document.addEventListener("DOMContentLoaded", async () => {
  const subject  = new URLSearchParams(window.location.search).get("subject");
  const username = localStorage.getItem("username");
  const isAdmin  = localStorage.getItem("isAdmin") === "true";

  if (!username) {
    window.location.href = "index.html";
    return;
  }

 let subjects = [];
try {
  const resp = await fetch("http://localhost:3000/subjects");
  subjects = await resp.json();
  console.log("subjects:", subjects);
  console.log("subject от URL:", subject);
} catch (e) {
  console.error("Неуспешно зареждане на предмети:", e);
  alert("Грешка при зареждане на предметите.");
  return;
}

const found = subjects.find(s => s.name === subject);
console.log("found:", found);


document.getElementById("dynamic-subject-title").textContent =
  found.display_name;


  // 3) Админ-панел – показва се само ако е администратор
  if (isAdmin) {
    const panel = document.getElementById("admin-panel");
    panel.style.display = "block";
    document.getElementById("admin-subject-name").textContent = found.display_name;
  }


  try {
    // 4) Зареждаме въпросите за този предмет
    const resp = await fetch(`http://localhost:3000/questions/${subject}`);
    const data = await resp.json();
    if (!Array.isArray(data) || data.length === 0) {
      alert("Няма въпроси за този предмет.");
      return;
    }

    // 5) Попълваме глобалния масив и рестартираме състоянието
    questionsArr         = data;
    currentQuestionIndex = 0;
    score                = 0;
    lives                = 3;
    correctAnswers       = 0;
    wrongAnswers         = 0;

    // 6) Обновяваме UI – Животи, Монети, Прогрес, Joker бутони
    updateUI();
    updateProgress();
    renderJokerButtons(); // това ще рендира само 50-50 и skip

    // 7) Показваме първия въпрос
    loadQuestion();
  } catch (err) {
    console.error("Грешка при зареждане на теста:", err);
    alert("Възникна грешка, моля опитайте по-късно.");
  }
});

// Рендираме бутоните за Joker-ите: "50-50" и "skip"
function renderJokerButtons() {
  const panel = document.getElementById("joker-panel");
  panel.innerHTML = ""; 

  // Създаваме бутон за 50-50
  {
    const btn = document.createElement("button");
    btn.textContent = `50-50 (${jokers["50-50"]})`;
    btn.disabled    = jokers["50-50"] === 0;
    btn.style.margin = "0.3rem";
    btn.onclick     = () => useJoker("50-50");
    panel.appendChild(btn);
  }

  // Създаваме бутон за skip
  {
    const btn = document.createElement("button");
    btn.textContent = `Следващ въпрос (${jokers["skip"]})`;
    btn.disabled    = jokers["skip"] === 0;
    btn.style.margin = "0.3rem";
    btn.onclick     = () => useJoker("skip");
    panel.appendChild(btn);
  }
}

// Използване на Joker (50-50 или skip) – POST /user/:userId/use-joker
async function useJoker(type) {
  if (jokers[type] <= 0) {
    alert("Няма оставащи от този joker!");
    return;
  }
  try {
     const userId = localStorage.getItem("userId");
    await fetch(
      `http://localhost:3000/user/${userId}/use-joker`,
      {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ jokerType: type })
      }
    );

    // Локално намаляваме оставащия брой
    jokers[type]--;
    renderJokerButtons();

    // В зависимост от типа прилагаме съответния ефект
    if (type === "50-50") {
      applyFiftyFifty();
    } else if (type === "skip") {
      skipQuestion();
    }
  } catch (err) {
    console.error("Грешка при useJoker():", err);
    alert("Грешка при използване на Joker.");
  }
}
// 50-50 Joker: скриваме два „грешни“ бутона
function applyFiftyFifty() {
  const question   = questionsArr[currentQuestionIndex];
  const correctIdx = question.correct_answer - 1; // 0..3

  // Вземаме всички бутони за отговори
  const buttons      = Array.from(document.querySelectorAll(".answer"));
  // Филтрираме тези, чийто data-index != correctIdx
  const wrongButtons = buttons.filter(b => {
    const idx = parseInt(b.dataset.index, 10);
    return idx !== correctIdx;
  });

  // Разбъркваме масива с грешните бутони и взимаме първите две
  shuffleArray(wrongButtons);
  const toDisable = wrongButtons.slice(0, 2);

  // Скриваме точно тези два бутона
  toDisable.forEach(btn => {
    btn.disabled         = true;
    btn.style.visibility = "hidden";
  });
}

// Skip Joker: минаваме директно към следващия въпрос без оценка на текущия
function skipQuestion() {
  if (lives <= 0 || currentQuestionIndex >= questionsArr.length - 1) {
    showFinalPopup();
    return;
  }
  currentQuestionIndex++;
  updateProgress();
  loadQuestion();
}
  // … всички твои функции за renderJokerButtons, useJoker, applyFiftyFifty, skipQuestion …

  // 8) Функция за добавяне на въпрос (дефинираме я на глобално ниво)
  async function createQuestion() {
    const subject = new URLSearchParams(window.location.search).get("subject");
    const question_text = document.getElementById("q-text").value.trim();
    const image_url    = document.getElementById("q-image").value.trim();
    const answer1      = document.getElementById("q-a1").value.trim();
    const answer2      = document.getElementById("q-a2").value.trim();
    const answer3      = document.getElementById("q-a3").value.trim();
    const answer4      = document.getElementById("q-a4").value.trim();
    const correct_answer = parseInt(document.getElementById("q-correct").value, 10);

    if (!question_text || !answer1 || !answer2 || !answer3 || !answer4 ||
        !(correct_answer >= 1 && correct_answer <= 4)) {
      alert("Моля, попълни всички полета правилно!");
      return;
    }

    try {
      const resp = await fetch("http://localhost:3000/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          question_text,
          image_url,
          answer1,
          answer2,
          answer3,
          answer4,
          correct_answer
        })
      });
      const data = await resp.json();
      if (data.success) {
        document.getElementById("admin-msg").textContent = "Въпросът е добавен успешно! 🎉";
        questionsArr.push({
          id: data.questionId,
          question_text, image_url,
          answer1, answer2, answer3, answer4,
          correct_answer
        });
        // изчистване на формата
        ["q-text","q-image","q-a1","q-a2","q-a3","q-a4","q-correct"].forEach(id => {
          document.getElementById(id).value = "";
        });
      } else {
        alert(data.error || "Грешка при добавяне на въпрос.");
      }
    } catch (err) {
      console.error("Грешка при createQuestion():", err);
      alert("Възникна грешка при заявката.");
    }
  }

  // 9) След това идват твоите функции loadQuestion(), checkAnswer() и т.н.

// Зареждаме текущия въпрос и генерираме 4 бутона за отговор
function loadQuestion() {
  // Ако няма живот или сме приключили – показваме финала
  if (lives <= 0 || currentQuestionIndex >= questionsArr.length) {
    showFinalPopup();
    return;
  }

  const question = questionsArr[currentQuestionIndex];

  // Показваме картинка (ако има)
  if (question.image_url) {
    questionImage.src          = question.image_url;
    questionImage.style.display = "block";
  } else {
    questionImage.style.display = "none";
  }

  // Текст на въпроса
  questionText.innerText = question.question_text;

  // Създаваме 4 бутона за отговор
  answersContainer.innerHTML = "";
  const allChoices = [
    question.answer1,
    question.answer2,
    question.answer3,
    question.answer4
  ];

  allChoices.forEach((text, idx) => {
    const btn = document.createElement("button");
    btn.classList.add("answer");
    btn.dataset.index  = idx; 
    btn.style.fontSize = "24px";
    btn.style.padding  = "20px";
    btn.textContent    = text;
    btn.onclick        = () =>
      checkAnswer(idx + 1 === question.correct_answer, btn);
    answersContainer.appendChild(btn);
  });

  updateUI();
  updateProgress();
}

// Проверка на отговор – маркира „correct“ или „wrong“, след което минава на следващ

function checkAnswer(isCorrect, button) {
  // Деактивираме всички бутони, за да не могат да се кликат повторно
  document.querySelectorAll(".answer").forEach(b => (b.disabled = true));

  if (isCorrect) {
    button.classList.add("correct");
    score += 10;
    correctAnswers++;
  } else {
    button.classList.add("wrong");
    lives--;
    wrongAnswers++;
  }
  updateUI();

  // След 1 секунда минаваме на следващия въпрос
  setTimeout(() => {
    currentQuestionIndex++;
    updateProgress();
    loadQuestion();
  }, 1000);
}

// Обновяване на „животи“ и „монети“ (status-bar)

function updateUI() {
  livesDisplay.innerHTML = "❤️".repeat(lives) + "🖤".repeat(3 - lives);

  const coinsCount = Math.floor(score / 10);
  const cents      = (score % 10) * 10;
  coinsDisplay.innerHTML =
    "💰".repeat(coinsCount) + (cents ? ` <small>${cents} ст.</small>` : "");
}

// Обновяване на прогрес бара (горe)
function updateProgress() {
  const percent = Math.floor((currentQuestionIndex / questionsArr.length) * 100);
  progressBar.style.width = percent + "%";
}
// Показваме финалния попъп, записваме резултата и извличаме топ-5

function showFinalPopup() {
  finalPopup.style.display = "flex";

  const coinsCount = Math.floor(score / 10);
  const cents      = (score % 10) * 10;
  const subject    = new URLSearchParams(window.location.search).get("subject");

  finalMessage.innerHTML = `
    <h2>Край на теста!</h2>
    <p><strong>Играч:</strong> ${localStorage.getItem("username")}</p>
    <p><strong>Точки:</strong> ${score}</p>
    <p><strong>Верни:</strong> ${correctAnswers}</p>
    <p><strong>Грешни:</strong> ${wrongAnswers}</p>
    <p><strong>Монети:</strong> ${"💰".repeat(coinsCount)} ${
    cents ? `${cents} ст.` : ""
  }</p>
  `;

  // Записваме в базата (POST /scores) и взимаме топ-5
  fetch("http://localhost:3000/scores", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username:       localStorage.getItem("username"),
      subject,
      score,
      correct_answers: correctAnswers,
      wrong_answers:   wrongAnswers
    })
  })
    .then(() =>
      fetch(
        `http://localhost:3000/scores/${subject}?username=${localStorage.getItem(
          "username"
        )}`
      )
    )
    .then(res => res.json())
    .then(data => {
      const html = data
        .slice(0, 5)
        .map(
          (e, i) => `<p>${i + 1}. <strong>${e.username}</strong> – ${e.score} т.</p>`
        )
        .join("");
      document.getElementById("popup-leaderboard").innerHTML = `<h3>📋 Класация</h3>${html}`;
    })
    .catch(err => console.error(err));
}


// Помощна функция: разбърква масив 

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}
// „Начало“ и „Изход“

function goToLibrary() {
  const username = localStorage.getItem("username");
  if (username) {
    window.location.href = "index.html";
  } else {
    alert("Моля, първо влезте в профила си.");
  }
}
function logout() {
  localStorage.clear();
  alert("Успешно излязохте.");
  window.location.href = "index.html";
}

