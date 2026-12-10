const fs = require('fs');
const path = require('path');

// Файл, в который записываются все события
const logFile = path.join(__dirname, 'logs.txt');

// Записывает одну строку в формат: [ВРЕМЯ] СОБЫТИЕ: ДАННЫЕ
function writeLog(eventName, data) {
  const time = new Date().toLocaleString('ru-RU');
  // Объекты превращаем в строку, чтобы их можно было записать в файл
  const text = typeof data === 'object' ? JSON.stringify(data) : data;
  const line = `[${time}] ${eventName}: ${text}\n`;

  // Асинхронная запись в конец файла
  fs.appendFile(logFile, line, (err) => {
    if (err) {
      console.error('Не удалось записать лог:', err.message);
    }
  });
}

// Подписывается на все события сервера и пишет их в лог
function setupLogger(app) {
  app.on('server:started', (port) => writeLog('server:started', port));
  app.on('server:stopped', () => writeLog('server:stopped', ''));
  app.on('request:received', (request) => writeLog('request:received', request));
}

module.exports = { setupLogger };
