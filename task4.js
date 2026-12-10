const fs = require('fs/promises');
const fsSync = require('fs');
const readline = require('readline');
const { once } = require('events');
const { VARIANT } = require('./config');
const { formatSize } = require('./utils');

const dataFile = `data_${VARIANT}.txt`;
const resultFile = `processed_${VARIANT}.txt`;
const LINES_COUNT = 100000;
const BUFFER_SIZE = 64 * 1024;

async function fileExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function generateFile() {
  const output = fsSync.createWriteStream(dataFile, { encoding: 'utf8' });

  for (let i = 1; i <= LINES_COUNT; i++) {
    const number = Math.floor(Math.random() * 1000) + 1;
    const canContinue = output.write(`${i}, ${number}, Вариант ${VARIANT}\n`);

    // Если буфер потока переполнен, ждём пока он освободится
    if (!canContinue) await once(output, 'drain');
  }

  output.end();
  await once(output, 'finish');
}

async function processFile() {
  const { size } = await fs.stat(dataFile);
  console.log(`Обработка файла: ${dataFile}`);
  console.log(`Размер файла: ${formatSize(size)}`);

  // Читаем файл потоком кусками по 64 КБ, весь файл в память не загружается
  const input = fsSync.createReadStream(dataFile, { encoding: 'utf8', highWaterMark: BUFFER_SIZE });
  const lines = readline.createInterface({ input, crlfDelay: Infinity });

  let count = 0;
  let sum = 0;
  let min = Infinity;
  let max = -Infinity;
  const frequency = new Map();

  let bytesDone = 0;
  let nextStep = 10;

  for await (const line of lines) {
    bytesDone += Buffer.byteLength(line) + 1;
    if (line.trim() === '') continue;

    const number = Number(line.split(', ')[1]);
    if (Number.isNaN(number)) continue;

    count++;
    sum += number;
    if (number < min) min = number;
    if (number > max) max = number;
    frequency.set(number, (frequency.get(number) || 0) + 1);

    // Прогресс считаем по прочитанным байтам и показываем каждые 10%
    const percent = Math.floor((bytesDone / size) * 100);
    while (percent >= nextStep && nextStep <= 100) {
      console.log(`Прогресс: ${nextStep}% (${count.toLocaleString('ru-RU')} строк обработано)`);
      nextStep += 10;
    }
  }

  if (count === 0) {
    throw new Error('В файле нет подходящих строк');
  }

  // Вариант 8: 10 самых часто встречающихся чисел
  const topNumbers = [...frequency.entries()]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, 10);

  return { count, sum, average: sum / count, min, max, topNumbers };
}

async function saveResults(result) {
  const lines = [
    `Всего строк: ${result.count}`,
    `Сумма чисел: ${result.sum}`,
    `Среднее значение: ${result.average.toFixed(2)}`,
    `Максимальное число: ${result.max}`,
    `Минимальное число: ${result.min}`,
    '',
    '10 самых частых чисел:',
    ...result.topNumbers.map(([number, times], i) => `${i + 1}. ${number} - ${times} раз`)
  ];
  await fs.writeFile(resultFile, lines.join('\n') + '\n', 'utf8');
}

async function main() {
  const startTime = Date.now();

  if (!(await fileExists(dataFile))) {
    await generateFile();
    console.log(`Создан файл ${dataFile} (${LINES_COUNT.toLocaleString('ru-RU')} строк)\n`);
  }

  const result = await processFile();
  await saveResults(result);

  console.log('Обработка завершена!\n');
  console.log('Результаты:');
  console.log(`- Всего строк: ${result.count.toLocaleString('ru-RU')}`);
  console.log(`- Сумма чисел: ${result.sum.toLocaleString('ru-RU')}`);
  console.log(`- Среднее значение: ${result.average.toFixed(2)}`);
  console.log(`- Максимальное число: ${result.max}`);
  console.log(`- Минимальное число: ${result.min}`);
  console.log('- 10 самых частых чисел:');
  result.topNumbers.forEach(([number, times], i) => {
    console.log(`    ${i + 1}. ${number} - ${times} раз`);
  });

  console.log(`\nРезультаты сохранены в: ${resultFile}`);
  console.log(`Время выполнения: ${((Date.now() - startTime) / 1000).toFixed(2)} сек`);
}

main().catch((err) => {
  console.error('Ошибка:', err.message);
  process.exitCode = 1;
});
