const fs = require('fs/promises');
const path = require('path');
const { VARIANT, studentName, group } = require('./config');
const { formatDate } = require('./utils');

const fileName = `student_${VARIANT}.txt`;
const filePath = path.join('.', fileName);

const favorites = [
  '"Мастер и Маргарита" - М. Булгаков',
  '"Преступление и наказание" - Ф. Достоевский',
  '"1984" - Дж. Оруэлл',
  '"Три товарища" - Э. Ремарк',
  '"Властелин колец" - Дж. Толкин'
];

async function main() {
  // Собираем строки файла и записываем его
  const lines = [
    `Студент: ${studentName}`,
    `${group}`,
    `Вариант: ${VARIANT}`,
    `Дата: ${formatDate()}`,
    'Любимые книги:',
    ...favorites.map((item, i) => `${i + 1}. ${item}`)
  ];
  await fs.writeFile(filePath, lines.join('\n') + '\n', 'utf8');
  console.log(`Создан файл: ${fileName}`);

  // Считаем строки и дописываем их количество в конец
  const written = await fs.readFile(filePath, 'utf8');
  const linesCount = written.split('\n').filter((line) => line !== '').length;
  await fs.appendFile(filePath, `Количество записей: ${linesCount}\n`, 'utf8');

  // Читаем итоговый файл и выводим
  const content = await fs.readFile(filePath, 'utf8');
  console.log('Содержимое файла:');
  console.log('─'.repeat(33));
  console.log(content.trimEnd());
  console.log('─'.repeat(33));
}

main().catch((err) => {
  console.error('Ошибка:', err.message);
  process.exitCode = 1;
});
