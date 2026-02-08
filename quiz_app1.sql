-- Премахва старата база, ако я има
DROP DATABASE IF EXISTS quiz_app1;

-- Създава нова база и я избира
CREATE DATABASE quiz_app1;
USE quiz_app1;

-- 1. Таблица за потребители
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL
);

-- 2. Таблица за предмети (categories)
CREATE TABLE subjects (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);

-- 3. Таблица за въпроси, вече с FK към subjects
CREATE TABLE questions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    subject_id INT NOT NULL,
    question_text TEXT NOT NULL,
    image_url VARCHAR(255),
    answer1 TEXT NOT NULL,
    answer2 TEXT NOT NULL,
    answer3 TEXT NOT NULL,
    answer4 TEXT NOT NULL,
    correct_answer INT NOT NULL,
    CONSTRAINT fk_q_subject
      FOREIGN KEY (subject_id) REFERENCES subjects(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
);

-- 4. Таблица за резултати, с FK към users и към subjects
CREATE TABLE scores (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    subject_id INT NOT NULL,
    score INT NOT NULL,
    correct_answers INT,
    wrong_answers INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_s_user
      FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_s_subject
      FOREIGN KEY (subject_id) REFERENCES subjects(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
    -- По желание можем да добавим и question_id:
    -- , question_id INT,
    -- CONSTRAINT fk_s_question FOREIGN KEY (question_id) REFERENCES questions(id)
);

-- 5. Вмъкваме стандартните предмети
INSERT INTO subjects (name) VALUES
  ('geography'),
  ('math'),
  ('biology'),
  ('chemistry'),
  ('literature');

-- 6. Попълваме въпросите, ползвайки subject_id
--    IDs на subjects: 1=geography, 2=math, 3=biology, 4=chemistry, 5=literature

INSERT INTO questions 
  (subject_id, question_text, image_url, answer1, answer2, answer3, answer4, correct_answer)
VALUES
  (1, 'Коя е столицата на България?',      'images/sofia.jpg',          'Пловдив','Бургас','София','Варна',  3),
  (1, 'Коя е най-голямата река в света?',    'images/river.jpg',          'Нил','Амазонка','Мисисипи','Дунав', 2),
  (1, 'Какъв е най-високият връх в света?',  'images/everest.jpg',        'Мусала','Еверест','Вихрен','К2',    2),
  (1, 'Кой океан е най-голям?',             'images/ocean.jpg',          'Южен океан','Тихият океан','Атлантически океан','Индийски океан', 2),
  (1, 'Коя е най-дългата река в Европа?',   'images/volga.jpg',          'Дунав','Рейн','Марица','Волга',     4),

  (2, 'Колко е 5 + 5?',                     'images/math.jpg',           '20','15','10','30',                3),
  (2, 'Колко е 12 * 12?',                   'images/math.jpg',           '144','121','169','100',            1),
  (2, 'Каква е стойността на π (пи)?',      'images/pi.jpg',             '3.17','3.14','3.10','3.13',        2),
  (2, 'Колко е 100 / 4?',                   'images/divide.jpg',         '35','25','20','30',                2),
  (2, 'Периметър на квадрат със страна 4 см?', 'images/square.jpg',       '12 см','24 см','16 см','8 см',     3),

  (3, 'Кое животно е бозайник?',            'images/mammal.jpg',         'Костенурка','Акула','Жаба','Куче', 4),
  (3, 'Какъв е основният източник на енергия за растенията?', 'images/photosynthesis.jpg','Слънчева светлина','Минерали','Въздух','Вода', 1),
  (3, 'Кое е най-голямото животно на Земята?', 'images/whale.jpg',        'Елен','Гепард','Слон','Син кит',   4),
  (3, 'Какво е основното съединение на ДНК?', 'images/dna.jpg',           'Нуклеотиди','Протеини','Липиди','Въглехидрати',1),
  (3, 'Процесът, при който растенията произвеждат храна?', 'images/photosynthesis.jpg','Гниене','Газова обмяна','Фотосинтеза','Дишане',3),

  (4, 'Химичната формула на водата?',       'images/water.jpg',          'NaCl','H2O','CO2','O2',            2),
  (4, 'Основно съединение на въздуха?',      'images/air.jpg',            'Кислород (O2)','Азот (N2)','Въглероден диоксид (CO2)','Аргон (Ar)',2),
  (4, 'Химичният символ на златото?',       'images/gold.jpg',           'Ag','Cu','Au','Pb',                3),
  (4, 'Как се нарича процесът на взаимодействие между киселина и основа?', 'images/neutralizaciya.jpg',      'Неутрализация','Хидролизация','Кондензация','Декарбоксилиране',1),
  (4, 'Формулата на метана?',               'images/methane.jpg',        'C2H6','CH4','C3H8','C4H10',         2),

  (5, 'Кой е автора на "Илиада"?',          'images/iliad.jpg',          'Омир','Софокъл','Теокрит','Сафо',   1),
  (5, 'Какъв е жанра на „Под игото “?',               'images/pod_igoto.jpg',      'Роман','Трагедия','Епопея','Повест',1),
  (5, 'Патриарх на българската литература наричаме?', 'images/vazov.jpg',         'Хр. Ботев','Иван Вазов','Хр. Смирненски','А. Константинов',2),
  (5, 'Кой е авторът на произведението „Косачи “?',                 'images/pelin.jpg',          'Елин Пелин','Йордан Йовков','Хр. Смирненски','И. Вазов',1),
  (5, 'Кой е авторът на произведението „Гераците “?',               'images/geratsi.jpg',        'Елин Пелин','Йордан Йовков','А. Конст.','Д. Димов', 1);

-- Настройка на паролата за root (пример)
ALTER USER 'root'@'localhost' IDENTIFIED WITH mysql_native_password BY 'MyWork2025!@';
FLUSH PRIVILEGES;

-- Примерни заявки за верификация
SELECT * FROM subjects;
SELECT * FROM questions LIMIT 5;
SELECT 
    s.id AS score_id,
    u.username,
    sub.name AS subject,
    s.score,
    s.correct_answers,
    s.wrong_answers,
    s.created_at
FROM scores s
JOIN users u      ON s.user_id    = u.id
JOIN subjects sub ON s.subject_id = sub.id
ORDER BY s.created_at DESC;



-- Видим всички предмети
SELECT * FROM subjects;

-- Брой въпроси
SELECT COUNT(*) AS total_questions FROM questions;

-- Ако има въпроси, виж какво им е subject_id
SELECT id, subject_id FROM questions LIMIT 5;

CREATE TABLE user_jokers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  joker_type ENUM('50-50','skip','hint') NOT NULL,
  remaining INT NOT NULL DEFAULT 1,
  FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;
INSERT INTO user_jokers (user_id, joker_type, remaining)
SELECT u.id, t.type, 1
FROM users u
CROSS JOIN (SELECT '50-50' AS type UNION ALL SELECT 'skip' UNION ALL SELECT 'hint') t
LEFT JOIN user_jokers uj
  ON uj.user_id = u.id AND uj.joker_type = t.type
WHERE uj.id IS NULL;

SELECT * FROM questions
  WHERE subject_id = (SELECT id FROM subjects WHERE name = 'компютърни-мрежи');

SELECT * FROM users;
SELECT
  u.username            AS "Потребител",
  sub.name              AS "Предмет",
  s.score               AS "Точки",
  s.correct_answers     AS "Верни отговори",
  s.wrong_answers       AS "Грешни отговори",
  s.created_at          AS "Дата на теста"
FROM scores s
JOIN users u      ON s.user_id    = u.id
JOIN subjects sub ON s.subject_id = sub.id
ORDER BY s.created_at DESC;

ALTER TABLE subjects
  ADD COLUMN display_name VARCHAR(100) NOT NULL DEFAULT '' AFTER name;
UPDATE subjects SET display_name='География'  WHERE name='geography';
UPDATE subjects SET display_name='Математика' WHERE name='math';
UPDATE subjects SET display_name='Биология'   WHERE name='biology';
UPDATE subjects SET display_name='Химия'      WHERE name='chemistry';
UPDATE subjects SET display_name='Литература' WHERE name='literature';

