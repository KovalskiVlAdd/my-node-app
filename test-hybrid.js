const HybridFileManager = require('./fileOperationsHybrid');

const fileManager = new HybridFileManager('./test-data-hybrid');

function testCallbacks(done) {
  console.log('=== ГИБРИДНЫЙ МОДУЛЬ: КОЛБЭКИ ===\n');

  fileManager.createFile('callback.txt', 'Файл через колбэк', (err, filePath) => {
    if (err) return console.error('Ошибка:', err.message);
    console.log(`Файл создан: ${filePath}`);

    fileManager.readFile('callback.txt', (err, content) => {
      if (err) return console.error('Ошибка:', err.message);
      console.log(`Содержимое: "${content}"`);

      fileManager.readFile('no-file.txt', (err) => {
        console.log(`Ожидаемая ошибка: ${err.message}`);

        fileManager.deleteFile('callback.txt', (err) => {
          if (err) return console.error('Ошибка:', err.message);
          console.log('callback.txt удалён');
          done();
        });
      });
    });
  });
}

async function testPromises() {
  console.log('\n=== ГИБРИДНЫЙ МОДУЛЬ: ПРОМИСЫ ===\n');

  try {
    const filePath = await fileManager.createFile('promise.txt', 'Файл через промис');
    console.log(`Файл создан: ${filePath}`);

    const content = await fileManager.readFile('promise.txt');
    console.log(`Содержимое: "${content}"`);

    await fileManager.deleteFile('promise.txt');
    console.log('promise.txt удалён');

    await fileManager.deleteFile('promise.txt');
  } catch (err) {
    console.log(`Ожидаемая ошибка: ${err.message}`);
  }
}

testCallbacks(testPromises);
