const fs = require('fs/promises');
const path = require('path');
const { VARIANT } = require('./config');
const { formatSize } = require('./utils');

const targetDir = process.argv[2] || '.';
const reportFile = `report_${VARIANT}.json`;
const ignoredFolders = ['node_modules', '.git'];

// Рекурсивно обходим папку и собираем информацию о файлах
async function scan(dir, found) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (err) {
    console.log(`Пропускаю ${dir}: ${err.message}`);
    return;
  }

  for (const entry of entries) {
    // Вариант 8: не заходим в node_modules и .git
    if (ignoredFolders.includes(entry.name)) continue;

    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      found.folders++;
      await scan(fullPath, found);
    } else if (entry.isFile()) {
      try {
        const { size } = await fs.stat(fullPath);
        const ext = path.extname(entry.name).toLowerCase() || '(без расширения)';
        found.files.push({ name: entry.name, path: fullPath, size, ext });
      } catch (err) {
        console.log(`Пропускаю ${fullPath}: ${err.message}`);
      }
    }
  }
}

// Считаем количество и размер файлов для каждого расширения
function groupByExtension(files) {
  const groups = {};
  for (const file of files) {
    if (!groups[file.ext]) groups[file.ext] = { count: 0, size: 0 };
    groups[file.ext].count++;
    groups[file.ext].size += file.size;
  }
  return groups;
}

function printTop(title, files) {
  console.log(`\n${title}`);
  files.forEach((file, i) => {
    console.log(`  ${i + 1}. ${file.name} (${formatSize(file.size)}) - ${file.path}`);
  });
}

async function main() {
  // Проверяем, что переданный путь существует и это папка
  const info = await fs.stat(targetDir);
  if (!info.isDirectory()) {
    throw new Error(`${targetDir} - это не папка`);
  }

  const found = { folders: 0, files: [] };
  await scan(targetDir, found);

  // Статистика: общий размер, группы по расширению, топ-5 больших и маленьких
  const totalSize = found.files.reduce((sum, file) => sum + file.size, 0);
  const groups = groupByExtension(found.files);
  const largest = [...found.files].sort((a, b) => b.size - a.size).slice(0, 5);
  const smallest = [...found.files].sort((a, b) => a.size - b.size).slice(0, 5);

  console.log(`Анализ директории: ${targetDir}`);
  console.log(`Общее количество папок: ${found.folders}`);
  console.log(`Общее количество файлов: ${found.files.length}`);
  console.log(`Общий размер: ${formatSize(totalSize)} (${totalSize.toLocaleString('ru-RU')} байт)`);

  console.log('\nРасширения файлов:');
  const sortedGroups = Object.entries(groups).sort((a, b) => b[1].size - a[1].size);
  for (const [ext, group] of sortedGroups) {
    console.log(`  ${ext}: ${group.count} файлов (${formatSize(group.size)})`);
  }

  printTop('Топ-5 самых больших файлов:', largest);
  printTop('Топ-5 самых маленьких файлов:', smallest);

  // Сохраняем ту же статистику в JSON-отчёт
  const report = {
    directory: targetDir,
    variant: VARIANT,
    totalFolders: found.folders,
    totalFiles: found.files.length,
    totalSize: {
      bytes: totalSize,
      kb: Number((totalSize / 1024).toFixed(2)),
      mb: Number((totalSize / 1024 / 1024).toFixed(2))
    },
    extensions: groups,
    largestFiles: largest,
    smallestFiles: smallest
  };
  await fs.writeFile(reportFile, JSON.stringify(report, null, 2), 'utf8');
  console.log(`\nОтчет сохранен: ${reportFile}`);
}

main().catch((err) => {
  console.error('Ошибка:', err.message);
  process.exitCode = 1;
});
