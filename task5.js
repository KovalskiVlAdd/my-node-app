const fs = require('fs/promises');
const fsSync = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pipeline } = require('stream/promises');
const { VARIANT } = require('./config');
const { formatSize, formatDate } = require('./utils');

const sourceDir = `source_${VARIANT}`;
const backupDir = `backup_${VARIANT}`;
const reportFile = `sync_report_${VARIANT}.txt`;

const KB = 1024;
const MB = 1024 * KB;
const CHUNK_SIZE = 512 * KB;
const STREAM_EXTENSIONS = ['.txt', '.js', '.json'];
const TEXT_EXTENSIONS = ['.txt', '.js', '.json', '.md', '.csv', '.log'];

async function createFile(relPath, size) {
  const fullPath = path.join(sourceDir, relPath);
  const ext = path.extname(relPath);

  // Текстовые файлы заполняем строкой, остальные (картинки) - случайными байтами
  const content = TEXT_EXTENSIONS.includes(ext)
    ? Buffer.alloc(size, 'test data line\n')
    : crypto.randomBytes(size);

  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, content);
}

async function listFiles(baseDir, dir = baseDir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const result = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      result.push(...(await listFiles(baseDir, fullPath)));
    } else {
      result.push(path.relative(baseDir, fullPath));
    }
  }

  return result.sort();
}

