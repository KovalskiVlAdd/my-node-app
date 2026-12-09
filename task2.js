const fs = require('fs/promises');
const path = require('path');
const { VARIANT } = require('./config');
const { formatDate } = require('./utils');

const root = `project_${VARIANT}`;

const folders = [
  { name: '.', info: 'Корневая папка проекта' },
  { name: 'src', info: 'Исходный код проекта' },
  { name: 'src/modules', info: 'Модули приложения' },
  { name: 'src/components', info: 'Компоненты интерфейса' },
  { name: 'src/utils', info: 'Вспомогательные функции' },
  { name: 'data', info: 'Данные проекта' },
  { name: 'data/input', info: 'Входные данные' },
  { name: 'data/output', info: 'Выходные данные' },
  { name: 'temp', info: 'Временные файлы' }
];

async function printTree(dir, prefix = '') {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const isLast = i === entries.length - 1;
    const mark = isLast ? '└── ' : '├── ';
    console.log(prefix + mark + entry.name + (entry.isDirectory() ? '/' : ''));

    if (entry.isDirectory()) {
      await printTree(path.join(dir, entry.name), prefix + (isLast ? '    ' : '│   '));
    }
  }
}

async function showTree() {
  console.log(`${root}/`);
  await printTree(root);
  console.log('');
}

async function main() {
  // Чистим результат прошлого запуска, чтобы программу можно было гонять много раз
  await fs.rm(root, { recursive: true, force: true });

  // Создаём папки, в каждой info.txt, а так как вариант чётный - ещё и README.md с датой
  for (const folder of folders) {
    const folderPath = path.join(root, folder.name);
    const title = folder.name === '.' ? root : folder.name;

    await fs.mkdir(folderPath, { recursive: true });
    await fs.writeFile(path.join(folderPath, 'info.txt'), folder.info + '\n', 'utf8');
    await fs.writeFile(path.join(folderPath, 'README.md'), `# ${title}\n\nДата: ${formatDate()}\n`, 'utf8');
  }

  console.log('Создана структура:\n');
  await showTree();

  // Перемещаем temp внутрь data
  await fs.rename(path.join(root, 'temp'), path.join(root, 'data', 'temp'));
  console.log('temp перемещена в data');

  // Переименовываем data/output в data/results
  await fs.rename(path.join(root, 'data', 'output'), path.join(root, 'data', 'results'));
  console.log('data/output переименована в data/results');

  // Удаляем temp вместе с содержимым
  await fs.rm(path.join(root, 'data', 'temp'), { recursive: true, force: true });
  console.log('data/temp удалена\n');

  console.log('Обновлённая структура:\n');
  await showTree();
}

main().catch((err) => {
  console.error('Ошибка:', err.message);
  process.exitCode = 1;
});
