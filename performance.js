const fs = require('fs');
const path = require('path');

const FILES_COUNT = 500;
const dir = path.join(__dirname, 'perf-data');
const text = 'Тестовая строка для замера скорости\n'.repeat(20);

function fileName(i) {
  return path.join(dir, `file${i}.txt`);
}

// Синхронно: запись, чтение, удаление каждого файла по очереди
function testSync() {
  const start = Date.now();
  for (let i = 0; i < FILES_COUNT; i++) {
    fs.writeFileSync(fileName(i), text);
    fs.readFileSync(fileName(i), 'utf8');
    fs.unlinkSync(fileName(i));
  }
  console.log(`Синхронно: ${Date.now() - start} мс`);
}

// Колбэки: все файлы обрабатываются одновременно
function testCallbacks(done) {
  const start = Date.now();
  let finished = 0;

  for (let i = 0; i < FILES_COUNT; i++) {
    fs.writeFile(fileName(i), text, (err) => {
      if (err) throw err;
      fs.readFile(fileName(i), 'utf8', (err) => {
        if (err) throw err;
        fs.unlink(fileName(i), (err) => {
          if (err) throw err;
          finished++;
          if (finished === FILES_COUNT) {
            console.log(`Колбэки: ${Date.now() - start} мс`);
            done();
          }
        });
      });
    });
  }
}

// Промисы: все файлы обрабатываются одновременно через Promise.all
async function testPromises() {
  const start = Date.now();
  const tasks = [];

  for (let i = 0; i < FILES_COUNT; i++) {
    tasks.push(
      fs.promises.writeFile(fileName(i), text)
        .then(() => fs.promises.readFile(fileName(i), 'utf8'))
        .then(() => fs.promises.unlink(fileName(i)))
    );
  }

  await Promise.all(tasks);
  console.log(`Промисы: ${Date.now() - start} мс`);
}

fs.mkdirSync(dir, { recursive: true });
console.log(`Для каждого из ${FILES_COUNT} файлов: запись, чтение, удаление\n`);

testSync();
testCallbacks(async () => {
  await testPromises();
  fs.rmSync(dir, { recursive: true, force: true });
});