async function createSourceFiles() {
  await fs.rm(sourceDir, { recursive: true, force: true });
  await fs.mkdir(sourceDir, { recursive: true });

  const extensions = ['.txt', '.js', '.json', '.jpg', '.png', '.gif', '.md', '.csv', '.log', '.txt'];
  const sizes = [2 * KB, 15 * KB, 80 * KB, 600 * KB, 5 * KB, 1.5 * MB, 30 * KB, 700 * KB, 10 * KB, 250 * KB, 3 * KB];

  for (let i = 1; i <= 20; i++) {
    const ext = extensions[i % extensions.length];
    await createFile(`file_${i}${ext}`, sizes[i % sizes.length]);
  }

  const subFolders = {
    docs: [['notes.txt', 4 * KB], ['guide.md', 20 * KB], ['table.csv', 900 * KB]],
    images: [['cover.jpg', 200 * KB], ['photo.png', 2 * MB], ['icon.gif', 50 * KB]],
    scripts: [['main.js', 8 * KB], ['helpers.js', 3 * KB], ['settings.json', KB]]
  };

  for (const [folder, files] of Object.entries(subFolders)) {
    for (const [name, size] of files) {
      await createFile(path.join(folder, name), size);
    }
  }

  // manifest.json с описанием всех созданных файлов
  const manifestFiles = [];
  for (const relPath of await listFiles(sourceDir)) {
    const { size } = await fs.stat(path.join(sourceDir, relPath));
    manifestFiles.push({ path: relPath, size });
  }
  const manifest = { createdAt: formatDate(), filesCount: manifestFiles.length, files: manifestFiles };
  await fs.writeFile(path.join(sourceDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
}

function chooseMethod(ext, size) {
  if (size > MB) return 'chunks';
  if (STREAM_EXTENSIONS.includes(ext)) return 'stream';
  return 'regular';
}

async function copyByStream(from, to) {
  await pipeline(fsSync.createReadStream(from), fsSync.createWriteStream(to));
}

// Файлы больше 1 МБ читаем потоком кусками (чанками) по 512 КБ
async function copyByChunks(from, to) {
  await pipeline(
    fsSync.createReadStream(from, { highWaterMark: CHUNK_SIZE }),
    fsSync.createWriteStream(to)
  );
}

async function copyRegular(from, to) {
  await fs.copyFile(from, to);
}

async function md5(filePath) {
  const hash = crypto.createHash('md5');
  for await (const chunk of fsSync.createReadStream(filePath)) {
    hash.update(chunk);
  }
  return hash.digest('hex');
}

async function copyAll() {
  await fs.rm(backupDir, { recursive: true, force: true });

  // Сначала составляем план: какой файл каким способом копировать
  const plan = [];
  for (const relPath of await listFiles(sourceDir)) {
    const { size } = await fs.stat(path.join(sourceDir, relPath));
    plan.push({ relPath, size, method: chooseMethod(path.extname(relPath).toLowerCase(), size) });
  }

  const methodNames = {
    stream: 'потоковое копирование',
    chunks: 'копирование чанками по 512 КБ (файлы > 1 МБ)',
    regular: 'обычное копирование'
  };

  console.log(`Исходная директория: ${sourceDir}`);
  console.log(`Директория назначения: ${backupDir}`);
  console.log(`Обнаружено файлов: ${plan.length}`);
  for (const method of Object.keys(methodNames)) {
    const group = plan.filter((item) => item.method === method);
    const groupSize = group.reduce((sum, item) => sum + item.size, 0);
    console.log(`  - ${group.length} файлов (${formatSize(groupSize)}) - ${methodNames[method]}`);
  }
  console.log('');

  const startTime = Date.now();
  let totalSize = 0;
  let checkedMd5 = 0;
  let brokenMd5 = 0;

  for (let i = 0; i < plan.length; i++) {
    const { relPath, size, method } = plan[i];
    const from = path.join(sourceDir, relPath);
    const to = path.join(backupDir, relPath);

    await fs.mkdir(path.dirname(to), { recursive: true });

    if (method === 'stream') await copyByStream(from, to);
    if (method === 'chunks') await copyByChunks(from, to);
    if (method === 'regular') await copyRegular(from, to);

    totalSize += size;

    // Вариант 8: для файлов больше 500 КБ проверяем контрольную сумму MD5
    if (size > 500 * KB) {
      checkedMd5++;
      if ((await md5(from)) !== (await md5(to))) {
        brokenMd5++;
        console.log(`MD5 не совпал: ${relPath}`);
      }
    }

    console.log(`Прогресс копирования: ${i + 1}/${plan.length} (${relPath})`);
  }

  console.log('\nКопирование завершено!');
  console.log('Статистика:');
  console.log(`- Скопировано файлов: ${plan.length}`);
  console.log(`- Потоковое копирование: ${plan.filter((p) => p.method === 'stream').length} файлов`);
  console.log(`- Копирование чанками: ${plan.filter((p) => p.method === 'chunks').length} файлов`);
  console.log(`- Обычное копирование: ${plan.filter((p) => p.method === 'regular').length} файлов`);
  console.log(`- Общий размер: ${formatSize(totalSize)}`);
  console.log(`- Проверено по MD5: ${checkedMd5} файлов, несовпадений: ${brokenMd5}`);
  console.log(`- Время выполнения: ${((Date.now() - startTime) / 1000).toFixed(2)} сек`);
}

// Меняем source после копирования, чтобы сравнение было что находить
async function changeSource() {
  const files = await listFiles(sourceDir);
  const toChange = files.find((f) => f.endsWith('.txt'));
  const toDelete = files.find((f) => f.endsWith('.csv'));

  await fs.appendFile(path.join(sourceDir, toChange), '\nизменено после копирования\n');
  await fs.unlink(path.join(sourceDir, toDelete));
  await fs.writeFile(path.join(sourceDir, 'new_file.txt'), 'новый файл\n');

  console.log('\nМеняем source: изменён', toChange + ', удалён', toDelete + ', добавлен new_file.txt');
}

async function compareDirs() {
  const sourceFiles = await listFiles(sourceDir);
  const backupFiles = await listFiles(backupDir);
  const result = { same: [], changed: [], added: [], removed: [] };

  for (const relPath of sourceFiles) {
    if (!backupFiles.includes(relPath)) {
      result.added.push(relPath);
      continue;
    }

    // Файл изменён, если отличается размер или исходник менялся позже копии
    const source = await fs.stat(path.join(sourceDir, relPath));
    const backup = await fs.stat(path.join(backupDir, relPath));

    if (source.size !== backup.size || source.mtime > backup.mtime) {
      result.changed.push(relPath);
    } else {
      result.same.push(relPath);
    }
  }

  for (const relPath of backupFiles) {
    if (!sourceFiles.includes(relPath)) result.removed.push(relPath);
  }

  return result;
}

async function saveReport(result) {
  const listOf = (files) => files.map((f) => `  - ${f}`);

  const lines = [
    `Отчёт синхронизации: ${sourceDir} -> ${backupDir}`,
    `Дата: ${formatDate()}`,
    '',
    `Совпадают: ${result.same.length}`,
    `Изменены: ${result.changed.length}`,
    ...listOf(result.changed),
    `Добавлены: ${result.added.length}`,
    ...listOf(result.added),
    `Удалены: ${result.removed.length}`,
    ...listOf(result.removed)
  ];

  await fs.writeFile(reportFile, lines.join('\n') + '\n', 'utf8');
}

async function main() {
  await createSourceFiles();
  await copyAll();
  await changeSource();

  const result = await compareDirs();

  console.log('\nСравнение директорий:');
  console.log(`- Совпадают: ${result.same.length} файлов`);
  console.log(`- Изменены: ${result.changed.length} файлов`);
  console.log(`- Добавлены: ${result.added.length} файлов`);
  console.log(`- Удалены: ${result.removed.length} файлов`);

  await saveReport(result);
  console.log(`\nОтчет сохранен: ${reportFile}`);
}

main().catch((err) => {
  console.error('Ошибка:', err.message);
  process.exitCode = 1;
});
